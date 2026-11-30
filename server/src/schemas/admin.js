import { z } from 'zod';
import { CATEGORIES } from './constants.js';
import { contentSchema, promptSchema } from './question.js';

/**
 * Request bodies of the admin panel's API (/api/v1/admin). These only check
 * the shape; services/admin.js then builds the stored question or statement
 * and checks that it makes sense (one correct option, a known facet...).
 */

const email = z.string().trim().toLowerCase().max(200).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'A valid email is required.');

/** Body of POST /admin/auth/login. */
export const loginRequestSchema = z.strictObject({
  email,
  password: z.string().min(1, 'Password is required.').max(200),
  /** Keep this browser signed in for a month instead of a working day. */
  rememberMe: z.boolean().optional(),
});

/** Body of POST /admin/auth/password. */
export const passwordChangeSchema = z.strictObject({
  currentPassword: z.string().min(1, 'Enter your current password.').max(200),
  newPassword: z.string().min(8, 'The new password needs at least 8 characters.').max(200),
});

/** What the admin panel can set directly. `retired` (deleted) has its own request. */
const visibility = z.enum(['active', 'draft']);

/** Body of POST /admin/questions and PUT /admin/questions/:id. */
export const questionInputSchema = z.strictObject({
  category: z.enum(CATEGORIES),
  difficulty: z.number().int().min(1).max(5),
  status: visibility,
  prompt: promptSchema,
  /**
   * In the order the admin panel lists them. An existing option is sent with
   * its id, which it keeps (attempts in progress refer to it); a new one is
   * sent without and gets an id on the server.
   */
  options: z
    .array(z.strictObject({ id: z.string().regex(/^[a-z0-9]{1,8}$/).optional(), content: contentSchema }))
    .min(3)
    .max(8),
  /** Position of the correct option in `options`. */
  answer: z.number().int().min(0).max(7),
});

/** Body of PUT /admin/questions/:id/status and /admin/statements/:key/status. */
export const statusInputSchema = z.strictObject({ status: z.enum(['active', 'draft', 'retired']) });

const name = z.string().regex(/^[a-z]{2,24}$/);
const wording = z.string().trim().min(1).max(200);

/** Body of POST /admin/statements and PUT /admin/statements/:key. */
export const statementInputSchema = z.strictObject({
  /** 'self', a mindset trait or a style dimension. Cannot change once the statement exists. */
  set: name,
  text: wording,
  status: visibility,
  /** Mindset statements: which part of the trait it reads, and whether it is worded the other way round. */
  facet: name.nullable().optional(),
  reverse: z.boolean().optional(),
  /** Style statements: what each style of the dimension would do. */
  options: z
    .array(z.strictObject({ id: name, text: wording }))
    .max(8)
    .optional(),
});
