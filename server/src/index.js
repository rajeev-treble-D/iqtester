import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDb, disconnectDb } from './lib/db.js';
import { logger } from './lib/logger.js';
import { ADMIN_PATH, adminBuildState } from './middleware/adminPanel.js';

// The built web client (npm run build), if there is one. Serving it from here
// lets the whole app run as a single service; without it this is an API only.
const webDir = fileURLToPath(new URL('../../client/dist', import.meta.url));
const serveWeb = existsSync(path.join(webDir, 'index.html'));

// The built admin panel, if there is one: served under /admin the same way.
const adminDir = fileURLToPath(new URL('../../admin/dist', import.meta.url));
const adminBuild = adminBuildState(adminDir);
const serveAdmin = adminBuild === 'ready';

async function main() {
  await connectDb();
  const app = createApp({ webDir: serveWeb ? webDir : undefined, adminDir: serveAdmin ? adminDir : undefined });
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV, web: serveWeb, admin: serveAdmin }, 'api listening');
    if (adminBuild === 'other_address') {
      logger.warn(`admin/dist was built for another address, so ${ADMIN_PATH} is not served. Build it without VITE_BASE_URL.`);
    }
    if (serveAdmin && !env.JWT_SECRET) {
      logger.warn(`the admin panel is at ${ADMIN_PATH} but nobody can sign in until JWT_SECRET is set`);
    }
  });

  // Graceful shutdown: stop taking new connections, let in-flight requests
  // finish, then close the database. Lets deploys roll without dropped answers.
  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    logger.info({ signal }, 'shutting down');
    const force = setTimeout(() => process.exit(1), 10_000);
    force.unref();
    server.close(() => {
      void disconnectDb().finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  logger.fatal({ err }, 'failed to start');
  process.exit(1);
});
