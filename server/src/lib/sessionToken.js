import { createHmac } from 'node:crypto';
import { safeEqual } from './random.js';

/**
 * Signed session tokens for the admin panel: standard JWTs (HS256), made with
 * Node's own crypto.
 *
 * Only tokens with exactly our header are accepted, so a token that names
 * another algorithm ("none" included) is refused before anything is trusted.
 */

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const HEADER = encode({ alg: 'HS256', typ: 'JWT' });

const signature = (data, secret) => createHmac('sha256', secret).update(data).digest('base64url');
const seconds = () => Math.floor(Date.now() / 1000);

/** A token carrying `payload`, good for `ttlSeconds`. `iat` and `exp` are added. */
export function signToken(payload, secret, ttlSeconds) {
  const now = seconds();
  const body = encode({ ...payload, iat: now, exp: now + ttlSeconds });
  return `${HEADER}.${body}.${signature(`${HEADER}.${body}`, secret)}`;
}

/** The payload of a token we signed that has not run out, otherwise null. */
export function verifyToken(token, secret) {
  const [header, body, sig, extra] = String(token ?? '').split('.');
  if (header !== HEADER || !body || !sig || extra !== undefined) return null;
  if (!safeEqual(sig, signature(`${header}.${body}`, secret))) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (typeof payload !== 'object' || payload === null) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= seconds()) return null;
  return payload;
}
