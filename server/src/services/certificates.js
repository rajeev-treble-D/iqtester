import { randomInt } from 'node:crypto';

import { env } from '../config/env.js';
import { HttpError, badRequest, conflict, notFound } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { Certificate } from '../models/Certificate.js';
import { getResult } from './attempts.js';
import { ordinal, quizName, renderCertificate, scoreTitle } from './certificatePdf.js';
import { sendMail } from './mailer.js';
import * as razorpay from './razorpay.js';

/**
 * Paid certificates for quizzes with a score.
 *
 *   1. The result page asks for one with a name and an email: a Certificate
 *      is stored as `pending` together with a Razorpay order (openOrder).
 *   2. The page opens Razorpay Checkout for that order. When the payment goes
 *      through, Checkout hands the page a signature, which comes back here
 *      (confirmPayment). It is checked, the payment is looked up at Razorpay,
 *      and only then is the certificate `paid`.
 *   3. Becoming `paid` happens once (a conditional update), and whoever makes
 *      that change emails the PDF (deliver).
 *
 * Two other ways reach step 3 for someone who paid but whose page never
 * reported back (closed tab, lost connection): Razorpay's webhook
 * (handleWebhook), and the next time the result page or the order is asked
 * for, the order is looked up at Razorpay (settleIfPaid).
 *
 * The price is set here (CERTIFICATE_PRICE_INR), never taken from the page.
 */

/** Quiz kinds whose result has a score to print. */
const SCORED = new Set(['general', 'ability']);

const PAGE_SIZE = 50;

const price = () => ({ amount: env.CERTIFICATE_PRICE_INR * 100, currency: 'INR' });

// No 0/O, 1/I: the number gets read out and typed in.
const NUMBER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const block = () => Array.from({ length: 4 }, () => NUMBER_ALPHABET[randomInt(NUMBER_ALPHABET.length)]).join('');
const newNumber = () => `IQT-${block()}-${block()}`;

const switchedOff = () => new HttpError(503, 'certificates_off', 'Certificates are not available right now.');

/** The attempt's result if it is finished and has a score; null for quizzes without one. */
async function scoredResult(attempt) {
  const result = await getResult(attempt);
  return SCORED.has(result.kind) && typeof result.score === 'number' ? result : null;
}

/** What the person who took the quiz sees of their certificate. */
const visitorView = (cert) => ({
  status: cert.status,
  name: cert.name,
  email: cert.email,
  number: cert.status === 'paid' ? cert.number : null,
  emailStatus: cert.emailStatus,
});

/* ------------------------------------------------------------ email */

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function certificateEmail(cert) {
  const issuer = env.CERTIFICATE_ISSUER;
  const score = `${scoreTitle(cert.scoreLabel)}: ${cert.score} (${ordinal(cert.percentile)} percentile)`;
  const text = [
    `Hi ${cert.name},`,
    '',
    `Thank you for your payment. Your certificate for the ${quizName(cert.quizTitle)} is attached to this email as a PDF.`,
    '',
    score,
    `Certificate no.: ${cert.number}`,
    '',
    issuer,
  ].join('\n');
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f6f4ef;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1b1d22">
<div style="max-width:520px;margin:0 auto;padding:28px;background:#ffffff;border:1px solid #dedad0;border-radius:14px">
<p style="margin:0 0 16px;font-size:16px">Hi ${escapeHtml(cert.name)},</p>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">Thank you for your payment. Your certificate for the <strong>${escapeHtml(quizName(cert.quizTitle))}</strong> is attached to this email as a PDF.</p>
<p style="margin:0 0 4px;font-size:15px;color:#0f766e;font-weight:600">${escapeHtml(score)}</p>
<p style="margin:0 0 20px;font-size:14px;color:#626873">Certificate no. ${escapeHtml(cert.number)}</p>
<p style="margin:0;font-size:14px;color:#626873">${escapeHtml(issuer)}</p>
</div></body></html>`;
  return { subject: `Your ${issuer} certificate`, text, html };
}

/**
 * Email the PDF to the address on the certificate and record how it went. A
 * failure is recorded, not thrown: the payment stands either way, and the
 * admin panel can send it again.
 */
export async function deliver(cert) {
  try {
    const pdf = await renderCertificate(cert);
    await sendMail({
      to: cert.email,
      ...certificateEmail(cert),
      attachments: [{ filename: `certificate-${cert.number}.pdf`, content: pdf, contentType: 'application/pdf' }],
    });
    logger.info({ certificate: cert.number }, 'certificate emailed');
    return await Certificate.findByIdAndUpdate(
      cert._id,
      { $set: { emailStatus: 'sent', emailedAt: new Date(), emailError: null }, $inc: { emailCount: 1 } },
      { returnDocument: 'after' },
    ).lean();
  } catch (err) {
    logger.error({ err, certificate: cert.number }, 'certificate email failed');
    return await Certificate.findByIdAndUpdate(
      cert._id,
      { $set: { emailStatus: 'failed', emailError: String(err?.message ?? err).slice(0, 300) } },
      { returnDocument: 'after' },
    ).lean();
  }
}

/* ------------------------------------------------------------ payment */

/**
 * Mark a certificate paid with `payment` (a Razorpay payment entity) and email
 * it. The payment must be for this certificate's order and amount, and
 * captured; one that is only authorized is captured here first.
 */
async function settle(cert, payment) {
  if (payment.order_id !== cert.orderId || payment.amount !== cert.amount || payment.currency !== cert.currency) {
    logger.error({ certificate: cert.number, payment: payment.id }, 'payment does not match the certificate order');
    throw new HttpError(400, 'payment_mismatch', 'This payment does not match the certificate. Contact us with your payment ID.');
  }

  let captured = payment;
  if (captured.status === 'authorized') {
    try {
      captured = await razorpay.capturePayment(payment.id, cert.amount, cert.currency);
    } catch {
      // Razorpay may have captured it on its own in the meantime.
      captured = await razorpay.fetchPayment(payment.id);
    }
  }
  if (captured.status !== 'captured') {
    throw conflict('payment_incomplete', 'The payment has not gone through, so no certificate was issued. You can try again.');
  }

  const paid = await Certificate.findOneAndUpdate(
    { _id: cert._id, status: 'pending' },
    { $set: { status: 'paid', paymentId: captured.id, paidAt: new Date() } },
    { returnDocument: 'after' },
  ).lean();
  // Already settled by another route (the page, the webhook, a status check), which sent the email.
  if (!paid) return Certificate.findById(cert._id).lean();

  logger.info({ certificate: paid.number, payment: paid.paymentId, amount: paid.amount, mode: paid.mode }, 'certificate paid');
  return deliver(paid);
}

/**
 * A pending certificate whose order was paid without us hearing of it: settle
 * it now. Returns the updated certificate, or null when it is still unpaid.
 */
async function settleIfPaid(cert) {
  // An order made with the other kind of key (test vs live) can't be looked up with this one.
  if (cert.mode !== razorpay.razorpayMode()) return null;
  const order = await razorpay.fetchOrder(cert.orderId);
  if (order.status === 'created') return null;
  const payments = await razorpay.fetchOrderPayments(cert.orderId);
  const payment = payments.find((p) => p.status === 'captured') ?? payments.find((p) => p.status === 'authorized');
  return payment ? settle(cert, payment) : null;
}

/** settleIfPaid for a page that is only looking: a Razorpay hiccup must not break it. */
async function refresh(cert) {
  try {
    return (await settleIfPaid(cert)) ?? cert;
  } catch (err) {
    logger.warn({ err, certificate: cert.number }, 'could not check the certificate order at Razorpay');
    return cert;
  }
}

/* ------------------------------------------------------------ for the result page */

/** GET /attempts/:id/certificate: whether a certificate is offered, its price, and any already asked for. */
export async function certificateStatus(attempt) {
  if (!razorpay.razorpayConfigured()) return { available: false };
  const result = await scoredResult(attempt);
  if (!result) return { available: false };

  let cert = await Certificate.findOne({ attemptId: attempt._id }).lean();
  if (cert?.status === 'pending') cert = await refresh(cert);
  return {
    available: true,
    ...price(),
    testMode: razorpay.razorpayMode() === 'test',
    certificate: cert ? visitorView(cert) : null,
  };
}

/**
 * POST /attempts/:id/certificate: store the name and email and get a Razorpay
 * order to pay. Asking again before paying updates the name and email and
 * keeps the same order, so one certificate can't be paid for twice.
 */
export async function openOrder(attempt, { name, email }) {
  if (!razorpay.razorpayConfigured()) throw switchedOff();
  const result = await scoredResult(attempt);
  if (!result) throw conflict('certificate_not_available', 'This quiz does not come with a certificate.');

  let cert = await Certificate.findOne({ attemptId: attempt._id }).lean();
  if (cert?.status === 'pending') cert = (await settleIfPaid(cert)) ?? cert;
  if (cert?.status === 'paid') return { certificate: visitorView(cert) };

  const { amount, currency } = price();
  const mode = razorpay.razorpayMode();
  const number = cert?.number ?? newNumber();
  const sameOrder = cert && cert.amount === amount && cert.currency === currency && cert.mode === mode;
  const orderId = sameOrder
    ? cert.orderId
    : (
        await razorpay.createOrder({
          amount,
          currency,
          receipt: number,
          notes: { certificate: number, attempt: String(attempt._id), quiz: result.quizId },
        })
      ).id;

  const fields = { name, email, amount, currency, orderId, mode };
  if (cert) {
    cert = await Certificate.findOneAndUpdate({ _id: cert._id, status: 'pending' }, { $set: fields }, { returnDocument: 'after' }).lean();
    // Paid between the two reads.
    if (!cert) return { certificate: visitorView(await Certificate.findOne({ attemptId: attempt._id }).lean()) };
  } else {
    try {
      cert = (
        await Certificate.create({
          attemptId: attempt._id,
          number,
          quizId: result.quizId,
          quizTitle: result.title,
          scoreLabel: result.scoreLabel,
          score: result.score,
          percentile: result.percentile,
          completedAt: new Date(result.completedAt),
          ...fields,
        })
      ).toObject();
    } catch (err) {
      // Two clicks at once: the other request created it.
      if (err?.code === 11000) throw conflict('certificate_busy', 'Please try again.');
      throw err;
    }
  }

  return {
    certificate: visitorView(cert),
    checkout: {
      keyId: env.RAZORPAY_KEY_ID,
      orderId,
      amount,
      currency,
      name,
      email,
      description: `Certificate: ${result.title}`,
    },
  };
}

/**
 * POST /attempts/:id/certificate/verify, with what Checkout handed the page
 * after a successful payment.
 */
export async function confirmPayment(attempt, payment) {
  if (!razorpay.razorpayConfigured()) throw switchedOff();
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = payment;

  const cert = await Certificate.findOne({ attemptId: attempt._id }).lean();
  if (!cert || cert.orderId !== orderId) throw badRequest('This payment is not for this certificate.');
  if (!razorpay.paymentSignatureValid(orderId, paymentId, signature)) {
    throw new HttpError(
      400,
      'payment_unverified',
      'The payment could not be verified. If money was taken, contact us with your payment ID.',
    );
  }
  if (cert.status === 'paid') return { certificate: visitorView(cert) };

  return { certificate: visitorView(await settle(cert, await razorpay.fetchPayment(paymentId))) };
}

/* ------------------------------------------------------------ webhook */

/**
 * POST /api/v1/payments/razorpay/webhook. `rawBody` is the request body as
 * received: the signature is over those exact bytes.
 */
export async function handleWebhook(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) throw new HttpError(503, 'webhook_off', 'The webhook is not set up.');
  if (!razorpay.webhookSignatureValid(rawBody, signature)) {
    throw new HttpError(400, 'bad_signature', 'The signature does not match.');
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw badRequest('The body is not JSON.');
  }
  if (event?.event !== 'payment.captured' && event?.event !== 'order.paid') return { handled: false };

  const payment = event.payload?.payment?.entity;
  if (typeof payment?.order_id !== 'string') return { handled: false };
  const cert = await Certificate.findOne({ orderId: payment.order_id }).lean();
  // Not one of ours: something else sold on the same Razorpay account.
  if (!cert) return { handled: false };

  if (cert.status === 'pending') await settle(cert, payment);
  return { handled: true };
}

/* ------------------------------------------------------------ admin panel */

const adminView = (cert) => ({
  id: String(cert._id),
  number: cert.number,
  name: cert.name,
  email: cert.email,
  quizId: cert.quizId,
  quizTitle: cert.quizTitle,
  scoreLabel: cert.scoreLabel,
  score: cert.score,
  percentile: cert.percentile,
  amount: cert.amount,
  currency: cert.currency,
  mode: cert.mode,
  status: cert.status,
  orderId: cert.orderId,
  paymentId: cert.paymentId,
  createdAt: cert.createdAt,
  paidAt: cert.paidAt,
  emailStatus: cert.emailStatus,
  emailedAt: cert.emailedAt,
  emailCount: cert.emailCount,
  emailError: cert.emailError,
});

async function totals() {
  const rows = await Certificate.aggregate([
    {
      $group: {
        _id: { status: '$status', mode: '$mode' },
        count: { $sum: 1 },
        amount: { $sum: '$amount' },
        emailFailed: { $sum: { $cond: [{ $eq: ['$emailStatus', 'failed'] }, 1, 0] } },
      },
    },
  ]);
  const out = { paid: 0, pending: 0, emailFailed: 0, collected: { test: 0, live: 0 } };
  for (const row of rows) {
    out[row._id.status] += row.count;
    if (row._id.status === 'paid') {
      out.collected[row._id.mode] += row.amount;
      out.emailFailed += row.emailFailed;
    }
  }
  return out;
}

/** status: 'paid' | 'pending' | 'all'. page: 1-based. */
export async function listCertificates({ status, page }) {
  const filter = status === 'all' ? {} : { status };
  const [rows, total, summary] = await Promise.all([
    Certificate.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Certificate.countDocuments(filter),
    totals(),
  ]);
  return {
    certificates: rows.map(adminView),
    total,
    page,
    pageSize: PAGE_SIZE,
    summary,
    delivery: env.SMTP_URL ? 'smtp' : 'outbox',
  };
}

async function paidCertificate(id) {
  const cert = await Certificate.findById(id).lean();
  if (!cert) throw notFound('Certificate');
  if (cert.status !== 'paid') throw conflict('not_paid', 'This certificate has not been paid for.');
  return cert;
}

/** Email a paid certificate again, to the address on it. */
export async function resendCertificate(id) {
  return adminView(await deliver(await paidCertificate(id)));
}

/** The PDF of a paid certificate, for the admin panel to download. */
export async function certificatePdf(id) {
  const cert = await paidCertificate(id);
  return { number: cert.number, pdf: await renderCertificate(cert) };
}
