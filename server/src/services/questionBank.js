import mongoose from 'mongoose';

import { cryptoRng } from '../lib/random.js';
import { Question } from '../models/Question.js';
import { Statement } from '../models/Statement.js';
import { effectiveStatements } from './statements.js';

/**
 * In-process cache of everything quizzes draw from: the active questions and
 * the statements.
 *
 * Both change rarely and are read on every request, so each API instance
 * keeps them in memory and refreshes on a short TTL. That leaves one small
 * MongoDB read (the attempt) per request and lets instances scale out without
 * any shared cache. The admin panel clears the cache of the instance it talks
 * to, so a change there shows at once; other instances follow within the TTL.
 */

const TTL_MS = 60_000;

let bank = null;
let loading = null;

async function loadBank() {
  const [questions, saved] = await Promise.all([Question.find({ status: 'active' }).lean(), Statement.find().lean()]);
  return indexBank(questions, effectiveStatements(saved));
}

/** Exported for tests, which build a bank without a database (and so with the built-in statements). */
export function indexBank(questions, statements = effectiveStatements()) {
  const byId = new Map();
  const byCategory = new Map();
  for (const q of questions) {
    byId.set(String(q._id), q);
    const list = byCategory.get(q.category);
    if (list) list.push(q);
    else byCategory.set(q.category, [q]);
  }

  // Every statement by key, whatever its status: an attempt in progress still
  // has to show one that was hidden or deleted after the attempt was laid out.
  const statementByKey = new Map();
  // The ones new attempts draw from.
  const statementsBySet = new Map();
  for (const s of statements) {
    statementByKey.set(s.key, s);
    if (s.status !== 'active') continue;
    const list = statementsBySet.get(s.set);
    if (list) list.push(s);
    else statementsBySet.set(s.set, [s]);
  }

  return { loadedAt: Date.now(), byId, byCategory, statementByKey, statementsBySet };
}

export async function getBank() {
  if (bank && Date.now() - bank.loadedAt < TTL_MS) return bank;
  // Collapse concurrent refreshes into a single query.
  loading ??= loadBank()
    .then((fresh) => (bank = fresh))
    .finally(() => (loading = null));
  return loading;
}

export function invalidateBank() {
  bank = null;
}

/**
 * A random question of this category that the attempt hasn't seen, as close
 * to `level` as the bank allows. Undefined when the category is used up.
 */
export function pickQuestion(source, category, level, usedIds, rng = cryptoRng) {
  const unused = (source.byCategory.get(category) ?? []).filter((q) => !usedIds.has(String(q._id)));
  if (unused.length === 0) return undefined;
  const nearest = Math.min(...unused.map((q) => Math.abs(q.difficulty - level)));
  const candidates = unused.filter((q) => Math.abs(q.difficulty - level) === nearest);
  return candidates[rng(candidates.length)];
}

/** Look questions up by id: cache first, database for anything hidden or deleted since. */
export async function getQuestionsByIds(ids) {
  const current = await getBank();
  const found = new Map();
  const missing = [];
  for (const id of ids) {
    const hit = current.byId.get(String(id));
    if (hit) found.set(String(id), hit);
    else missing.push(id);
  }
  if (missing.length > 0) {
    // `trusted` because sanitizeFilter is on globally; these ids come from our own data.
    const docs = await Question.find({ _id: mongoose.trusted({ $in: missing }) }).lean();
    for (const doc of docs) found.set(String(doc._id), doc);
  }
  return found;
}

/**
 * The order an attempt shows a question's options in, without any option that
 * was removed from the question after the step was served. Both showing the
 * step and checking the answer go through this, so positions always agree.
 */
export function shownOrder(question, order) {
  const ids = new Set(question.options.map((o) => o.id));
  return order.filter((id) => ids.has(id));
}

/**
 * The only shape of a question that leaves the server: no key, no ids, no
 * answer, no difficulty data - just what to draw, with options in the
 * attempt's own order.
 */
export function toPublicQuestion(question, order) {
  const byId = new Map(question.options.map((o) => [o.id, o.content]));
  return {
    category: question.category,
    prompt: question.prompt,
    options: order.map((id) => {
      const content = byId.get(id);
      if (!content) throw new Error(`question ${question.key} has no option "${id}"`);
      return content;
    }),
  };
}
