import { Schema, model } from 'mongoose';
import { QUESTION_STATUSES } from './Question.js';

/**
 * A statement as changed or added in the admin panel.
 *
 * The statements the app ships with are in content/statements.js and are not
 * copied here. This collection holds only what the admin panel saved; a
 * document with the key of a built-in statement replaces it, any other key is
 * an addition (services/statements.js puts the two together).
 */
const statementSchema = new Schema(
  {
    // Attempts store this key, so it never changes.
    key: { type: String, required: true, unique: true, immutable: true },
    kind: { type: String, required: true, enum: ['likert', 'choice'] },
    // 'self', a mindset trait or a style dimension.
    set: { type: String, required: true },
    // likert, mindset: which part of the trait it reads.
    facet: { type: String, default: null },
    text: { type: String, required: true },
    // likert, mindset: worded the other way round (agreeing means less of the difficulty).
    reverse: { type: Boolean, default: false },
    // choice: one option per style of the dimension.
    options: {
      type: [new Schema({ id: { type: String, required: true }, text: { type: String, required: true } }, { _id: false })],
      default: undefined,
    },
    // Same meaning as for a question; 'retired' is how a built-in statement is deleted.
    status: { type: String, enum: QUESTION_STATUSES, default: 'active' },
  },
  { timestamps: true },
);

export const Statement = model('Statement', statementSchema);
