import { Schema, model } from 'mongoose';

/**
 * Someone who may sign in to the admin panel. Visitors of the quizzes have no
 * accounts at all, so this collection is only ever the panel's staff.
 *
 * The first one is made with `npm run seed:admin`; there is no sign-up.
 */
const adminSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200 },
    // lib/password.js. Never selected unless asked for, so it cannot leak into a response.
    passwordHash: { type: String, required: true, select: false },
    // A suspended account loses the panel at once, mid-session.
    isActive: { type: Boolean, default: true },
    // Every session carries the number it was opened under. A password change
    // raises it, which ends all the sessions opened before.
    sessionVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const Admin = model('Admin', adminSchema);
