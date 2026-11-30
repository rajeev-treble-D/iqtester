import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

/**
 * Brakes on the admin API. `overrides` exist for the tests, which need a small
 * limit and no skip.
 */

const refuse = (message) => (_req, res) => {
  res.status(429).json({ error: { code: 'rate_limited', message } });
};

const base = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.isTest,
  // NOTE: counters are per process. With more than one API instance, plug in a
  // shared store here (see middleware/security.js).
};

/**
 * Guessing a password: ten wrong tries in a quarter of an hour, then sign-in
 * for that email waits. Counted per email rather than per IP: behind a proxy
 * every caller can share one address (or choose their own with
 * X-Forwarded-For), and guessing against a known account is the attack that
 * matters. Sign-ins that succeed are not counted.
 */
export const buildAdminLoginLimiter = (overrides = {}) =>
  rateLimit({
    ...base,
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `login:${String(req.body?.email ?? '').toLowerCase().trim() || 'anonymous'}`,
    handler: refuse('Too many wrong sign-in attempts for this account. Try again in a few minutes.'),
    ...overrides,
  });

/** Ordinary reads, per signed-in admin. Runs after the session check. */
export const buildAdminReadLimiter = (overrides = {}) =>
  rateLimit({
    ...base,
    windowMs: 60 * 1000,
    limit: 120,
    keyGenerator: (req) => `read:${String(req.admin._id)}`,
    handler: refuse('Too many requests. Slow down a moment.'),
    ...overrides,
  });

/** Anything that changes something. Tighter, because these are the actions worth abusing. */
export const buildAdminWriteLimiter = (overrides = {}) =>
  rateLimit({
    ...base,
    windowMs: 60 * 1000,
    limit: 30,
    keyGenerator: (req) => `write:${String(req.admin._id)}`,
    handler: refuse('Too many changes at once. Slow down a moment.'),
    ...overrides,
  });

/**
 * Changing the password asks for the current one. Only wrong ones are counted:
 * what this stops is a stolen session being used to guess the password that
 * would let it lock the real admin out.
 */
export const buildAdminPasswordLimiter = (overrides = {}) =>
  rateLimit({
    ...base,
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `password:${String(req.admin._id)}`,
    handler: refuse('Too many wrong passwords. Try again in a few minutes.'),
    ...overrides,
  });

export const adminLoginLimiter = buildAdminLoginLimiter();
export const adminReadLimiter = buildAdminReadLimiter();
export const adminWriteLimiter = buildAdminWriteLimiter();
export const adminPasswordLimiter = buildAdminPasswordLimiter();
