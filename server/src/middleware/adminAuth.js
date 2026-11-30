import { HttpError } from '../lib/errors.js';
import { verifyToken } from '../lib/sessionToken.js';
import { Admin } from '../models/Admin.js';

/**
 * Guards for the admin panel's API (/api/v1/admin).
 *
 * The panel is a browser, so its session is an httpOnly cookie it cannot read
 * (a script injected into the panel could not steal it). Visitors of the
 * quizzes never get this cookie and never reach these routes.
 *
 * The account is read from the database on every request, never trusted from
 * the token: suspending an admin or changing a password takes effect at once.
 */

export const ADMIN_COOKIE = 'iq_admin_token';

const unauthorized = (message) => new HttpError(401, 'unauthorized', message);
const forbidden = (code, message) => new HttpError(403, code, message);

/** One named cookie does not justify a cookie-parser dependency. */
function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1 || part.slice(0, eq).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(eq + 1).trim());
    } catch {
      return null; // A malformed cookie is no cookie.
    }
  }
  return null;
}

const bearer = (req) => {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
};

/**
 * `secret` signs the sessions (JWT_SECRET). Without one there is no admin
 * panel: every route answers 503.
 */
export function adminGuards(secret) {
  return {
    enabled(_req, _res, next) {
      if (!secret) {
        throw new HttpError(
          503,
          'admin_disabled',
          'The admin panel is switched off. Set JWT_SECRET in server/.env and restart the server.',
        );
      }
      next();
    },

    /**
     * Signed in, as an admin whose account still stands. Cookie first, Bearer
     * second: the Bearer path is what lets curl and the tests use the API
     * without a cookie jar.
     */
    async protect(req, _res, next) {
      const token = readCookie(req, ADMIN_COOKIE) ?? bearer(req);
      if (!token) throw unauthorized('Sign in to the admin panel.');

      const payload = verifyToken(token, secret);
      // Marked at sign-in, so no other token this server might ever sign with
      // the same secret can be used here.
      if (!payload || payload.scope !== 'admin' || !/^[a-f0-9]{24}$/.test(String(payload.sub))) {
        throw unauthorized('Your session has ended. Please sign in again.');
      }

      const admin = await Admin.findById(payload.sub).lean();
      if (!admin) throw unauthorized('This account no longer exists.');
      // Opened before the password last changed (models/Admin.js).
      if (payload.v !== (admin.sessionVersion ?? 0)) throw unauthorized('Your session has ended. Please sign in again.');
      if (admin.isActive === false) throw forbidden('account_suspended', 'This account is suspended.');

      req.admin = admin;
      next();
    },
  };
}

/**
 * CSRF defence for the cookie.
 *
 * A browser attaches the cookie to any request a page can make to this API,
 * including one made by another site. So a request that changes something has
 * to prove it came from the panel's own JavaScript, with a custom header: a
 * form post or an <img> cannot set one, and a cross-origin fetch that sets one
 * is preflighted, which only the panel's own origin passes (ADMIN_ORIGINS).
 *
 * A request that carries its token in the Authorization header is exempt: a
 * browser never adds that by itself, so there is nothing to forge.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function requireAdminCsrfHeader(req, _res, next) {
  if (SAFE_METHODS.has(req.method) || bearer(req)) return next();
  if (req.headers['x-admin-request'] !== '1') {
    return next(forbidden('csrf_header_missing', 'Missing X-Admin-Request header.'));
  }
  return next();
}
