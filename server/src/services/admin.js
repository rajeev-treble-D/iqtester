import { randomBytes } from 'node:crypto';

import { GROUPS, QUIZZES } from '../config/quizzes.js';
import { LIKERT } from '../content/statements.js';
import { badRequest, listIssues, notFound } from '../lib/errors.js';
import { Question } from '../models/Question.js';
import { Statement } from '../models/Statement.js';
import { CATEGORIES, questionSchema } from '../schemas/index.js';
import { invalidateBank } from './questionBank.js';
import { defaultIrt } from './scoring.js';
import { SETS, effectiveStatements, setInfo } from './statements.js';

/**
 * What the admin panel does: list, add, change, hide and delete the questions
 * and statements quizzes draw from.
 *
 * Nothing is ever removed from the database. Deleting sets the status to
 * 'retired': quizzes stop using it at once, attempts that already contain it
 * still show and score it, and `npm run seed` does not bring it back.
 */

/** `prompt` is the kind of prompt a new question of the category starts with. */
const CATEGORY_INFO = {
  pattern: { label: 'Pattern recognition', hint: 'A pattern with a piece cut out; pick the piece that fits.', prompt: 'pattern' },
  matrix: { label: 'Abstract reasoning', hint: 'A grid of figures with one missing.', prompt: 'matrix' },
  series: { label: 'Numerical reasoning', hint: 'A number sequence with a gap.', prompt: 'text' },
  spatial: { label: 'Spatial reasoning', hint: 'Shapes to turn or compare in your head.', prompt: 'figure' },
  logic: { label: 'Logical reasoning', hint: 'Analogies, odd one out, ordering, deduction.', prompt: 'text' },
  strategy: { label: 'Strategic thinking', hint: 'A situation and a few plans, one of them clearly strongest.', prompt: 'text' },
  rootcause: { label: 'Root cause analysis', hint: 'A situation and a few explanations or fixes, one of them right.', prompt: 'text' },
};

const invalid = (what, issues) => badRequest(`This ${what} cannot be saved yet.`, { issues });

/* ------------------------------------------------------------ overview */

const noCounts = () => ({ active: 0, draft: 0, retired: 0 });

/** Memory tasks one attempt of the quiz generates. They are made up on the spot, so there is nothing to edit. */
const memoryTasks = (quiz) =>
  (quiz.digits?.immediate ?? 0) +
  (quiz.digits?.delayed ?? 0) +
  (quiz.lists?.immediate ?? 0) +
  (quiz.lists?.delayed ?? 0) +
  (quiz.words?.length ?? 0);

/**
 * Everything the admin panel needs to draw its navigation and forms: the
 * quizzes with the pools each one draws from, and what is in every pool.
 */
export async function overview() {
  const [grouped, saved] = await Promise.all([
    Question.aggregate([{ $group: { _id: { category: '$category', status: '$status' }, count: { $sum: 1 } } }]),
    Statement.find().lean(),
  ]);

  const questionCounts = new Map(CATEGORIES.map((id) => [id, noCounts()]));
  for (const { _id, count } of grouped) {
    const counts = questionCounts.get(_id.category);
    if (counts && _id.status in counts) counts[_id.status] = count;
  }
  const statementCounts = new Map(SETS.map((id) => [id, noCounts()]));
  for (const s of effectiveStatements(saved)) {
    const counts = statementCounts.get(s.set);
    if (counts) counts[s.status] += 1;
  }

  const usedBy = (uses) => QUIZZES.filter(uses).map((quiz) => quiz.id);

  return {
    groups: [{ id: 'general', title: 'General' }, ...GROUPS.map(({ id, title }) => ({ id, title }))],
    quizzes: QUIZZES.map((quiz) => ({
      id: quiz.id,
      group: quiz.group,
      title: quiz.title,
      blurb: quiz.blurb,
      // In the order a visitor meets them. `perAttempt` is how many one attempt uses.
      pools: [
        ...(quiz.selfView ? [{ type: 'self', id: 'self', perAttempt: quiz.selfView.length, keys: quiz.selfView }] : []),
        ...Object.entries(quiz.questions ?? {}).map(([id, perAttempt]) => ({ type: 'questions', id, perAttempt })),
        ...Object.entries(quiz.statements ?? {}).map(([id, perAttempt]) => ({ type: 'statements', id, perAttempt })),
        ...(memoryTasks(quiz) > 0 ? [{ type: 'memory', id: 'memory', perAttempt: memoryTasks(quiz) }] : []),
      ],
    })),
    categories: CATEGORIES.map((id) => ({
      id,
      ...CATEGORY_INFO[id],
      counts: questionCounts.get(id),
      usedBy: usedBy((quiz) => quiz.questions?.[id]),
    })),
    sets: SETS.map((id) => ({
      ...setInfo(id),
      counts: statementCounts.get(id),
      usedBy: usedBy((quiz) => (id === 'self' ? quiz.selfView : quiz.statements?.[id])),
    })),
    likert: LIKERT,
  };
}

/* ------------------------------------------------------------ questions */

/** A question as the admin panel sees it - answer included, which the public API never sends. */
const questionView = (q) => ({
  id: String(q._id),
  key: q.key,
  category: q.category,
  difficulty: q.difficulty,
  status: q.status,
  prompt: q.prompt,
  options: q.options.map((o) => ({ id: o.id, content: o.content })),
  answerId: q.answerId,
  shown: q.stats?.shown ?? 0,
  correct: q.stats?.correct ?? 0,
  updatedAt: q.updatedAt,
});

const tidyContent = (content) => (content.kind === 'text' ? { ...content, text: content.text.trim() } : content);

function tidyPrompt(prompt) {
  const tidy = { ...prompt, text: prompt.text.trim() };
  if (tidy.kind === 'text') {
    const body = tidy.body?.trim();
    if (body) tidy.body = body;
    else delete tidy.body;
  }
  return tidy;
}

/**
 * The question to store, from what the admin panel sent. `previous` is the
 * stored question when this is a change. Throws a 400 listing what is wrong.
 */
function buildQuestion(input, key, previous) {
  // Options that are new get the first letters not in use; the others keep
  // their id, which attempts in progress refer to.
  const taken = new Set(input.options.flatMap((o) => o.id ?? []));
  const free = [...'abcdefgh'].filter((id) => !taken.has(id));
  const options = input.options.map((o) => ({ id: o.id ?? free.shift(), content: tidyContent(o.content) }));

  const issues = [];
  if (input.answer >= options.length) issues.push({ path: 'answer', message: 'Choose which option is correct.' });
  const rendered = options.map((o) => JSON.stringify(o.content));
  if (new Set(rendered).size !== rendered.length) issues.push({ path: 'options', message: 'Two options are the same.' });

  // Scoring parameters follow the level and the number of options. Unless
  // those change, keep what is stored: it may have been calibrated since.
  const sameShape = previous && previous.difficulty === input.difficulty && previous.options.length === options.length;
  const irt = sameShape
    ? { a: previous.irt.a, b: previous.irt.b, c: previous.irt.c }
    : defaultIrt(input.difficulty, options.length);

  const result = questionSchema.safeParse({
    key,
    category: input.category,
    difficulty: input.difficulty,
    prompt: tidyPrompt(input.prompt),
    options,
    answerId: options[Math.min(input.answer, options.length - 1)].id,
    irt,
  });
  if (!result.success) issues.push(...listIssues(result.error));
  if (issues.length > 0) throw invalid('question', issues);
  return result.data;
}

export async function listQuestions(category) {
  const questions = await Question.find({ category }).sort({ difficulty: 1, createdAt: 1, _id: 1 }).lean();
  return questions.map(questionView);
}

export async function getQuestion(id) {
  const question = await Question.findById(id).lean();
  if (!question) throw notFound('Question');
  return questionView(question);
}

export async function createQuestion(input) {
  const key = `${input.category}-${randomBytes(5).toString('hex')}`;
  const question = buildQuestion(input, key);
  const created = await Question.create({ ...question, status: input.status, editedAt: new Date() });
  invalidateBank();
  return questionView(created.toObject());
}

export async function updateQuestion(id, input) {
  const previous = await Question.findById(id).lean();
  if (!previous) throw notFound('Question');

  const { key: _key, ...content } = buildQuestion(input, previous.key, previous);
  const updated = await Question.findOneAndUpdate(
    { _id: previous._id },
    { $set: { ...content, status: input.status, editedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  ).lean();
  if (!updated) throw notFound('Question');
  invalidateBank();
  return questionView(updated);
}

/** Show, hide, delete ('retired') or restore a question without touching its content. */
export async function setQuestionStatus(id, status) {
  const updated = await Question.findOneAndUpdate({ _id: id }, { $set: { status } }, { returnDocument: 'after' }).lean();
  if (!updated) throw notFound('Question');
  invalidateBank();
  return questionView(updated);
}

/* ------------------------------------------------------------ statements */

const allStatements = async () => effectiveStatements(await Statement.find().lean());

async function findStatement(key) {
  const statement = (await allStatements()).find((s) => s.key === key);
  if (!statement) throw notFound('Statement');
  return statement;
}

/** Store a statement under its key (as a change to a built-in one, or as an addition) and return it as listed. */
async function saveStatement(key, { kind, set, facet, text, reverse, options, status }) {
  const saved = await Statement.findOneAndUpdate(
    { key },
    { $set: { kind, set, facet, text, reverse, status, ...(options ? { options } : {}) } },
    { upsert: true, returnDocument: 'after' },
  ).lean();
  invalidateBank();
  return effectiveStatements([saved]).find((s) => s.key === key);
}

/**
 * The statement to store, from what the admin panel sent. `info` describes
 * its set (setInfo). Throws a 400 listing what is wrong.
 */
function buildStatement(input, info) {
  const statement = { kind: info.kind, set: info.id, text: input.text, facet: null, reverse: false, status: input.status };
  const issues = [];

  if (info.kind === 'choice') {
    // One option per style of the dimension - no more, no fewer.
    const given = new Map((input.options ?? []).map((o) => [o.id, o.text]));
    statement.options = info.options.map(({ id, label }) => {
      if (!given.has(id)) issues.push({ path: `options.${id}`, message: `Write what the "${label}" option says.` });
      return { id, text: given.get(id) ?? '' };
    });
    if ([...given.keys()].some((id) => !info.options.some((o) => o.id === id))) {
      issues.push({ path: 'options', message: `The options of "${info.label}" are fixed: ${info.options.map((o) => o.label).join(', ')}.` });
    }
    if (new Set(given.values()).size !== given.size) issues.push({ path: 'options', message: 'Two options say the same thing.' });
  } else if (info.facets.length > 0) {
    if (!info.facets.some((f) => f.id === input.facet)) {
      issues.push({ path: 'facet', message: 'Choose what this statement is about.' });
    }
    statement.facet = input.facet ?? null;
    statement.reverse = Boolean(input.reverse);
  }

  if (issues.length > 0) throw invalid('statement', issues);
  return statement;
}

export async function listStatements(set) {
  if (!setInfo(set)) throw notFound('Statement set');
  return (await allStatements()).filter((s) => s.set === set);
}

export const getStatement = findStatement;

export async function createStatement(input) {
  const info = setInfo(input.set);
  if (!info) throw notFound('Statement set');
  if (info.id === 'self') {
    // Each quiz names the self-rating statements it opens with (config/quizzes.js).
    throw badRequest('Self-rating statements are fixed for each quiz. You can change their wording.');
  }
  const key = `${info.id}-${randomBytes(5).toString('hex')}`;
  return saveStatement(key, buildStatement(input, info));
}

export async function updateStatement(key, input) {
  const current = await findStatement(key);
  if (input.set !== current.set) throw badRequest('A statement cannot be moved to another set.');
  if (current.set === 'self') return saveStatement(key, { ...current, text: input.text });
  return saveStatement(key, buildStatement(input, setInfo(current.set)));
}

/** Show, hide, delete ('retired') or restore a statement without touching its content. */
export async function setStatementStatus(key, status) {
  const current = await findStatement(key);
  if (current.set === 'self' && status !== 'active') {
    throw badRequest('Self-rating statements are fixed for each quiz. You can change their wording.');
  }
  return saveStatement(key, { ...current, status });
}
