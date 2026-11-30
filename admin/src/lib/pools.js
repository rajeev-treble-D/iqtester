/**
 * A quiz draws from "pools": a category of right/wrong questions, a set of
 * statements, its own self-rating statements, or generated memory tasks. The
 * server's overview lists them per quiz; this adds the words to show.
 */
export function describePool(overview, pool) {
  if (pool.type === 'questions') {
    const category = overview.categories.find((c) => c.id === pool.id);
    return { ...category, noun: 'question', plural: 'questions' };
  }
  if (pool.type === 'statements') {
    const set = overview.sets.find((s) => s.id === pool.id);
    return set.kind === 'choice'
      ? { ...set, hint: '"What would you do" situations. Each answer stands for one style.', noun: 'situation', plural: 'situations' }
      : { ...set, hint: 'Statements answered from "Strongly agree" to "Strongly disagree".', noun: 'statement', plural: 'statements' };
  }
  if (pool.type === 'self') {
    const set = overview.sets.find((s) => s.id === 'self');
    return {
      ...set,
      // Each quiz has its own few; the set's counts cover all quizzes together.
      counts: { active: pool.keys.length, draft: 0, retired: 0 },
      usedBy: [],
      hint: 'The statements this quiz opens with. The answers decide how hard the first questions are.',
      noun: 'statement',
      plural: 'statements',
    };
  }
  return {
    id: 'memory',
    label: 'Memory tasks',
    hint: 'Words, word lists and sequences of digits or letters.',
    counts: null,
    usedBy: [],
    noun: 'task',
    plural: 'tasks',
  };
}

/** "Logic & Reasoning, Memory & Focus": the other quizzes that draw from the same pool. */
export function sharedWith(overview, meta, quizId) {
  return meta.usedBy
    .filter((id) => id !== quizId)
    .map((id) => overview.quizzes.find((q) => q.id === id)?.title)
    .filter(Boolean);
}

/** Where a pool of a quiz is listed, and the form for one of its items ("new" for a new one). */
export const poolPath = (quizId, poolId) => `/quizzes/${quizId}/${poolId}`;
export const itemPath = (quizId, poolId, itemId) => `/quizzes/${quizId}/${poolId}/${itemId}`;
