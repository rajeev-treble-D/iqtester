import { cryptoRng, shuffle } from '../lib/random.js';

/** Steps the test taker has to answer (the rest are just "continue"). */
export const isAnswerable = (step) =>
  !step.skipped && (step.kind === 'question' || step.kind === 'statement' || step.kind === 'recall');

const times = (n, make) => Array.from({ length: Math.max(0, n) }, make);

/** Memory tasks shown for a few seconds: a sequence of digits or letters, or a list of words. */
export const isTimed = (step) => step.variant === 'digits' || step.variant === 'words';

/**
 * `wanted` statements from one set (`pool`). A set with facets (the mindset
 * quizzes) is sampled evenly across them, and within a facet two statements in
 * five are the ones worded the other way round - so a short quiz and a long
 * one read every facet the same way, whichever statements happen to be drawn.
 */
function pickStatements(pool, wanted, rng) {
  const byFacet = new Map();
  for (const s of shuffle(pool, rng)) {
    byFacet.set(s.facet, [...(byFacet.get(s.facet) ?? []), s]);
  }
  const queues = shuffle([...byFacet.values()], rng).map((facet) => {
    const direct = facet.filter((s) => !s.reverse);
    const reversed = facet.filter((s) => s.reverse);
    const queue = [];
    while (direct.length + reversed.length > 0) {
      queue.push(...direct.splice(0, 1), ...reversed.splice(0, 1), ...direct.splice(0, 1));
    }
    return queue;
  });

  const picked = [];
  for (let round = 0; picked.length < wanted && queues.some((q) => q.length > round); round++) {
    for (const queue of queues) {
      if (queue[round] && picked.length < wanted) picked.push(queue[round]);
    }
  }
  return shuffle(picked, rng);
}

/**
 * Turn a quiz recipe (config/quizzes.js) into the ordered steps of one attempt.
 *
 * The self-rating comes first. Everything else is mixed: each kind of step is
 * spread evenly over the whole quiz with a little randomness, so the quiz never
 * feels like one block after another and no two attempts have the same order.
 *
 * Bank questions are only given a category here. The question itself is
 * chosen when the step is served, at the difficulty reached by then.
 * Statements are chosen here, from the active ones in the bank.
 *
 * `level` is a starting difficulty carried over from an earlier General quiz;
 * with it there is nothing to self-rate.
 */
export function buildLayout(quiz, bank, { rng = cryptoRng, level } = {}) {
  const statement = (s) =>
    s.kind === 'choice'
      ? { kind: 'statement', ref: s.key, order: shuffle(s.options.map((o) => o.id), rng) }
      : { kind: 'statement', ref: s.key };

  const active = (key) => {
    const s = bank.statementByKey.get(key);
    return s?.status === 'active' ? [s] : [];
  };
  const intro = level ? [] : (quiz.selfView ?? []).flatMap(active).map(statement);

  // A unit is one or more steps that stay together. Units within a group keep their order.
  let memoryId = 0;
  const memory = (variant, delayed = false) => {
    const id = ++memoryId;
    return {
      memory: true,
      delayed,
      steps: [
        { kind: 'memorize', variant, memoryId: id },
        { kind: 'recall', variant, memoryId: id },
      ],
    };
  };

  const groups = [];
  for (const [category, wanted] of Object.entries(quiz.questions ?? {})) {
    const available = bank.byCategory.get(category)?.length ?? 0;
    groups.push(times(Math.min(wanted, available), () => ({ steps: [{ kind: 'question', category }] })));
  }
  for (const [set, wanted] of Object.entries(quiz.statements ?? {})) {
    const pool = bank.statementsBySet.get(set) ?? [];
    groups.push(pickStatements(pool, wanted, rng).map((s) => ({ steps: [statement(s)] })));
  }
  groups.push([
    ...times(quiz.digits?.immediate ?? 0, () => memory('digits')),
    ...times(quiz.lists?.immediate ?? 0, () => memory('words')),
    ...times(quiz.digits?.delayed ?? 0, () => memory('digits', true)),
    ...times(quiz.lists?.delayed ?? 0, () => memory('words', true)),
  ]);

  const jitter = () => rng(1000) / 1000;
  const units = groups.flatMap((group) => group.map((unit, i) => ({ ...unit, at: (i + jitter()) / group.length })));

  // Words: seen at one point, asked about much later.
  for (const { show, ask } of quiz.words ?? []) {
    const [word, recall] = memory('word').steps;
    units.push({ memory: true, steps: [word], at: show - 0.001 });
    units.push({ memory: true, steps: [recall], at: ask[0] + jitter() * (ask[1] - ask[0]) });
  }
  units.sort((a, b) => a.at - b.at);

  // Delayed recall: pull the next ordinary steps in between seeing and being asked.
  const gap = quiz.gap ?? 2;
  const body = [];
  while (units.length > 0) {
    const unit = units.shift();
    if (!unit.delayed) {
      // An ordinary step that a later delayed task needs in between is held
      // back for it; otherwise the last tasks would end up with nothing to wait through.
      const needed = units.filter((u) => u.delayed).length * gap;
      const spare = units.filter((u) => !u.memory).length;
      if (!unit.memory && needed > spare) {
        units.splice(units.findIndex((u) => u.delayed) + 1, 0, unit);
        continue;
      }
      body.push(...unit.steps);
      continue;
    }
    const between = [];
    for (let i = 0; i < units.length && between.length < gap; ) {
      if (units[i].memory) i++;
      else between.push(...units.splice(i, 1)[0].steps);
    }
    body.push(unit.steps[0], ...between, unit.steps[1]);
  }

  const steps = [...intro, ...body];

  // In-between screens, by share of questions answered. Never between a
  // sequence or list and its question, and never two in a row.
  const count = steps.filter(isAnswerable).length;
  for (const info of [...(quiz.info ?? [])].sort((a, b) => a.at - b.at)) {
    const target = Math.round(info.at * count);
    let answered = 0;
    let open = 0;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (i > 0 && answered >= target && open === 0 && steps[i - 1].kind !== 'info') {
        steps.splice(i, 0, { kind: 'info', variant: info.variant });
        break;
      }
      if (isAnswerable(step)) answered++;
      if (isTimed(step)) open += step.kind === 'memorize' ? 1 : -1;
    }
  }

  // Link the two halves of each memory task by their final positions.
  const halves = new Map();
  steps.forEach((step, i) => {
    if (step.memoryId) halves.set(step.memoryId, [...(halves.get(step.memoryId) ?? []), i]);
  });
  return steps.map(({ memoryId, ...step }, i) => ({
    ...step,
    ...(memoryId ? { pair: halves.get(memoryId).find((k) => k !== i) } : {}),
    choice: null,
    correct: null,
    servedAt: null,
    answeredAt: null,
  }));
}
