import { createHmac } from 'node:crypto';
import Razorpay from 'razorpay';

import { env } from '../config/env.js';
import { HttpError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { safeEqual } from '../lib/random.js';

/**
 * The few Razorpay calls the certificates need, and the two signature checks.
 * Kept in one place so the rest of the code (and the tests, which replace
 * this module) never deal with the SDK directly.
 */

export const razorpayConfigured = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

/** 'test' for sandbox keys, 'live' for real ones. */
export const razorpayMode = () => (env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test');

let client = null;
const gateway = () => {
  client ??= new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  return client;
};

/**
 * Run one SDK call. Its failures come back as plain objects (`{ statusCode,
 * error }`) or, when Razorpay could not be reached, as a TypeError from inside
 * the SDK; either way the visitor gets a 502 and the log gets the detail.
 */
async function call(what, run) {
  try {
    return await run(gateway());
  } catch (err) {
    if (err instanceof Error) logger.error({ err }, `razorpay ${what} failed`);
    else logger.error({ status: err?.statusCode, razorpay: err?.error }, `razorpay ${what} failed`);
    throw new HttpError(502, 'payment_gateway', 'The payment service did not answer. Please try again in a moment.');
  }
}

export const createOrder = ({ amount, currency, receipt, notes }) =>
  call('order', (r) => r.orders.create({ amount, currency, receipt, notes }));

export const fetchOrder = (orderId) => call('order fetch', (r) => r.orders.fetch(orderId));

/** The payments made against one order (failed tries included). */
export const fetchOrderPayments = async (orderId) =>
  (await call('order payments', (r) => r.orders.fetchPayments(orderId))).items ?? [];

export const fetchPayment = (paymentId) => call('payment fetch', (r) => r.payments.fetch(paymentId));

/** Only needed when the account is set to capture payments by hand; normally Razorpay captures them itself. */
export const capturePayment = (paymentId, amount, currency) =>
  call('capture', (r) => r.payments.capture(paymentId, amount, currency));

const hmac = (secret, data) => createHmac('sha256', secret).update(data).digest('hex');

/**
 * Checkout hands the page `razorpay_signature` after a successful payment:
 * HMAC-SHA256 of "<order id>|<payment id>" with the key secret. Only Razorpay
 * and this server know the secret, so a page can't make one up.
 */
export const paymentSignatureValid = (orderId, paymentId, signature) =>
  typeof signature === 'string' && safeEqual(hmac(env.RAZORPAY_KEY_SECRET, `${orderId}|${paymentId}`), signature);

/** A webhook carries X-Razorpay-Signature: HMAC-SHA256 of the raw body with the webhook secret. */
export const webhookSignatureValid = (rawBody, signature) =>
  Boolean(env.RAZORPAY_WEBHOOK_SECRET) &&
  typeof signature === 'string' &&
  safeEqual(hmac(env.RAZORPAY_WEBHOOK_SECRET, rawBody), signature);
