import express, { Router } from 'express';

import { badRequest } from '../lib/errors.js';
import { handleWebhook } from '../services/certificates.js';

/**
 * Calls from Razorpay itself, not from a browser. Mounted before the API's
 * JSON parser (app.js): the webhook's signature is over the body exactly as
 * sent, so it is read here as raw bytes.
 */
export const paymentsRouter = Router();

paymentsRouter.post('/razorpay/webhook', express.raw({ type: 'application/json', limit: '100kb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body)) throw badRequest('Expected a JSON body.');
  const outcome = await handleWebhook(req.body, req.get('x-razorpay-signature'));
  req.log?.info({ webhook: 'razorpay', ...outcome }, 'razorpay webhook');
  res.json({ ok: true });
});
