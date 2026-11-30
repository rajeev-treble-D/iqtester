import { Router } from 'express';
import {
  answerRequestSchema,
  certificateRequestSchema,
  paymentConfirmSchema,
  startRequestSchema,
} from '../schemas/index.js';
import { parse } from '../lib/errors.js';
import { attemptOf, requireAttempt } from '../middleware/attemptAuth.js';
import { certificateOrderLimiter, createAttemptLimiter } from '../middleware/security.js';
import { buildState, getResult, startAttempt, submitAnswer } from '../services/attempts.js';
import { certificateStatus, confirmPayment, openOrder } from '../services/certificates.js';

export const attemptsRouter = Router();

/** Start a quiz. Returns the first step and the attempt's secret token. */
attemptsRouter.post('/', createAttemptLimiter, async (req, res) => {
  const { attempt, token } = await startAttempt(parse(startRequestSchema, req.body));
  const body = { ...(await buildState(attempt)), token };
  res.status(201).json(body);
});

/** Where am I? Used to resume after a refresh or dropped connection. */
attemptsRouter.get('/:id', requireAttempt, async (_req, res) => {
  const body = await buildState(attemptOf(res));
  res.json(body);
});

/** Answer the current step (or continue past a screen with nothing to answer); responds with the next one. */
attemptsRouter.post('/:id/answers', requireAttempt, async (req, res) => {
  const { index, choice } = parse(answerRequestSchema, req.body);
  const updated = await submitAnswer(attemptOf(res), index, choice);
  const body = await buildState(updated);
  res.json(body);
});

attemptsRouter.get('/:id/result', requireAttempt, async (_req, res) => {
  const body = await getResult(attemptOf(res));
  res.json(body);
});

/* The paid certificate for a finished quiz with a score (services/certificates.js). */

/** Is one offered, for how much, and has one been asked for or paid already? */
attemptsRouter.get('/:id/certificate', requireAttempt, async (_req, res) => {
  res.json(await certificateStatus(attemptOf(res)));
});

/** Name and email in; a Razorpay order to pay out (or the certificate, if it is already paid). */
attemptsRouter.post('/:id/certificate', certificateOrderLimiter, requireAttempt, async (req, res) => {
  res.json(await openOrder(attemptOf(res), parse(certificateRequestSchema, req.body)));
});

/** After Checkout: check the payment, mark the certificate paid, email it. */
attemptsRouter.post('/:id/certificate/verify', certificateOrderLimiter, requireAttempt, async (req, res) => {
  res.json(await confirmPayment(attemptOf(res), parse(paymentConfirmSchema, req.body)));
});
