import { Router } from 'express';

import { env } from '../config/env.js';
import { badRequest, listIssues, notFound, notFoundHandler } from '../lib/errors.js';
import { ADMIN_COOKIE, adminGuards, requireAdminCsrfHeader } from '../middleware/adminAuth.js';
import {
  adminLoginLimiter,
  adminPasswordLimiter,
  adminReadLimiter,
  adminWriteLimiter,
} from '../middleware/adminRateLimit.js';
import {
  CATEGORIES,
  loginRequestSchema,
  passwordChangeSchema,
  questionInputSchema,
  statementInputSchema,
  statusInputSchema,
} from '../schemas/index.js';
import { adminView, changePassword, signIn } from '../services/adminAccounts.js';
import { certificatePdf, listCertificates, resendCertificate } from '../services/certificates.js';
import {
  createQuestion,
  createStatement,
  getQuestion,
  getStatement,
  listQuestions,
  listStatements,
  overview,
  setQuestionStatus,
  setStatementStatus,
  updateQuestion,
  updateStatement,
} from '../services/admin.js';

const OBJECT_ID = /^[a-f0-9]{24}$/;
const KEY = /^[a-z0-9][a-z0-9-]{2,63}$/;

/** A request body that fits the schema, or a 400 that says what is wrong where (the forms show it). */
function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) throw badRequest('Some of this is not filled in correctly.', { issues: listIssues(result.error) });
  return result.data;
}

/** The id or key in the URL, or a 404 when it can't be one. */
function param(req, name, pattern, what) {
  const value = req.params[name];
  if (typeof value !== 'string' || !pattern.test(value)) throw notFound(what);
  return value;
}
const questionId = (req) => param(req, 'id', OBJECT_ID, 'Question');
const statementKey = (req) => param(req, 'key', KEY, 'Statement');
const certificateId = (req) => param(req, 'id', OBJECT_ID, 'Certificate');

const CERTIFICATE_LISTS = ['paid', 'pending', 'all'];

/**
 * The session cookie. httpOnly, so no script in the panel can read it; only
 * sent to the admin API; `secure` wherever the site is served over HTTPS.
 */
const cookieOptions = (seconds) => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'lax',
  path: '/api/v1/admin',
  ...(seconds ? { maxAge: seconds * 1000 } : {}),
});

/**
 * Hand a new session to whoever asked. A browser gets the cookie and nothing
 * else: returning the token to a page (anything that sends an Origin) would
 * let a script on it read what the httpOnly cookie is there to hide. Other
 * callers (curl, the tests) get the token as well, to send as a Bearer.
 */
function openSession(req, res, { user, token, seconds }) {
  res.cookie(ADMIN_COOKIE, token, cookieOptions(seconds));
  res.json(req.get('Origin') ? { user } : { user, token });
}

/**
 * The admin panel's API. `secret` is JWT_SECRET; without one every route
 * answers 503. Everything except signing in and out needs a session.
 */
export function adminRouter(secret) {
  const router = Router();
  const guards = adminGuards(secret);

  router.use(guards.enabled);

  router.post('/auth/login', adminLoginLimiter, async (req, res) => {
    const credentials = parse(loginRequestSchema, req.body);
    try {
      openSession(req, res, await signIn(credentials, secret));
    } catch (err) {
      req.log?.warn({ email: credentials.email }, 'admin sign-in refused');
      throw err;
    }
  });

  router.post('/auth/logout', (_req, res) => {
    // Cleared with the path and flags it was set with, or the browser keeps it.
    res.clearCookie(ADMIN_COOKIE, cookieOptions());
    res.json({ signedOut: true });
  });

  // From here on: a signed-in admin, a request the panel itself made, and a
  // limit on how fast one admin can read and change things.
  router.use(guards.protect, requireAdminCsrfHeader, (req, res, next) =>
    (req.method === 'GET' || req.method === 'HEAD' ? adminReadLimiter : adminWriteLimiter)(req, res, next),
  );

  router.get('/auth/me', (req, res) => {
    res.json({ user: adminView(req.admin) });
  });

  router.post('/auth/password', adminPasswordLimiter, async (req, res) => {
    const session = await changePassword(req.admin._id, parse(passwordChangeSchema, req.body), secret);
    req.log?.info({ admin: 'password.change', email: session.user.email }, 'admin change');
    openSession(req, res, session);
  });

  /** A line in the log for every change: who did what to which question or statement. */
  const record = (req, action, key) => req.log?.info({ admin: action, key, by: req.admin.email }, 'admin change');

  router.get('/overview', async (_req, res) => {
    res.json(await overview());
  });

  /* questions (right/wrong, in MongoDB) */

  router.get('/questions', async (req, res) => {
    const category = req.query.category;
    if (!CATEGORIES.includes(category)) throw notFound('Category');
    res.json({ questions: await listQuestions(category) });
  });

  router.post('/questions', async (req, res) => {
    const question = await createQuestion(parse(questionInputSchema, req.body));
    record(req, 'question.create', question.key);
    res.status(201).json(question);
  });

  router.get('/questions/:id', async (req, res) => {
    res.json(await getQuestion(questionId(req)));
  });

  router.put('/questions/:id', async (req, res) => {
    const question = await updateQuestion(questionId(req), parse(questionInputSchema, req.body));
    record(req, 'question.update', question.key);
    res.json(question);
  });

  router.put('/questions/:id/status', async (req, res) => {
    const { status } = parse(statusInputSchema, req.body);
    const question = await setQuestionStatus(questionId(req), status);
    record(req, `question.${status}`, question.key);
    res.json(question);
  });

  router.delete('/questions/:id', async (req, res) => {
    const question = await setQuestionStatus(questionId(req), 'retired');
    record(req, 'question.retired', question.key);
    res.json(question);
  });

  /* statements (agree/disagree and "what would you do") */

  router.get('/statements', async (req, res) => {
    const set = req.query.set;
    if (typeof set !== 'string') throw notFound('Statement set');
    res.json({ statements: await listStatements(set) });
  });

  router.post('/statements', async (req, res) => {
    const statement = await createStatement(parse(statementInputSchema, req.body));
    record(req, 'statement.create', statement.key);
    res.status(201).json(statement);
  });

  router.get('/statements/:key', async (req, res) => {
    res.json(await getStatement(statementKey(req)));
  });

  router.put('/statements/:key', async (req, res) => {
    const statement = await updateStatement(statementKey(req), parse(statementInputSchema, req.body));
    record(req, 'statement.update', statement.key);
    res.json(statement);
  });

  router.put('/statements/:key/status', async (req, res) => {
    const { status } = parse(statusInputSchema, req.body);
    const statement = await setStatementStatus(statementKey(req), status);
    record(req, `statement.${status}`, statement.key);
    res.json(statement);
  });

  router.delete('/statements/:key', async (req, res) => {
    const statement = await setStatementStatus(statementKey(req), 'retired');
    record(req, 'statement.retired', statement.key);
    res.json(statement);
  });

  /* certificates (paid for on the result page, services/certificates.js) */

  router.get('/certificates', async (req, res) => {
    const status = req.query.status ?? 'paid';
    if (!CERTIFICATE_LISTS.includes(status)) throw notFound('Certificate list');
    const page = Number(req.query.page ?? 1);
    if (!Number.isInteger(page) || page < 1 || page > 100_000) throw notFound('Page');
    res.json(await listCertificates({ status, page }));
  });

  router.post('/certificates/:id/resend', async (req, res) => {
    const certificate = await resendCertificate(certificateId(req));
    record(req, 'certificate.resend', certificate.number);
    res.json(certificate);
  });

  router.get('/certificates/:id/pdf', async (req, res) => {
    const { number, pdf } = await certificatePdf(certificateId(req));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="certificate-${number}.pdf"`);
    res.send(pdf);
  });

  router.use(notFoundHandler);
  return router;
}
