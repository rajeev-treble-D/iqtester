import cors from 'cors';

import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

import { env } from '../config/env.js';

/** Standard hardening headers. The API only ever returns JSON. */
export const securityHeaders = helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  crossOriginResourcePolicy: { policy: 'same-site' },
});

/**
 * Policy for the web pages, when this process also serves the client: the page
 * may load its own scripts, styles and images and call its own API - and, for
 * paying for a certificate, run Razorpay Checkout: its script, the payment
 * form it shows in a frame, and the calls and images those make.
 *
 * Checkout's script lays out its window with styles it writes into the page,
 * which change with each of its releases, so inline styles are allowed rather
 * than pinned by hash. Inline scripts stay closed. Checkout also pulls in
 * scripts of its own from other Razorpay hosts (cdn.razorpay.com: fraud
 * checks), so Razorpay's hosts are named as a whole.
 */
const RAZORPAY = 'https://*.razorpay.com';
export const webContentPolicy = helmet.contentSecurityPolicy({
  useDefaults: false,
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", RAZORPAY],
    styleSrc: ["'self'", "'unsafe-inline'"],
    frameSrc: [RAZORPAY],
    connectSrc: ["'self'", RAZORPAY],
    imgSrc: ["'self'", 'data:', RAZORPAY],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
  },
});

/**
 * Some payment methods (netbanking, some wallets) open the bank's page in a
 * new window that reports back to Checkout. Helmet's default opener policy
 * ('same-origin') would cut that window off, so the web pages allow popups.
 */
export const webOpenerPolicy = helmet.crossOriginOpenerPolicy({ policy: 'same-origin-allow-popups' });

/**
 * Policy for the admin panel's pages, when this process serves them as well
 * (middleware/adminPanel.js). The same idea as the site's, plus what the
 * Metronic theme needs: its font from Google Fonts, and the styles its
 * components add while running. The one script written into the page itself
 * (it picks light or dark before anything is drawn) is allowed by its hash,
 * so scripts as a whole stay closed to anything injected.
 */
export const adminContentPolicy = (inlineScriptHashes = []) =>
  helmet.contentSecurityPolicy({
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", ...inlineScriptHashes],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
  });

/** Only our own web origins may call the API from a browser. */
export const corsPolicy = cors({
  origin: env.corsOrigins,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
});

/**
 * The admin panel signs in with a cookie, and a browser only sends a cookie
 * across origins to a server that names that origin and allows credentials.
 * So only the panel's own addresses (ADMIN_ORIGINS) are named here; the
 * public site's origins get nothing from the admin API. X-Admin-Request is
 * the panel's proof that a request is its own (middleware/adminAuth.js).
 */
export const adminCorsPolicy = cors({
  origin: env.adminOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Request'],
  maxAge: 600,
});

/** Questions and results are per-person - never let a proxy or browser cache them. */
export const noStore = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};

const tooMany = {
  error: { code: 'rate_limited', message: 'Too many requests. Please slow down and try again shortly.' },
};

const limiter = (windowMs, limit) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.isTest,
    handler: (_req, res) => {
      res.status(429).json(tooMany);
    },
    // NOTE: counters are per process. When running more than one API instance,
    // plug in a shared store (rate-limit-redis) here.
  });

/** Blanket limit for the whole API. */
export const apiLimiter = limiter(env.RATE_LIMIT_WINDOW_MS, env.RATE_LIMIT_MAX);

/** Starting tests is the expensive, abusable operation - limit it much harder. */
export const createAttemptLimiter = limiter(60 * 60 * 1000, env.ATTEMPT_CREATE_LIMIT_PER_HOUR);

/** Each certificate request can call Razorpay and send an email: plenty for a person, little for a script. */
export const certificateOrderLimiter = limiter(60 * 60 * 1000, 30);
