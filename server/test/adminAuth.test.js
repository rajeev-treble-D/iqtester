import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDb, disconnectDb } from '../src/lib/db.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { signToken, verifyToken } from '../src/lib/sessionToken.js';
import { ADMIN_COOKIE } from '../src/middleware/adminAuth.js';
import { buildAdminLoginLimiter, buildAdminWriteLimiter } from '../src/middleware/adminRateLimit.js';
import { Admin } from '../src/models/Admin.js';
import { createAdmin } from '../src/services/adminAccounts.js';

/**
 * Who gets into the admin panel's API, and what a session may do. The parts
 * that need accounts run against a real MongoDB (a throwaway database); set
 * MONGODB_URI_TEST to point somewhere else. Skipped if nothing answers.
 */
const uri = process.env.MONGODB_URI_TEST ?? 'mongodb://127.0.0.1:27017/iqtest_test';

let available = true;
try {
  await connectDb(uri);
} catch {
  available = false;
  console.warn(`MongoDB not reachable at ${uri} - skipping admin sign-in tests.`);
}

const SECRET = 'a-secret-used-only-by-the-sign-in-tests-0123456789';
const app = createApp({ jwtSecret: SECRET });
const BASE = '/api/v1/admin';

describe('passwords', () => {
  it('are stored as salted hashes that only the right password matches', async () => {
    const hash = await hashPassword('correct horse battery');
    expect(hash).toMatch(/^scrypt\$32768\$8\$3\$/);
    expect(hash).not.toContain('correct horse');
    // Salted: the same password never gives the same hash twice.
    expect(await hashPassword('correct horse battery')).not.toBe(hash);

    expect(await verifyPassword('correct horse battery', hash)).toBe(true);
    expect(await verifyPassword('correct horse batterx', hash)).toBe(false);
    expect(await verifyPassword('', hash)).toBe(false);
    for (const junk of [undefined, '', 'plain-text', 'scrypt$1$1$1$$', 'bcrypt$10$abc$def$x$y']) {
      expect(await verifyPassword('correct horse battery', junk)).toBe(false);
    }
  });
});

describe('session tokens', () => {
  const payload = { sub: 'a'.repeat(24), scope: 'admin', v: 0 };

  it('are only good as signed, and only until they run out', () => {
    const token = signToken(payload, SECRET, 60);
    expect(verifyToken(token, SECRET)).toMatchObject(payload);
    expect(verifyToken(token, `${SECRET}x`)).toBeNull();
    expect(verifyToken(signToken(payload, SECRET, 0), SECRET)).toBeNull();
    expect(verifyToken(signToken(payload, SECRET, -60), SECRET)).toBeNull();

    // Another payload under the old signature.
    const [header, , signature] = token.split('.');
    const swapped = Buffer.from(JSON.stringify({ ...payload, sub: 'b'.repeat(24), exp: 9_999_999_999 })).toString('base64url');
    expect(verifyToken(`${header}.${swapped}.${signature}`, SECRET)).toBeNull();
    for (const junk of [undefined, '', 'abc', 'a.b', 'a.b.c', `${token}.extra`]) {
      expect(verifyToken(junk, SECRET)).toBeNull();
    }
  });

  it('refuse a token that names another algorithm', () => {
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const body = encode({ ...payload, iat: 1, exp: 9_999_999_999 });
    expect(verifyToken(`${encode({ alg: 'none', typ: 'JWT' })}.${body}.`, SECRET)).toBeNull();
    expect(verifyToken(`${encode({ alg: 'none', typ: 'JWT' })}.${body}.x`, SECRET)).toBeNull();
  });
});

describe('limits on the admin API', () => {
  /** A stand-in route behind one limiter: it succeeds when the password is "right". */
  const behind = (limiter) => {
    const guarded = express();
    guarded.use(express.json());
    guarded.post('/', (req, _res, next) => ((req.admin = { _id: req.get('x-admin') }), next()), limiter, (req, res) => {
      res.status(req.body.password === 'right' ? 200 : 401).json({});
    });
    return guarded;
  };
  const tryIt = (guarded, body, admin = 'one') => request(guarded).post('/').set('x-admin', admin).send(body);

  it('pause sign-in for an email after too many wrong passwords, wherever they come from', async () => {
    const guarded = behind(buildAdminLoginLimiter({ limit: 2, skip: () => false }));
    const owner = { email: 'Owner@Example.com' };

    // Getting it right never counts.
    for (let i = 0; i < 4; i++) await tryIt(guarded, { ...owner, password: 'right' }).expect(200);

    await tryIt(guarded, { ...owner, password: 'guess-1' }).expect(401);
    await tryIt(guarded, { email: ' owner@example.com ', password: 'guess-2' }).expect(401);
    // Paused now, even for the right password, and whatever the spelling of the address.
    const paused = await tryIt(guarded, { ...owner, password: 'right' }).expect(429);
    expect(paused.body.error.code).toBe('rate_limited');
    // Another account is not affected.
    await tryIt(guarded, { email: 'other@example.com', password: 'right' }).expect(200);
  });

  it('cap how fast one admin can change things, without slowing another', async () => {
    const guarded = behind(buildAdminWriteLimiter({ limit: 3, skip: () => false }));
    for (let i = 0; i < 3; i++) await tryIt(guarded, { password: 'right' }).expect(200);
    await tryIt(guarded, { password: 'right' }).expect(429);
    await tryIt(guarded, { password: 'right' }, 'two').expect(200);
  });
});

describe.skipIf(!available)('admin sign-in', () => {
  const OWNER = { name: 'Owner', email: 'owner@example.com', password: 'a-long-test-password' };
  const login = (body = { email: OWNER.email, password: OWNER.password }) => request(app).post(`${BASE}/auth/login`).send(body);
  const withToken = (token) => ({ Authorization: `Bearer ${token}` });
  /** Sign in the way the panel does (a browser sends an Origin) and keep the cookie. */
  const browserSession = async (body) => {
    const res = await login(body).set('Origin', env.adminOrigins[0]).expect(200);
    return { res, cookie: res.headers['set-cookie'][0].split(';')[0] };
  };

  beforeAll(async () => {
    await mongoose.connection.dropDatabase();
    await createAdmin(OWNER);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDb();
  });

  it('is switched off until JWT_SECRET is set', async () => {
    const off = createApp({ jwtSecret: null });
    const refused = await request(off).post(`${BASE}/auth/login`).send({ email: OWNER.email, password: OWNER.password }).expect(503);
    expect(refused.body.error.code).toBe('admin_disabled');
    await request(off).get(`${BASE}/overview`).expect(503);
    // The public site does not depend on it.
    await request(off).get('/healthz').expect(200);
  });

  it('lets in the right email and password, and says the same about every wrong one', async () => {
    const ok = await login().expect(200);
    expect(ok.body.user).toEqual({ id: expect.stringMatching(/^[a-f0-9]{24}$/), name: 'Owner', email: 'owner@example.com' });
    expect(JSON.stringify(ok.body)).not.toMatch(/passwordHash|scrypt/);
    // The address is not case-sensitive.
    await login({ email: '  OWNER@example.COM ', password: OWNER.password }).expect(200);

    const wrongPassword = await login({ email: OWNER.email, password: 'not-the-password' }).expect(401);
    const noSuchAccount = await login({ email: 'nobody@example.com', password: OWNER.password }).expect(401);
    // Nothing to tell an address that is an admin from one that is not.
    expect(wrongPassword.body).toEqual(noSuchAccount.body);
    expect(wrongPassword.body.error.code).toBe('wrong_credentials');

    await login({}).expect(400);
    await login({ email: 'not-an-email', password: 'x' }).expect(400);
    await login({ email: OWNER.email, password: { $ne: '' } }).expect(400);
    await login({ email: { $gt: '' }, password: OWNER.password }).expect(400);
    await login({ email: OWNER.email, password: OWNER.password, role: 'owner' }).expect(400);
  });

  it('has no way to make an account through the API', async () => {
    for (const path of ['/auth/register', '/auth/signup', '/admins', '/users']) {
      const res = await request(app).post(`${BASE}${path}`).send({ name: 'Mallory', email: 'mallory@example.com', password: 'a-long-password' });
      expect(res.status, path).toBe(401);
    }
    expect(await Admin.countDocuments()).toBe(1);
  });

  it('gives a browser its session as a cookie no script can read, and nothing else', async () => {
    const { res } = await browserSession();
    const [cookie] = res.headers['set-cookie'];
    expect(cookie).toMatch(new RegExp(`^${ADMIN_COOKIE}=[\\w-]+\\.[\\w-]+\\.[\\w-]+;`));
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    // Only ever sent to the admin API, and gone after a working day.
    expect(cookie).toContain('Path=/api/v1/admin');
    expect(cookie).toContain('Max-Age=28800');
    expect(res.body).toEqual({ user: expect.any(Object) });

    const remembered = await login({ email: OWNER.email, password: OWNER.password, rememberMe: true })
      .set('Origin', env.adminOrigins[0])
      .expect(200);
    expect(remembered.headers['set-cookie'][0]).toContain('Max-Age=2592000');

    // A caller that is not a browser page gets the token too, to send as a Bearer.
    expect((await login().expect(200)).body.token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it('wants proof that a change came from the panel itself (CSRF)', async () => {
    const { cookie } = await browserSession();
    const question = {
      category: 'logic',
      difficulty: 1,
      status: 'draft',
      prompt: { kind: 'text', text: 'Placed by another site?' },
      options: ['Yes', 'No', 'Maybe'].map((word) => ({ content: { kind: 'text', text: word } })),
      answer: 1,
    };

    // Reading is fine: the cookie alone is the session.
    const me = await request(app).get(`${BASE}/auth/me`).set('Cookie', cookie).expect(200);
    expect(me.body.user.email).toBe(OWNER.email);

    // What another site could send: the cookie rides along, the header does not.
    const forged = await request(app).post(`${BASE}/questions`).set('Cookie', cookie).send(question).expect(403);
    expect(forged.body.error.code).toBe('csrf_header_missing');
    await request(app).delete(`${BASE}/statements/conf-fear-avoid`).set('Cookie', cookie).expect(403);
    await request(app).post(`${BASE}/questions`).set('Cookie', cookie).set('X-Admin-Request', 'yes').send(question).expect(403);

    // What the panel sends.
    await request(app).post(`${BASE}/questions`).set('Cookie', cookie).set('X-Admin-Request', '1').send(question).expect(201);

    // A token sent on purpose in a header is not something a browser adds by itself.
    const { token } = (await login().expect(200)).body;
    await request(app).post(`${BASE}/questions`).set(withToken(token)).send(question).expect(201);
  });

  it('only answers the panel’s own addresses across origins', async () => {
    const preflight = (origin) =>
      request(app)
        .options(`${BASE}/questions`)
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type,x-admin-request');

    const panel = await preflight(env.adminOrigins[0]);
    expect(panel.headers['access-control-allow-origin']).toBe(env.adminOrigins[0]);
    expect(panel.headers['access-control-allow-credentials']).toBe('true');
    expect(panel.headers['access-control-allow-headers']).toContain('X-Admin-Request');

    for (const origin of ['https://evil.example', ...env.corsOrigins.filter((o) => !env.adminOrigins.includes(o))]) {
      const other = await preflight(origin);
      expect(other.headers['access-control-allow-origin'], origin).toBeUndefined();
    }
  });

  it('accepts no token but one it signed for an admin session', async () => {
    const owner = await Admin.findOne({ email: OWNER.email }).lean();
    const sub = String(owner._id);
    const refused = async (token, why) => {
      const res = await request(app).get(`${BASE}/auth/me`).set(withToken(token));
      expect(res.status, why).toBe(401);
    };

    await request(app).get(`${BASE}/auth/me`).set(withToken(signToken({ sub, scope: 'admin', v: 0 }, SECRET, 60))).expect(200);

    await refused(signToken({ sub, scope: 'admin', v: 0 }, 'some-other-secret-that-is-long-enough-000', 60), 'another secret');
    await refused(signToken({ sub, v: 0 }, SECRET, 60), 'no scope');
    await refused(signToken({ sub, scope: 'visitor', v: 0 }, SECRET, 60), 'another scope');
    await refused(signToken({ sub, scope: 'admin', v: 0 }, SECRET, -1), 'run out');
    await refused(signToken({ sub, scope: 'admin', v: 7 }, SECRET, 60), 'a session number the account never had');
    await refused(signToken({ sub: { $ne: null }, scope: 'admin', v: 0 }, SECRET, 60), 'an id that is not one');
    await refused(signToken({ sub: String(new mongoose.Types.ObjectId()), scope: 'admin', v: 0 }, SECRET, 60), 'no such account');
    await refused('not-a-token', 'junk');

    // A broken cookie is no cookie.
    await request(app).get(`${BASE}/auth/me`).set('Cookie', `${ADMIN_COOKIE}=%E0%A4%A`).expect(401);
    await request(app).get(`${BASE}/auth/me`).expect(401);
  });

  it('ends every earlier session when the password changes', async () => {
    const phone = (await login().expect(200)).body.token;
    const laptop = (await login().expect(200)).body.token;
    const change = (token, body) => request(app).post(`${BASE}/auth/password`).set(withToken(token)).send(body);
    const NEW = 'a-new-long-test-password';

    const wrong = await change(laptop, { currentPassword: 'not-it', newPassword: NEW }).expect(403);
    expect(wrong.body.error.code).toBe('wrong_password');
    await change(laptop, { currentPassword: OWNER.password, newPassword: 'short' }).expect(400);
    await change(laptop, { currentPassword: OWNER.password, newPassword: OWNER.password }).expect(400);
    await request(app).post(`${BASE}/auth/password`).send({ currentPassword: OWNER.password, newPassword: NEW }).expect(401);
    // None of that changed anything.
    await request(app).get(`${BASE}/auth/me`).set(withToken(phone)).expect(200);

    const changed = await change(laptop, { currentPassword: OWNER.password, newPassword: NEW }).expect(200);
    // The one who changed it stays in, on a new session...
    await request(app).get(`${BASE}/auth/me`).set(withToken(changed.body.token)).expect(200);
    // ...and every session from before is over, the one that made the change included.
    await request(app).get(`${BASE}/auth/me`).set(withToken(phone)).expect(401);
    await request(app).get(`${BASE}/auth/me`).set(withToken(laptop)).expect(401);

    await login().expect(401);
    await login({ email: OWNER.email, password: NEW }).expect(200);
    OWNER.password = NEW;

    const stored = await Admin.findOne({ email: OWNER.email }).select('+passwordHash').lean();
    expect(stored.passwordHash).not.toContain(NEW);
    expect(stored.sessionVersion).toBe(1);
  });

  it('signs out by taking the cookie back', async () => {
    const { cookie } = await browserSession();
    const out = await request(app).post(`${BASE}/auth/logout`).set('Cookie', cookie).expect(200);
    const [cleared] = out.headers['set-cookie'];
    expect(cleared).toMatch(new RegExp(`^${ADMIN_COOKIE}=;`));
    expect(cleared).toContain('Path=/api/v1/admin');
    expect(cleared).toContain('Expires=Thu, 01 Jan 1970');
    // Signing out twice, or without a session, is not an error.
    await request(app).post(`${BASE}/auth/logout`).expect(200);
  });

  it('drops a suspended or removed admin in the middle of a session', async () => {
    const { token } = (await login().expect(200)).body;
    await request(app).get(`${BASE}/overview`).set(withToken(token)).expect(200);

    await Admin.updateOne({ email: OWNER.email }, { $set: { isActive: false } });
    const suspended = await request(app).get(`${BASE}/overview`).set(withToken(token)).expect(403);
    expect(suspended.body.error.code).toBe('account_suspended');
    // Signing in says so only to someone who knows the password.
    await login().expect(403);
    await login({ email: OWNER.email, password: 'a-guess' }).expect(401);

    await Admin.updateOne({ email: OWNER.email }, { $set: { isActive: true } });
    await request(app).get(`${BASE}/overview`).set(withToken(token)).expect(200);

    await Admin.deleteOne({ email: OWNER.email });
    await request(app).get(`${BASE}/overview`).set(withToken(token)).expect(401);
  });
});
