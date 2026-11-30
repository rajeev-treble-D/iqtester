import { HttpError, conflict } from '../lib/errors.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { signToken } from '../lib/sessionToken.js';
import { Admin } from '../models/Admin.js';

/**
 * Admin accounts and their sessions.
 *
 * There is no sign-up and no way to create an account through the API: the
 * first admin is made with `npm run seed:admin` (seed/admin.js), by someone
 * who can already reach the database.
 */

const HOUR = 60 * 60;
/** A working day by default; "Remember me" keeps the browser signed in for a month. */
export const SESSION_SECONDS = 8 * HOUR;
export const REMEMBERED_SESSION_SECONDS = 30 * 24 * HOUR;

/** What the panel may know about an account. */
export const adminView = (admin) => ({ id: String(admin._id), name: admin.name, email: admin.email });

const sessionFor = (admin, secret, rememberMe) => {
  const seconds = rememberMe ? REMEMBERED_SESSION_SECONDS : SESSION_SECONDS;
  // `scope` and `v` are checked on every request (middleware/adminAuth.js).
  const payload = { sub: String(admin._id), scope: 'admin', v: admin.sessionVersion ?? 0 };
  return { token: signToken(payload, secret, seconds), seconds };
};

/** Used by the seed script and the tests. */
export async function createAdmin({ name, email, password }) {
  const address = email.toLowerCase().trim();
  if (await Admin.exists({ email: address })) throw conflict('email_taken', 'An admin with this email already exists.');
  const admin = await Admin.create({
    name: name?.trim() || address.split('@')[0],
    email: address,
    passwordHash: await hashPassword(password),
  });
  return adminView(admin);
}

export async function signIn({ email, password, rememberMe = false }, secret) {
  const admin = await Admin.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');

  // One answer for "no such account" and "wrong password", so sign-in cannot
  // be used to find out which addresses are admins.
  const refuse = () => new HttpError(401, 'wrong_credentials', 'Incorrect email or password.');
  if (!admin || !(await verifyPassword(password, admin.passwordHash))) throw refuse();
  // Checked after the password, so a suspended account is not revealed to a guesser.
  if (admin.isActive === false) throw new HttpError(403, 'account_suspended', 'This account is suspended.');

  await Admin.updateOne({ _id: admin._id }, { $set: { lastLoginAt: new Date() } });
  return { user: adminView(admin), rememberMe, ...sessionFor(admin, secret, rememberMe) };
}

/**
 * Sets a new password and ends every session of the account: wherever else it
 * was signed in, it now has to sign in again. The caller gets a fresh session
 * so the browser that made the change stays in.
 */
export async function changePassword(adminId, { currentPassword, newPassword }, secret) {
  const admin = await Admin.findById(adminId).select('+passwordHash');
  if (!admin) throw new HttpError(401, 'unauthorized', 'This account no longer exists.');
  if (!(await verifyPassword(currentPassword, admin.passwordHash))) {
    throw new HttpError(403, 'wrong_password', 'That is not your current password.');
  }
  if (newPassword === currentPassword) {
    throw new HttpError(400, 'bad_request', 'The new password is the same as the current one.');
  }

  await setPassword(admin, newPassword);
  return { user: adminView(admin), rememberMe: false, ...sessionFor(admin, secret, false) };
}

/** Also used by the seed script, to reset a forgotten password. */
export async function setPassword(admin, password) {
  admin.passwordHash = await hashPassword(password);
  admin.sessionVersion = (admin.sessionVersion ?? 0) + 1;
  await admin.save();
}
