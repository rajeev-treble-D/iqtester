import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { QUIZZES } from '../src/config/quizzes.js';
import { STATEMENTS } from '../src/content/statements.js';
import { connectDb, disconnectDb } from '../src/lib/db.js';
import { Attempt } from '../src/models/Attempt.js';
import { Question } from '../src/models/Question.js';
import { Statement } from '../src/models/Statement.js';
import { SEED_QUESTIONS } from '../src/seed/questions.js';
import { seedQuestions } from '../src/seed/seedQuestions.js';
import { createAdmin } from '../src/services/adminAccounts.js';
import { getBank, invalidateBank } from '../src/services/questionBank.js';

/**
 * The admin panel's API, against a real MongoDB (a throwaway database).
 * Set MONGODB_URI_TEST to point somewhere else; skipped if nothing answers.
 */
const uri = process.env.MONGODB_URI_TEST ?? 'mongodb://127.0.0.1:27017/iqtest_test';

let available = true;
try {
  await connectDb(uri);
} catch {
  available = false;
  console.warn(`MongoDB not reachable at ${uri} - skipping admin API tests.`);
}

// Signing in and the session rules have their own file: adminAuth.test.js.
const ADMIN = { name: 'Test Admin', email: 'admin@example.com', password: 'only-for-these-tests' };
const app = createApp({ jwtSecret: 'a-secret-used-only-by-the-admin-tests-0123456789' });

const text = (value) => ({ kind: 'text', text: value });

const logicQuestion = (changes = {}) => ({
  category: 'logic',
  difficulty: 3,
  status: 'active',
  prompt: { kind: 'text', text: 'Which one does not belong with the others?', body: 'Oak, pine, rose, elm' },
  options: ['Rose', 'Oak', 'Pine', 'Elm'].map((word) => ({ content: text(word) })),
  answer: 0,
  ...changes,
});

const confidenceStatement = (changes = {}) => ({
  set: 'confidence',
  facet: 'fear',
  text: 'I turn down chances because I might fail.',
  reverse: false,
  status: 'active',
  ...changes,
});

describe.skipIf(!available)('admin API', () => {
  let session;
  const call = (method, path) => request(app)[method](`/api/v1/admin${path}`).set('Authorization', `Bearer ${session}`);
  const issuesOf = (res) => res.body.error.details.issues.map((issue) => issue.path);

  beforeAll(async () => {
    await mongoose.connection.dropDatabase();
    invalidateBank();
    await seedQuestions();
    await createAdmin(ADMIN);
    const { email, password } = ADMIN;
    const res = await request(app).post('/api/v1/admin/auth/login').send({ email, password }).expect(200);
    session = res.body.token;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDb();
  });

  it('answers nobody who is not signed in', async () => {
    for (const path of ['/overview', '/questions?category=logic', '/statements?set=stress', '/nothing-here']) {
      await request(app).get(`/api/v1/admin${path}`).expect(401);
    }
    await request(app).post('/api/v1/admin/questions').send(logicQuestion()).expect(401);
    await request(app).delete('/api/v1/admin/statements/conf-fear-avoid').expect(401);

    const ok = await call('get', '/overview').expect(200);
    expect(ok.headers['cache-control']).toBe('no-store');
  });

  it('describes every quiz and what it draws from', async () => {
    const { body } = await call('get', '/overview').expect(200);
    expect(body.quizzes.map((q) => q.id)).toEqual(QUIZZES.map((q) => q.id));

    const general = body.quizzes.find((q) => q.id === 'general');
    expect(general.pools.map((p) => p.type)).toEqual([
      'self',
      ...Array(7).fill('questions'),
      ...Array(8).fill('statements'),
      'memory',
    ]);
    expect(general.pools[0].keys).toHaveLength(4);
    expect(body.quizzes.find((q) => q.id === 'stress').pools).toEqual([{ type: 'statements', id: 'stress', perAttempt: 20 }]);

    for (const category of body.categories) {
      const seeded = SEED_QUESTIONS.filter((q) => q.category === category.id).length;
      expect(category.counts, category.id).toEqual({ active: seeded, draft: 0, retired: 0 });
      expect(category.label.length).toBeGreaterThan(3);
    }
    expect(body.categories.find((c) => c.id === 'logic').usedBy).toEqual(['general', 'logic', 'memory']);

    for (const set of body.sets) {
      const builtIn = STATEMENTS.filter((s) => s.set === set.id).length;
      expect(set.counts, set.id).toEqual({ active: builtIn, draft: 0, retired: 0 });
    }
    const stress = body.sets.find((s) => s.id === 'stress');
    expect(stress.kind).toBe('likert');
    expect(stress.facets.map((f) => f.id)).toEqual(['exams', 'pressure', 'burnout', 'workload']);
    expect(body.sets.find((s) => s.id === 'risk').options).toEqual([
      { id: 'bold', label: 'Bold' },
      { id: 'careful', label: 'Careful' },
    ]);
    expect(body.likert).toHaveLength(5);
  });

  it('lists the questions of a category, answers included', async () => {
    const { body } = await call('get', '/questions?category=series').expect(200);
    expect(body.questions).toHaveLength(SEED_QUESTIONS.filter((q) => q.category === 'series').length);
    for (const q of body.questions) {
      expect(q.options.map((o) => o.id)).toContain(q.answerId);
      expect(q.status).toBe('active');
    }
    const one = await call('get', `/questions/${body.questions[0].id}`).expect(200);
    expect(one.body).toEqual(body.questions[0]);

    await call('get', '/questions?category=nope').expect(404);
    await call('get', '/questions').expect(404);
    await call('get', '/questions/not-an-id').expect(404);
    await call('get', `/questions/${new mongoose.Types.ObjectId()}`).expect(404);
  });

  it('adds a question, which quizzes then draw from', async () => {
    const { body: created } = await call('post', '/questions').send(logicQuestion()).expect(201);
    expect(created.key).toMatch(/^logic-[a-f0-9]{10}$/);
    expect(created.options.map((o) => o.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(created.answerId).toBe('a');
    expect(created.status).toBe('active');

    const stored = await Question.findById(created.id).lean();
    expect(stored.irt).toEqual({ a: 1.1, b: 0, c: 0.25 });
    expect(stored.editedAt).toBeInstanceOf(Date);
    expect((await getBank()).byId.has(created.id)).toBe(true);

    // A hidden one is stored but not used.
    const hidden = (await call('post', '/questions').send(logicQuestion({ status: 'draft', prompt: { kind: 'text', text: 'Hidden?' } })).expect(201)).body;
    expect(hidden.prompt).toEqual({ kind: 'text', text: 'Hidden?' });
    expect((await getBank()).byId.has(hidden.id)).toBe(false);
  });

  it('takes a question with figures that is far over the public body limit', async () => {
    const dots = Array.from({ length: 300 }, (_, i) => ({ t: 'circle', cx: (i % 20) * 5 + 2, cy: Math.floor(i / 20) * 6 + 3, r: 2 }));
    const figure = { w: 100, h: 100, shapes: dots };
    const body = {
      category: 'spatial',
      difficulty: 2,
      status: 'draft',
      prompt: { kind: 'figure', text: 'Which option matches this figure?', figure },
      options: [1, 2, 3].map((r) => ({ content: { kind: 'figure', figure: { w: 100, h: 100, shapes: [{ t: 'circle', cx: 50, cy: 50, r: r * 10 }] } } })),
      answer: 2,
    };
    expect(JSON.stringify(body).length).toBeGreaterThan(10_000);
    const { body: created } = await call('post', '/questions').send(body).expect(201);
    expect(created.prompt.figure.shapes).toHaveLength(300);
    expect(created.answerId).toBe('c');
  });

  it('changes a question without disturbing its option ids', async () => {
    const created = (await call('post', '/questions').send(logicQuestion({ prompt: { kind: 'text', text: 'Before' } })).expect(201)).body;
    const [a, b, c, d] = created.options;

    // Reword one option, drop one, add one, and make another the answer.
    const { body: changed } = await call('put', `/questions/${created.id}`)
      .send(
        logicQuestion({
          category: 'strategy',
          difficulty: 5,
          prompt: { kind: 'text', text: '  After  ', body: '   ' },
          options: [{ id: d.id, content: d.content }, { id: a.id, content: text('Tulip') }, { content: text('Birch') }, { id: c.id, content: c.content }, { content: text('Ash') }],
          answer: 1,
        }),
      )
      .expect(200);

    expect(changed.id).toBe(created.id);
    expect(changed.key).toBe(created.key);
    expect(changed.category).toBe('strategy');
    expect(changed.prompt).toEqual({ kind: 'text', text: 'After' });
    expect(changed.options.map((o) => o.id)).toEqual([d.id, a.id, b.id, c.id, 'e']);
    expect(changed.options[2].content).toEqual(text('Birch'));
    expect(changed.answerId).toBe(a.id);

    const stored = await Question.findById(created.id).lean();
    expect(stored.version).toBe(2);
    // Level and number of options changed, so the scoring parameters follow.
    expect(stored.irt).toEqual({ a: 1.1, b: 1.8, c: 0.2 });

    // Calibrated parameters survive a change that leaves level and options alone.
    await Question.updateOne({ _id: created.id }, { $set: { irt: { a: 1.6, b: 0.4, c: 0.18 } } });
    await call('put', `/questions/${created.id}`)
      .send(logicQuestion({ category: 'strategy', difficulty: 5, options: changed.options, answer: 0, prompt: { kind: 'text', text: 'Reworded' } }))
      .expect(200);
    expect((await Question.findById(created.id).lean()).irt).toEqual({ a: 1.6, b: 0.4, c: 0.18 });

    await call('put', `/questions/${new mongoose.Types.ObjectId()}`).send(logicQuestion()).expect(404);
  });

  it('refuses a question that could not be asked', async () => {
    const refuse = async (changes) => (await call('post', '/questions').send(logicQuestion(changes))).status;
    const before = await Question.countDocuments();

    expect(await refuse({ answer: 4 })).toBe(400);
    expect(await refuse({ options: logicQuestion().options.slice(0, 2) })).toBe(400);
    expect(await refuse({ category: 'trivia' })).toBe(400);
    expect(await refuse({ difficulty: 6 })).toBe(400);
    expect(await refuse({ status: 'retired' })).toBe(400);
    expect(await refuse({ answerId: 'a' })).toBe(400);
    expect(await refuse({ prompt: { kind: 'text', text: 'Hi', html: '<b>x</b>' } })).toBe(400);
    expect(await refuse({ prompt: { $where: '1' } })).toBe(400);

    const same = await call('post', '/questions')
      .send(logicQuestion({ options: ['Rose', 'Oak', 'Oak ', 'Elm'].map((word) => ({ content: text(word) })) }))
      .expect(400);
    expect(issuesOf(same)).toEqual(['options']);

    const blank = await call('post', '/questions').send(logicQuestion({ prompt: { kind: 'text', text: '   ' } })).expect(400);
    expect(issuesOf(blank)).toEqual(['prompt.text']);

    const cell = { w: 100, h: 100, shapes: [] };
    const grid = await call('post', '/questions')
      .send(logicQuestion({ category: 'matrix', prompt: { kind: 'matrix', text: 'Which figure is missing?', cols: 2, cells: [cell, null, null, cell] } }))
      .expect(400);
    expect(issuesOf(grid)).toEqual(['prompt.cells']);

    const sameId = await call('post', '/questions')
      .send(logicQuestion({ options: [{ id: 'a', content: text('One') }, { id: 'a', content: text('Two') }, { content: text('Three') }] }))
      .expect(400);
    expect(issuesOf(sameId)).toEqual(['options']);

    expect(await Question.countDocuments()).toBe(before);
  });

  it('deletes a question by retiring it, and can bring it back', async () => {
    const created = (await call('post', '/questions').send(logicQuestion({ prompt: { kind: 'text', text: 'Short-lived' } })).expect(201)).body;

    const gone = (await call('delete', `/questions/${created.id}`).expect(200)).body;
    expect(gone.status).toBe('retired');
    expect((await getBank()).byId.has(created.id)).toBe(false);
    // Still in the database, so an attempt that contains it can be scored.
    expect(await Question.findById(created.id).lean()).toMatchObject({ status: 'retired', key: created.key });
    const listed = (await call('get', '/questions?category=logic').expect(200)).body.questions;
    expect(listed.find((q) => q.id === created.id).status).toBe('retired');

    const back = (await call('put', `/questions/${created.id}/status`).send({ status: 'active' }).expect(200)).body;
    expect(back.status).toBe('active');
    expect((await getBank()).byId.has(created.id)).toBe(true);

    await call('put', `/questions/${created.id}/status`).send({ status: 'gone' }).expect(400);
    await call('delete', `/questions/${new mongoose.Types.ObjectId()}`).expect(404);
  });

  it('keeps its changes when the question bank is seeded again', async () => {
    const [edited, deleted, untouched] = (await call('get', '/questions?category=rootcause').expect(200)).body.questions;

    await call('put', `/questions/${edited.id}`)
      .send({
        category: edited.category,
        difficulty: edited.difficulty,
        status: 'active',
        prompt: { ...edited.prompt, text: 'Reworded in the admin panel' },
        options: edited.options,
        answer: 0,
      })
      .expect(200);
    await call('delete', `/questions/${deleted.id}`).expect(200);
    // Something that did not go through the admin panel is put right by the seed.
    await Question.updateOne({ _id: untouched.id }, { $set: { 'prompt.text': 'Corrupted' } });

    const outcome = await seedQuestions();
    expect(outcome).toMatchObject({ upserted: 0, kept: 1, total: SEED_QUESTIONS.length });

    const after = (id) => Question.findById(id).lean();
    expect((await after(edited.id)).prompt.text).toBe('Reworded in the admin panel');
    expect((await after(edited.id)).answerId).toBe(edited.options[0].id);
    expect((await after(deleted.id)).status).toBe('retired');
    expect((await after(untouched.id)).prompt.text).toBe(untouched.prompt.text);
  });

  it('keeps an attempt going when an option is removed from the question on screen', async () => {
    const started = (await request(app).post('/api/v1/attempts').send({ quizId: 'strategy', level: 3 }).expect(201)).body;
    const player = { Authorization: `Bearer ${started.token}` };
    expect(started.step.options).toHaveLength(4);

    const item = (await Attempt.findById(started.attemptId).lean()).items[0];
    const question = (await call('get', `/questions/${item.questionId}`).expect(200)).body;
    const kept = question.options.filter((o) => o.id === question.answerId || o.id !== item.order.find((id) => id !== question.answerId));
    expect(kept).toHaveLength(3);
    await call('put', `/questions/${question.id}`)
      .send({
        category: question.category,
        difficulty: question.difficulty,
        status: 'active',
        prompt: question.prompt,
        options: kept,
        answer: kept.findIndex((o) => o.id === question.answerId),
      })
      .expect(200);

    // The page shows the three options that are left, in the attempt's own order.
    const state = (await request(app).get(`/api/v1/attempts/${started.attemptId}`).set(player).expect(200)).body;
    const shown = item.order.filter((id) => kept.some((o) => o.id === id));
    expect(state.step.options).toEqual(shown.map((id) => kept.find((o) => o.id === id).content));

    await request(app).post(`/api/v1/attempts/${started.attemptId}/answers`).set(player).send({ index: 0, choice: 3 }).expect(400);
    await request(app)
      .post(`/api/v1/attempts/${started.attemptId}/answers`)
      .set(player)
      .send({ index: 0, choice: shown.indexOf(question.answerId) })
      .expect(200);
    expect((await Attempt.findById(started.attemptId).lean()).items[0].correct).toBe(true);
  });

  it('lists statements: the built-in ones until something is saved', async () => {
    expect(await Statement.countDocuments()).toBe(0);
    const { body } = await call('get', '/statements?set=confidence').expect(200);
    expect(body.statements).toHaveLength(48);
    expect(body.statements[0]).toEqual({
      key: 'conf-fear-avoid',
      kind: 'likert',
      set: 'confidence',
      facet: 'fear',
      text: 'I avoid trying things when I think I might fail.',
      reverse: false,
      status: 'active',
      source: 'built-in',
    });
    const risk = (await call('get', '/statements?set=risk').expect(200)).body.statements;
    expect(risk[0].options.map((o) => o.id)).toEqual(['bold', 'careful']);

    expect((await call('get', '/statements/conf-fear-avoid').expect(200)).body).toEqual(body.statements[0]);
    await call('get', '/statements?set=nope').expect(404);
    await call('get', '/statements/no-such-statement').expect(404);
  });

  it('adds, changes, deletes and restores an agree/disagree statement', async () => {
    const added = (await call('post', '/statements').send(confidenceStatement({ reverse: true })).expect(201)).body;
    expect(added).toMatchObject({ kind: 'likert', set: 'confidence', facet: 'fear', reverse: true, status: 'active', source: 'added' });
    expect(added.key).toMatch(/^confidence-[a-f0-9]{10}$/);
    expect((await getBank()).statementsBySet.get('confidence')).toHaveLength(49);

    // Changing a built-in statement saves a copy that takes its place.
    const changed = (
      await call('put', '/statements/conf-fear-avoid')
        .send(confidenceStatement({ facet: 'doubt', text: '  I hold back when I might fail.  ' }))
        .expect(200)
    ).body;
    expect(changed).toMatchObject({ key: 'conf-fear-avoid', facet: 'doubt', text: 'I hold back when I might fail.', source: 'edited' });
    const listed = (await call('get', '/statements?set=confidence').expect(200)).body.statements;
    expect(listed).toHaveLength(49);
    expect(listed[0]).toEqual(changed);
    expect(listed.at(-1)).toEqual(added);
    expect((await getBank()).statementByKey.get('conf-fear-avoid').text).toBe('I hold back when I might fail.');

    // Deleted: no new attempt gets it, one in progress can still show it.
    const gone = (await call('delete', '/statements/conf-fear-result').expect(200)).body;
    expect(gone).toMatchObject({ status: 'retired', source: 'edited' });
    const bank = await getBank();
    expect(bank.statementsBySet.get('confidence').map((s) => s.key)).not.toContain('conf-fear-result');
    expect(bank.statementByKey.get('conf-fear-result').text).toBe('One bad result makes me feel I am not good enough.');
    expect((await call('get', '/overview').expect(200)).body.sets.find((s) => s.id === 'confidence').counts).toEqual({
      active: 48,
      draft: 0,
      retired: 1,
    });

    await call('put', '/statements/conf-fear-result/status').send({ status: 'draft' }).expect(200);
    expect((await getBank()).statementsBySet.get('confidence')).toHaveLength(48);
    await call('put', '/statements/conf-fear-result/status').send({ status: 'active' }).expect(200);
    expect((await getBank()).statementsBySet.get('confidence')).toHaveLength(49);
  });

  it('adds a "what would you do" statement with one option per style', async () => {
    const situation = { set: 'risk', text: 'You can take a new route home.', status: 'active' };
    const added = (
      await call('post', '/statements')
        .send({ ...situation, options: [{ id: 'careful', text: 'Take the usual one.' }, { id: 'bold', text: 'Try it.' }] })
        .expect(201)
    ).body;
    // Stored in the order of the dimension, whatever order they arrived in.
    expect(added).toMatchObject({ kind: 'choice', facet: null, reverse: false, source: 'added' });
    expect(added.options).toEqual([{ id: 'bold', text: 'Try it.' }, { id: 'careful', text: 'Take the usual one.' }]);

    const missing = await call('post', '/statements').send({ ...situation, options: [{ id: 'bold', text: 'Try it.' }] }).expect(400);
    expect(issuesOf(missing)).toEqual(['options.careful']);
    const extra = await call('post', '/statements')
      .send({ ...situation, options: [...added.options, { id: 'reckless', text: 'Run.' }] })
      .expect(400);
    expect(issuesOf(extra)).toEqual(['options']);
    const same = await call('post', '/statements')
      .send({ ...situation, options: [{ id: 'bold', text: 'Go.' }, { id: 'careful', text: 'Go.' }] })
      .expect(400);
    expect(issuesOf(same)).toEqual(['options']);
  });

  it('refuses statements that would break a result', async () => {
    const refuse = async (body) => (await call('post', '/statements').send(body)).status;
    const before = await Statement.countDocuments();

    expect(await refuse(confidenceStatement({ facet: 'exams' }))).toBe(400); // a facet of another trait
    expect(await refuse(confidenceStatement({ facet: undefined }))).toBe(400);
    expect(await refuse(confidenceStatement({ text: '   ' }))).toBe(400);
    expect(await refuse(confidenceStatement({ text: 'x'.repeat(201) }))).toBe(400);
    expect(await refuse(confidenceStatement({ status: 'retired' }))).toBe(400);
    expect(await refuse(confidenceStatement({ key: 'conf-fear-avoid' }))).toBe(400);
    expect(await refuse(confidenceStatement({ set: 'nope' }))).toBe(404);
    expect(await Statement.countDocuments()).toBe(before);

    // A statement stays in its set.
    await call('put', '/statements/conf-fear-easy').send(confidenceStatement({ set: 'stress', facet: 'exams' })).expect(400);
    await call('put', '/statements/no-such-statement').send(confidenceStatement()).expect(404);
  });

  it('lets the wording of a self-rating statement change, and nothing else', async () => {
    const self = { set: 'self', text: 'I like a good puzzle.', status: 'draft', facet: 'fear', reverse: true };
    const changed = (await call('put', '/statements/self-puzzles').send(self).expect(200)).body;
    expect(changed).toMatchObject({ text: 'I like a good puzzle.', status: 'active', facet: null, reverse: false, source: 'edited' });

    await call('post', '/statements').send({ set: 'self', text: 'I am quick with numbers.', status: 'active' }).expect(400);
    await call('delete', '/statements/self-puzzles').expect(400);
    await call('put', '/statements/self-puzzles/status').send({ status: 'draft' }).expect(400);

    // Quizzes that open with it show the new wording.
    const started = (await request(app).post('/api/v1/attempts').send({ quizId: 'logic' }).expect(201)).body;
    expect(started.step).toMatchObject({ kind: 'statement', scale: 'likert', text: 'I like a good puzzle.' });
  });

  it('runs a mindset quiz on the statements as they now stand', async () => {
    // Leave "pressure" with a single statement: the other facets make up the number.
    const pressure = STATEMENTS.filter((s) => s.set === 'stress' && s.facet === 'pressure');
    for (const s of pressure.slice(1)) await call('delete', `/statements/${s.key}`).expect(200);

    let state = (await request(app).post('/api/v1/attempts').send({ quizId: 'stress' }).expect(201)).body;
    const player = { Authorization: `Bearer ${state.token}` };
    const { attemptId } = state;
    expect(state.count).toBe(20);
    while (state.status === 'in_progress') {
      const body = { index: state.index, ...(state.step.options ? { choice: 0 } : {}) };
      state = (await request(app).post(`/api/v1/attempts/${attemptId}/answers`).set(player).send(body).expect(200)).body;
    }
    const result = (await request(app).get(`/api/v1/attempts/${attemptId}/result`).set(player).expect(200)).body;
    expect(result.facets.map((f) => f.id).sort()).toEqual(['burnout', 'exams', 'pressure', 'workload']);
    const refs = (await Attempt.findById(attemptId).lean()).items.flatMap((item) => item.ref ?? []);
    expect(refs.filter((key) => pressure.some((s) => s.key === key))).toEqual([pressure[0].key]);
  });

  it('answers unknown admin routes with a JSON 404', async () => {
    const res = await call('get', '/nothing-here').expect(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
