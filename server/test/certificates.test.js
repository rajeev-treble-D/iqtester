import { createHmac } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Nothing here reaches Razorpay or sends an email: the gateway calls and the
// mailer are replaced. The signature checks are the real ones.
vi.mock('../src/services/mailer.js', () => ({ sendMail: vi.fn() }));
vi.mock('../src/services/razorpay.js', async (importOriginal) => ({
  ...(await importOriginal()),
  createOrder: vi.fn(),
  fetchOrder: vi.fn(),
  fetchOrderPayments: vi.fn(),
  fetchPayment: vi.fn(),
  capturePayment: vi.fn(),
}));

const { createApp } = await import('../src/app.js');
const { connectDb, disconnectDb } = await import('../src/lib/db.js');
const { hashToken, newToken } = await import('../src/lib/random.js');
const { Attempt } = await import('../src/models/Attempt.js');
const { Certificate } = await import('../src/models/Certificate.js');
const { createAdmin } = await import('../src/services/adminAccounts.js');
const { renderCertificate } = await import('../src/services/certificatePdf.js');
const { sendMail } = await import('../src/services/mailer.js');
const gateway = await import('../src/services/razorpay.js');

/**
 * Paying for a certificate, against a real MongoDB (a throwaway database).
 * Set MONGODB_URI_TEST to point somewhere else; skipped if nothing answers.
 */
const uri = process.env.MONGODB_URI_TEST ?? 'mongodb://127.0.0.1:27017/iqtest_test';

let available = true;
try {
  await connectDb(uri);
} catch {
  available = false;
  console.warn(`MongoDB not reachable at ${uri} - skipping certificate tests.`);
}

// The same secrets vitest.config.js gives the server.
const KEY_SECRET = 'vitest-key-secret';
const WEBHOOK_SECRET = 'vitest-webhook-secret';
const PRICE = 9900;

const ADMIN = { name: 'Test Admin', email: 'admin@example.com', password: 'only-for-these-tests' };
const app = createApp({ jwtSecret: 'a-secret-used-only-by-the-certificate-tests-0123' });

const sign = (secret, data) => createHmac('sha256', secret).update(data).digest('hex');
const checkoutReply = (orderId, paymentId, signature = sign(KEY_SECRET, `${orderId}|${paymentId}`)) => ({
  razorpay_order_id: orderId,
  razorpay_payment_id: paymentId,
  razorpay_signature: signature,
});

/* A pretend Razorpay: orders and payments kept in memory. */
let orders;
let payments;
let nextId;
const payment = (orderId, changes = {}) => {
  const p = { id: `pay_Test${nextId++}xx`, order_id: orderId, amount: PRICE, currency: 'INR', status: 'captured', ...changes };
  payments.set(p.id, p);
  return p;
};

const RESULTS = {
  ability: {
    kind: 'ability',
    quizId: 'logic',
    title: 'Logic quiz',
    scoreLabel: 'Your estimated IQ',
    score: 118,
    percentile: 88,
    correct: 14,
    total: 20,
    areas: [],
    durationMs: 600_000,
  },
  style: { kind: 'style', quizId: 'decision', title: 'Decision style', headline: 'Careful', summary: '', dimensions: [], durationMs: 1 },
};

/** A finished attempt with the given result, and its token. */
async function finishedAttempt(result = RESULTS.ability) {
  const token = newToken();
  const now = new Date();
  const attempt = await Attempt.create({
    quizId: result.quizId,
    tokenHash: hashToken(token),
    status: 'completed',
    currentIndex: 1,
    items: [{ kind: 'info', variant: 'progress' }],
    startedAt: new Date(now.getTime() - 600_000),
    expiresAt: new Date(now.getTime() + 3_600_000),
    completedAt: now,
    result,
  });
  return { id: String(attempt._id), token };
}

describe.skipIf(!available)('certificates', () => {
  let session;
  const admin = (method, path) => request(app)[method](`/api/v1/admin${path}`).set('Authorization', `Bearer ${session}`);
  const visitor = (a, method, path = '') =>
    request(app)[method](`/api/v1/attempts/${a.id}/certificate${path}`).set('Authorization', `Bearer ${a.token}`);
  const order = (a, body = { name: 'Asha Verma', email: 'Asha@Example.com' }) => visitor(a, 'post').send(body);

  beforeAll(async () => {
    await mongoose.connection.dropDatabase();
    await Certificate.init();
    await createAdmin(ADMIN);
    const res = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: ADMIN.email, password: ADMIN.password })
      .expect(200);
    session = res.body.token;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDb();
  });

  beforeEach(async () => {
    await Certificate.deleteMany({});
    orders = new Map();
    payments = new Map();
    nextId = 1;
    vi.clearAllMocks();
    sendMail.mockResolvedValue({});
    gateway.createOrder.mockImplementation(async ({ amount, currency, receipt }) => {
      const o = { id: `order_Test${nextId++}xx`, amount, currency, receipt, status: 'created' };
      orders.set(o.id, o);
      return o;
    });
    gateway.fetchOrder.mockImplementation(async (id) => orders.get(id));
    gateway.fetchOrderPayments.mockImplementation(async (id) => [...payments.values()].filter((p) => p.order_id === id));
    gateway.fetchPayment.mockImplementation(async (id) => payments.get(id));
    gateway.capturePayment.mockImplementation(async (id) => {
      const p = payments.get(id);
      p.status = 'captured';
      return p;
    });
  });

  describe('offer', () => {
    it('offers a certificate for a quiz with a score, at the configured price', async () => {
      const a = await finishedAttempt();
      const res = await visitor(a, 'get').expect(200);
      expect(res.body).toEqual({ available: true, amount: PRICE, currency: 'INR', testMode: true, certificate: null });
    });

    it('offers none for a quiz without a score', async () => {
      const a = await finishedAttempt(RESULTS.style);
      expect((await visitor(a, 'get').expect(200)).body).toEqual({ available: false });
      expect((await order(a).expect(409)).body.error.code).toBe('certificate_not_available');
      expect(gateway.createOrder).not.toHaveBeenCalled();
    });

    it('needs the attempt token', async () => {
      const a = await finishedAttempt();
      await request(app).get(`/api/v1/attempts/${a.id}/certificate`).expect(401);
      await visitor({ ...a, token: newToken() }, 'get').expect(404);
    });
  });

  describe('ordering', () => {
    it('stores the name and email and opens a Razorpay order for the price', async () => {
      const a = await finishedAttempt();
      const res = await order(a).expect(200);

      expect(res.body.checkout).toMatchObject({
        keyId: 'rzp_test_vitest000',
        amount: PRICE,
        currency: 'INR',
        name: 'Asha Verma',
        email: 'asha@example.com',
      });
      expect(res.body.certificate).toMatchObject({ status: 'pending', number: null, emailStatus: 'none' });
      expect(gateway.createOrder).toHaveBeenCalledWith(
        expect.objectContaining({ amount: PRICE, currency: 'INR', receipt: expect.stringMatching(/^IQT-[A-Z2-9]{4}-[A-Z2-9]{4}$/) }),
      );

      const stored = await Certificate.findOne({ attemptId: a.id }).lean();
      expect(stored).toMatchObject({ score: 118, percentile: 88, quizTitle: 'Logic quiz', mode: 'test', status: 'pending' });
    });

    it('keeps the same order when asked again before paying, with the new details', async () => {
      const a = await finishedAttempt();
      const first = (await order(a).expect(200)).body;
      const second = (await order(a, { name: '  José   Ruiz ', email: 'jose@example.com' }).expect(200)).body;

      expect(second.checkout.orderId).toBe(first.checkout.orderId);
      expect(second.checkout.name).toBe('José Ruiz');
      expect(gateway.createOrder).toHaveBeenCalledTimes(1);
      expect(await Certificate.countDocuments({ attemptId: a.id })).toBe(1);
    });

    it.each([
      [{ name: 'आशा वर्मा', email: 'asha@example.com' }, 'name'],
      [{ name: 'A', email: 'asha@example.com' }, 'name'],
      [{ name: 'Asha', email: 'not-an-email' }, 'email'],
    ])('refuses %j', async (body, field) => {
      const a = await finishedAttempt();
      const res = await order(a, body).expect(400);
      expect(Object.keys(res.body.error.details.fieldErrors)).toEqual([field]);
      expect(gateway.createOrder).not.toHaveBeenCalled();
    });

    it('never takes the price from the page', async () => {
      const a = await finishedAttempt();
      await order(a, { name: 'Asha', email: 'a@example.com', amount: 100 }).expect(400);
    });

    it('reports a Razorpay outage as 502 and stores nothing', async () => {
      gateway.createOrder.mockRejectedValueOnce(
        new (await import('../src/lib/errors.js')).HttpError(502, 'payment_gateway', 'down'),
      );
      const a = await finishedAttempt();
      expect((await order(a).expect(502)).body.error.code).toBe('payment_gateway');
      expect(await Certificate.countDocuments()).toBe(0);
    });
  });

  describe('paying', () => {
    async function ordered() {
      const a = await finishedAttempt();
      const { checkout } = (await order(a).expect(200)).body;
      return { a, orderId: checkout.orderId };
    }
    const verify = (a, body) => visitor(a, 'post', '/verify').send(body);

    it('marks it paid and emails the PDF once the payment checks out', async () => {
      const { a, orderId } = await ordered();
      const p = payment(orderId);

      const res = await verify(a, checkoutReply(orderId, p.id)).expect(200);
      expect(res.body.certificate).toMatchObject({ status: 'paid', emailStatus: 'sent', email: 'asha@example.com' });
      expect(res.body.certificate.number).toMatch(/^IQT-/);

      expect(sendMail).toHaveBeenCalledTimes(1);
      const mail = sendMail.mock.calls[0][0];
      expect(mail.to).toBe('asha@example.com');
      expect(mail.text).toContain('Estimated IQ: 118 (88th percentile)');
      expect(mail.attachments[0].filename).toBe(`certificate-${res.body.certificate.number}.pdf`);
      expect(mail.attachments[0].content.subarray(0, 5).toString()).toBe('%PDF-');

      const stored = await Certificate.findOne({ attemptId: a.id }).lean();
      expect(stored).toMatchObject({ status: 'paid', paymentId: p.id, emailCount: 1 });
    });

    it('sends it only once however often the page reports the payment', async () => {
      const { a, orderId } = await ordered();
      const p = payment(orderId);
      await Promise.all([1, 2, 3].map(() => verify(a, checkoutReply(orderId, p.id)).expect(200)));
      await verify(a, checkoutReply(orderId, p.id)).expect(200);
      expect(sendMail).toHaveBeenCalledTimes(1);
    });

    it('refuses a made-up signature', async () => {
      const { a, orderId } = await ordered();
      const p = payment(orderId);
      const res = await verify(a, checkoutReply(orderId, p.id, sign('wrong-secret', `${orderId}|${p.id}`))).expect(400);
      expect(res.body.error.code).toBe('payment_unverified');
      expect(gateway.fetchPayment).not.toHaveBeenCalled();
      expect(sendMail).not.toHaveBeenCalled();
    });

    it('refuses a payment for another order', async () => {
      const { a } = await ordered();
      const other = await ordered();
      const p = payment(other.orderId);
      await verify(a, checkoutReply(other.orderId, p.id)).expect(400);
      expect((await Certificate.findOne({ attemptId: a.id }).lean()).status).toBe('pending');
    });

    it('refuses a payment of the wrong amount', async () => {
      const { a, orderId } = await ordered();
      const p = payment(orderId, { amount: 100 });
      expect((await verify(a, checkoutReply(orderId, p.id)).expect(400)).body.error.code).toBe('payment_mismatch');
      expect(sendMail).not.toHaveBeenCalled();
    });

    it('refuses a payment that has not gone through', async () => {
      const { a, orderId } = await ordered();
      const p = payment(orderId, { status: 'failed' });
      expect((await verify(a, checkoutReply(orderId, p.id)).expect(409)).body.error.code).toBe('payment_incomplete');
    });

    it('captures a payment that is only authorized', async () => {
      const { a, orderId } = await ordered();
      const p = payment(orderId, { status: 'authorized' });
      await verify(a, checkoutReply(orderId, p.id)).expect(200);
      expect(gateway.capturePayment).toHaveBeenCalledWith(p.id, PRICE, 'INR');
      expect(sendMail).toHaveBeenCalledTimes(1);
    });

    it('does not open another order once paid', async () => {
      const { a, orderId } = await ordered();
      const p = payment(orderId);
      await verify(a, checkoutReply(orderId, p.id)).expect(200);

      const again = (await order(a).expect(200)).body;
      expect(again.checkout).toBeUndefined();
      expect(again.certificate.status).toBe('paid');
      expect(gateway.createOrder).toHaveBeenCalledTimes(1);
    });

    it('notices a payment the page never reported, next time the page looks', async () => {
      const { a, orderId } = await ordered();
      orders.get(orderId).status = 'paid';
      payment(orderId, { status: 'failed' });
      payment(orderId);

      const res = await visitor(a, 'get').expect(200);
      expect(res.body.certificate).toMatchObject({ status: 'paid', emailStatus: 'sent' });
      expect(sendMail).toHaveBeenCalledTimes(1);
    });

    it('still shows the page when Razorpay cannot be asked', async () => {
      const { a } = await ordered();
      gateway.fetchOrder.mockRejectedValueOnce(new Error('network'));
      expect((await visitor(a, 'get').expect(200)).body.certificate.status).toBe('pending');
    });

    it('keeps the payment when the email fails, so it can be sent again', async () => {
      const { a, orderId } = await ordered();
      sendMail.mockRejectedValueOnce(new Error('SMTP said no'));
      const p = payment(orderId);
      const res = await verify(a, checkoutReply(orderId, p.id)).expect(200);
      expect(res.body.certificate).toMatchObject({ status: 'paid', emailStatus: 'failed' });
      expect((await Certificate.findOne({ attemptId: a.id }).lean()).emailError).toBe('SMTP said no');
    });
  });

  describe('webhook', () => {
    const hook = (event, signature = sign(WEBHOOK_SECRET, JSON.stringify(event))) =>
      request(app)
        .post('/api/v1/payments/razorpay/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Razorpay-Signature', signature)
        .send(JSON.stringify(event));
    const captured = (p) => ({ event: 'payment.captured', payload: { payment: { entity: p } } });

    it('settles a paid order the page never reported, once', async () => {
      const a = await finishedAttempt();
      const { orderId } = (await order(a).expect(200)).body.checkout;
      const p = payment(orderId);

      await hook(captured(p)).expect(200);
      await hook(captured(p)).expect(200);
      await hook({ event: 'order.paid', payload: { payment: { entity: p } } }).expect(200);

      expect((await Certificate.findOne({ attemptId: a.id }).lean()).status).toBe('paid');
      expect(sendMail).toHaveBeenCalledTimes(1);
    });

    it('refuses a body that was not signed with the webhook secret', async () => {
      const event = captured(payment('order_Unknown1'));
      expect((await hook(event, sign('wrong', JSON.stringify(event))).expect(400)).body.error.code).toBe('bad_signature');
      await hook(event, '').expect(400);
    });

    it('ignores orders that are not certificates and events it does not handle', async () => {
      await hook(captured(payment('order_Elsewhere1'))).expect(200);
      await hook({ event: 'refund.created', payload: {} }).expect(200);
      expect(sendMail).not.toHaveBeenCalled();
    });
  });

  describe('admin panel', () => {
    async function paidCertificate(email = 'asha@example.com') {
      const a = await finishedAttempt();
      const { orderId } = (await order(a, { name: 'Asha Verma', email }).expect(200)).body.checkout;
      const p = payment(orderId);
      const res = await visitor(a, 'post', '/verify').send(checkoutReply(orderId, p.id)).expect(200);
      return Certificate.findOne({ number: res.body.certificate.number }).lean();
    }

    it('lists certificates with totals', async () => {
      await paidCertificate();
      await paidCertificate('second@example.com');
      await order(await finishedAttempt()).expect(200);

      const paid = (await admin('get', '/certificates').expect(200)).body;
      expect(paid.certificates).toHaveLength(2);
      expect(paid.certificates[0]).toMatchObject({ status: 'paid', mode: 'test', amount: PRICE, emailStatus: 'sent' });
      expect(paid.summary).toEqual({ paid: 2, pending: 1, emailFailed: 0, collected: { test: 2 * PRICE, live: 0 } });

      expect((await admin('get', '/certificates?status=pending').expect(200)).body.certificates).toHaveLength(1);
      expect((await admin('get', '/certificates?status=all').expect(200)).body.total).toBe(3);
      await admin('get', '/certificates?status=refunded').expect(404);
    });

    it('sends a paid certificate again and downloads its PDF', async () => {
      const cert = await paidCertificate();
      const res = await admin('post', `/certificates/${cert._id}/resend`).expect(200);
      expect(res.body).toMatchObject({ emailStatus: 'sent', emailCount: 2 });
      expect(sendMail).toHaveBeenCalledTimes(2);

      const pdf = await admin('get', `/certificates/${cert._id}/pdf`).buffer(true).expect(200);
      expect(pdf.headers['content-type']).toBe('application/pdf');
      expect(pdf.headers['content-disposition']).toContain(cert.number);
    });

    it('has nothing to send for an unpaid certificate', async () => {
      await order(await finishedAttempt()).expect(200);
      const pending = await Certificate.findOne({ status: 'pending' }).lean();
      expect((await admin('post', `/certificates/${pending._id}/resend`).expect(409)).body.error.code).toBe('not_paid');
    });

    it('is for signed-in admins only', async () => {
      await request(app).get('/api/v1/admin/certificates').expect(401);
    });
  });

  it('draws a certificate for a long name', async () => {
    const pdf = await renderCertificate({
      number: 'IQT-ABCD-EFGH',
      name: 'Maximiliana Alexandra-Catherine Oyelaran-Featherstonehaugh',
      quizTitle: 'General quiz',
      scoreLabel: 'Your estimated IQ',
      score: 131,
      percentile: 98,
      completedAt: new Date(),
      paidAt: new Date(),
    });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
