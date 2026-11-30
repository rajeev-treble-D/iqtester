import mongoose from 'mongoose';
import { z } from 'zod';

import { QUIZZES } from '../config/quizzes.js';
import { Admin } from '../models/Admin.js';
import { Attempt } from '../models/Attempt.js';
import { Question } from '../models/Question.js';
import { Statement } from '../models/Statement.js';
import { questionSchema } from '../schemas/index.js';
import { SEED_QUESTIONS } from './questions.js';

/**
 * Upserts the authored question bank and builds indexes. Idempotent: run it
 * on every deploy. Existing questions keep their answer statistics and their
 * status, so one that was hidden or deleted in the admin panel stays that way.
 * A question that was changed in the admin panel is skipped altogether: from
 * then on the database copy is the one that counts. Questions removed from
 * the source are left alone (delete them in the admin panel instead).
 *
 * Statements need no seeding: the built-in ones are read from the code, and
 * the collection only holds what the admin panel saved.
 */
export async function seedQuestions() {
  const questions = SEED_QUESTIONS.map((q) => {
    const result = questionSchema.safeParse(q);
    if (!result.success) {
      throw new Error(`Seed question "${q.key}" is invalid:\n${z.prettifyError(result.error)}`);
    }
    return result.data;
  });

  const keys = new Set(questions.map((q) => q.key));
  if (keys.size !== questions.length) throw new Error('Seed questions contain duplicate keys.');

  // Every collection's indexes, the admin accounts' included: in production
  // the server does not build them on boot, so this deploy step is where the
  // "one account per email" rule gets into the database.
  await Promise.all([Question.syncIndexes(), Attempt.syncIndexes(), Statement.syncIndexes(), Admin.syncIndexes()]);

  // `trusted`: sanitizeFilter is on globally, and this operator is ours.
  const edited = await Question.find({ editedAt: mongoose.trusted({ $ne: null }) }, { key: 1 }).lean();
  const kept = new Set(edited.map((q) => q.key));
  const fresh = questions.filter((q) => !kept.has(q.key));

  let upserted = 0;
  if (fresh.length > 0) {
    const outcome = await Question.bulkWrite(
      fresh.map(({ key, ...content }) => ({
        updateOne: {
          filter: { key },
          update: {
            $set: content,
            $setOnInsert: { status: 'active', version: 1, stats: { shown: 0, correct: 0 } },
          },
          upsert: true,
        },
      })),
    );
    upserted = outcome.upsertedCount;
  }
  return { upserted, total: questions.length, kept: questions.length - fresh.length };
}

/** For the seed log: which quizzes ask for more questions of a category than the bank has. */
export function bankCoverage() {
  const have = new Map();
  for (const q of SEED_QUESTIONS) have.set(q.category, (have.get(q.category) ?? 0) + 1);

  const short = QUIZZES.flatMap((quiz) =>
    Object.entries(quiz.questions ?? {})
      .filter(([category, wanted]) => (have.get(category) ?? 0) < wanted)
      .map(([category, wanted]) => `${quiz.id} wants ${wanted} ${category}, bank has ${have.get(category) ?? 0}`),
  );
  return short.length ? `Short of questions: ${short.join('; ')}` : 'Every quiz can be filled';
}
