import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/**
 * Password hashing for admin accounts, with Node's own scrypt (no native
 * module to build). The cost settings are stored with each hash, so they can
 * be raised later without breaking the passwords already saved.
 *
 * scrypt runs on the thread pool: a sign-in does not hold up other requests.
 */

// N=2^15, r=8, p=3: one of the settings OWASP lists for scrypt. About 0.1 s.
const COST = { N: 32768, r: 8, p: 3 };
const KEY_BYTES = 64;

const derive = (password, salt, { N, r, p }) =>
  new Promise((resolve, reject) => {
    // maxmem: scrypt needs 128 * N * r bytes, just over Node's default limit.
    scrypt(password, salt, KEY_BYTES, { N, r, p, maxmem: 256 * N * r }, (err, key) => (err ? reject(err) : resolve(key)));
  });

/** `scrypt$N$r$p$salt$hash`, salt and hash in base64. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$');
}

/** False for a wrong password and for anything that is not one of our hashes. */
export async function verifyPassword(password, stored) {
  const [scheme, N, r, p, salt, hash] = String(stored ?? '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const cost = { N: Number(N), r: Number(r), p: Number(p) };
  if (!Object.values(cost).every((n) => Number.isInteger(n) && n > 0)) return false;

  const expected = Buffer.from(hash, 'base64');
  const key = await derive(password, Buffer.from(salt, 'base64'), cost);
  return key.length === expected.length && timingSafeEqual(key, expected);
}
