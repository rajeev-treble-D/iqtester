import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Local development convenience; in production the platform injects env vars.
try {
  process.loadEnvFile();
} catch {
  // no .env file - fine
}

const int = (min, max, fallback) => z.coerce.number().int().min(min).max(max).default(fallback);
/** A setting that may be left out or left empty (`NAME=` in .env); both mean "not set". */
const optional = (schema) => z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

// Where emails go while no SMTP server is set: files in server/outbox.
const defaultOutbox = fileURLToPath(new URL('../../outbox', import.meta.url));

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: int(1, 65535, 4000),
    MONGODB_URI: z.string().min(1).optional(),
    MONGODB_MAX_POOL: int(1, 500, 20),
    // Optional: DNS servers for Node to use, comma-separated IP addresses (see lib/db.js).
    DNS_SERVERS: z.string().default(''),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),
    TRUST_PROXY: int(0, 10, 0),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    ATTEMPT_MAX_MINUTES: int(5, 600, 90),
    ATTEMPT_PURGE_DAYS: int(1, 365, 7),
    // The pace screen shows a real percentage only once this many people have reached it.
    PACE_MIN_SAMPLE: int(1, 1_000_000, 30),
    RATE_LIMIT_WINDOW_MS: int(1000, 3_600_000, 60_000),
    RATE_LIMIT_MAX: int(1, 100_000, 240),
    ATTEMPT_CREATE_LIMIT_PER_HOUR: int(1, 100_000, 20),
    // Admin panel sessions are signed with this. Any long random text; left
    // empty, the admin API (/api/v1/admin) answers 503 and nobody can sign in.
    JWT_SECRET: z.preprocess((value) => (value === '' ? undefined : value), z.string().min(32).max(500).optional()),
    // Web addresses of the admin panel, comma-separated. Only these are
    // answered with the headers a browser needs to send the session cookie.
    ADMIN_ORIGINS: z.string().default('http://localhost:5174'),

    // Paid certificates (services/certificates.js). Razorpay's API keys: rzp_test_
    // ones for the sandbox, rzp_live_ ones to take real money. While they are
    // empty the result page does not offer a certificate.
    RAZORPAY_KEY_ID: optional(z.string().regex(/^rzp_(test|live)_[A-Za-z0-9]{6,40}$/, 'starts with rzp_test_ or rzp_live_')),
    RAZORPAY_KEY_SECRET: optional(z.string().min(8).max(200)),
    // Set when a webhook is added in the Razorpay dashboard; until then the
    // webhook address answers 503 and payments are confirmed by the browser only.
    RAZORPAY_WEBHOOK_SECRET: optional(z.string().min(8).max(200)),
    CERTIFICATE_PRICE_INR: int(1, 100_000, 99),
    // Printed on the certificate and used as the sender's name.
    CERTIFICATE_ISSUER: z.string().trim().min(1).max(60).default('IQ Test'),

    // Email. An SMTP address such as smtps://user:password@smtp.example.com:465.
    // While it is empty nothing is sent: each email is written to MAIL_OUTBOX_DIR.
    SMTP_URL: optional(z.string().regex(/^smtps?:\/\//, 'starts with smtp:// or smtps://')),
    MAIL_FROM: z.string().trim().min(3).max(200).default('IQ Test <no-reply@localhost>'),
    MAIL_OUTBOX_DIR: optional(z.string()),
  })
  .transform((v) => ({
    ...v,
    MONGODB_URI: v.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/iqtest',
    mongoUriWasSet: v.MONGODB_URI !== undefined,
    dnsServers: v.DNS_SERVERS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    corsOrigins: v.CORS_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    adminOrigins: v.ADMIN_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    isProd: v.NODE_ENV === 'production',
    isTest: v.NODE_ENV === 'test',
    mailOutboxDir: v.MAIL_OUTBOX_DIR ?? defaultOutbox,
  }));

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:\n' + z.prettifyError(parsed.error));
  process.exit(1);
}
const notAnAddress = parsed.data.dnsServers.find((server) => isIP(server) === 0);
if (notAnAddress !== undefined) {
  console.error(`DNS_SERVERS must be IP addresses separated by commas; "${notAnAddress}" is not one.`);
  process.exit(1);
}
if (Boolean(parsed.data.RAZORPAY_KEY_ID) !== Boolean(parsed.data.RAZORPAY_KEY_SECRET)) {
  console.error('Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET together (both from the same Razorpay API key), or neither.');
  process.exit(1);
}
if (parsed.data.isProd && !parsed.data.mongoUriWasSet) {
  console.error('MONGODB_URI must be set in production.');
  process.exit(1);
}

export const env = parsed.data;
