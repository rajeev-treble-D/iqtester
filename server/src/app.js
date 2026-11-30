import express from 'express';
import mongoose from 'mongoose';
import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { ADMIN_PATH, adminPanel } from './middleware/adminPanel.js';
import { adminCorsPolicy, apiLimiter, corsPolicy, noStore, securityHeaders } from './middleware/security.js';
import { webClient } from './middleware/webClient.js';
import { adminRouter } from './routes/admin.js';
import { attemptsRouter } from './routes/attempts.js';
import { paymentsRouter } from './routes/payments.js';
import { quizzesRouter } from './routes/quizzes.js';

export function createApp({ webDir, adminDir, jwtSecret = env.JWT_SECRET } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : randomUUID()),
      autoLogging: { ignore: (req) => req.url === '/healthz' || req.url === '/readyz' },
    }),
  );
  app.use(securityHeaders);

  // Probes for the load balancer / orchestrator - no auth, no rate limit.
  app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.get('/readyz', (_req, res) => {
    const ready = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not_ready' });
  });

  // The admin panel's API comes first because it takes larger bodies than the
  // public one: a question with figures can run to tens of kilobytes.
  app.use(
    '/api/v1/admin',
    adminCorsPolicy,
    noStore,
    apiLimiter,
    express.json({ limit: '256kb' }),
    adminRouter(jwtSecret),
  );

  // Razorpay's webhook reads its own body (raw, to check the signature), so it
  // comes before the JSON parser. No CORS: no browser calls it.
  app.use('/api/v1/payments', noStore, paymentsRouter);

  app.use('/api', corsPolicy, noStore, apiLimiter, express.json({ limit: '10kb' }));
  app.use('/api/v1/quizzes', quizzesRouter);
  app.use('/api/v1/attempts', attemptsRouter);

  // An unknown API path is a JSON 404, never a web page.
  if (webDir || adminDir) app.use('/api', notFoundHandler);

  if (adminDir) {
    // The panel's pages live inside /admin/, so the bare address moves there.
    app.get(ADMIN_PATH, (req, res, next) => {
      if (req.path.endsWith('/')) next();
      else res.redirect(`${ADMIN_PATH}/`);
    });
    // Before the site: its catch-all would answer /admin with the site's page.
    app.use(ADMIN_PATH, adminPanel(adminDir));
  }

  if (webDir) app.use(webClient(webDir));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
