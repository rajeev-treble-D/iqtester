import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { adminContentPolicy } from './security.js';
import { webClient } from './webClient.js';

/**
 * Serves the built admin panel (admin/dist) from the API process, under
 * /admin. The panel then shares an address with its API, which is what its
 * sign-in needs: the session cookie is a same-site one, and a browser does
 * not send that from a page on another host.
 *
 * Locally the panel still runs on a port of its own (npm run dev in admin).
 */
export const ADMIN_PATH = '/admin';

function readPage(dir) {
  try {
    return readFileSync(path.join(dir, 'index.html'), 'utf8');
  } catch {
    return null;
  }
}

/**
 * Is there a build of the panel in `dir`, and was it made for this address?
 * A build made for another address (VITE_BASE_URL) asks for its files at the
 * wrong place, so it is not served: 'none' | 'other_address' | 'ready'.
 */
export function adminBuildState(dir) {
  const page = readPage(dir);
  if (page === null) return 'none';
  return page.includes(`"${ADMIN_PATH}/assets/`) ? 'ready' : 'other_address';
}

/**
 * The sha256 of every script written into the page itself, in the form a
 * Content-Security-Policy takes. Read from the build, so a change to that
 * script needs nothing updated by hand. Line endings are counted the way a
 * browser reads them (always "\n"), or a build made on Windows would not match.
 */
export function inlineScriptHashes(page) {
  const hashes = [];
  for (const [, attributes, body] of page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/i.test(attributes) || body.trim() === '') continue;
    const asRead = body.replace(/\r\n?/g, '\n');
    hashes.push(`'sha256-${createHash('sha256').update(asRead, 'utf8').digest('base64')}'`);
  }
  return hashes;
}

export function adminPanel(dir) {
  // The panel takes no payments, so it keeps the strict opener policy.
  return webClient(dir, { policy: adminContentPolicy(inlineScriptHashes(readPage(dir) ?? '')), openerPolicy: null });
}
