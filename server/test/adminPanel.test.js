import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { adminBuildState, inlineScriptHashes } from '../src/middleware/adminPanel.js';

/**
 * The API process can also serve the built admin panel under /admin, next to
 * the public site (how it is deployed). Stand-in builds are enough here, and
 * no database is needed.
 */
const THEME_SCRIPT = "\n      document.documentElement.classList.add('dark');\n    ";
const sha = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

const adminPage = [
  '<!doctype html><title>IQ Test Admin</title>',
  `<script>${THEME_SCRIPT}</script>`,
  '<script type="module" crossorigin src="/admin/assets/index-abc123.js"></script>',
  '<div id="root" data-app="admin"></div>',
].join('\n');

const adminDir = mkdtempSync(path.join(tmpdir(), 'iq-admin-'));
mkdirSync(path.join(adminDir, 'assets'));
mkdirSync(path.join(adminDir, 'brand'));
writeFileSync(path.join(adminDir, 'index.html'), adminPage);
writeFileSync(path.join(adminDir, 'assets', 'index-abc123.js'), 'console.log("admin")');
writeFileSync(path.join(adminDir, 'brand', 'iq-logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');

const webDir = mkdtempSync(path.join(tmpdir(), 'iq-web-'));
mkdirSync(path.join(webDir, 'assets'));
writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>IQ Test</title><div id="root" data-app="site"></div>');
writeFileSync(path.join(webDir, 'assets', 'index-def456.js'), 'console.log("site")');

const app = createApp({ webDir, adminDir });

afterAll(() => {
  rmSync(adminDir, { recursive: true, force: true });
  rmSync(webDir, { recursive: true, force: true });
});

describe('admin panel pages', () => {
  it('serves the panel under /admin and on its own routes', async () => {
    for (const url of ['/admin/', '/admin/login', '/admin/quizzes/general', '/admin/quizzes/general/pattern/new']) {
      const res = await request(app).get(url).expect(200);
      expect(res.headers['content-type']).toMatch(/text\/html/);
      expect(res.text).toContain('data-app="admin"');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('moves the bare address inside /admin/', async () => {
    const res = await request(app).get('/admin').expect(302);
    expect(res.headers.location).toBe('/admin/');
  });

  it('serves the panel files, caching fingerprinted ones for good', async () => {
    const script = await request(app).get('/admin/assets/index-abc123.js').expect(200);
    expect(script.text).toContain('admin');
    expect(script.headers['cache-control']).toBe('public, max-age=31536000, immutable');

    const logo = await request(app).get('/admin/brand/iq-logo.svg').expect(200);
    expect(logo.headers['cache-control']).toBe('public, max-age=3600');
  });

  it('leaves the public site as it was', async () => {
    for (const url of ['/', '/quiz/general', '/administrator']) {
      const res = await request(app).get(url).expect(200);
      expect(res.text).toContain('data-app="site"');
    }
    const script = await request(app).get('/assets/index-def456.js').expect(200);
    expect(script.text).toContain('site');
    // Each side only has its own files.
    await request(app).get('/assets/index-abc123.js').expect(404);
    await request(app).get('/admin/assets/index-def456.js').expect(404);
  });

  it('lets the panel run its own code, the theme script by hash, and nothing injected', async () => {
    const page = await request(app).get('/admin/').expect(200);
    const policy = page.headers['content-security-policy'];
    const directive = (name) => policy.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `));

    expect(directive('script-src')).toBe(`script-src 'self' ${sha(THEME_SCRIPT)}`);
    expect(directive('script-src')).not.toContain('unsafe-inline');
    expect(directive('style-src')).toContain('https://fonts.googleapis.com');
    expect(directive('font-src')).toContain('https://fonts.gstatic.com');
    expect(directive('connect-src')).toBe("connect-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(page.headers['x-content-type-options']).toBe('nosniff');

    // The panel takes no payments: it keeps the strict opener policy.
    expect(page.headers['cross-origin-opener-policy']).toBe('same-origin');

    // The public site has its own policy: no fonts from Google, no inline scripts.
    const site = await request(app).get('/').expect(200);
    expect(site.headers['content-security-policy']).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(site.headers['content-security-policy']).not.toContain('fonts.googleapis.com');
  });

  it('keeps 404s as JSON for the API, missing files and non-page requests', async () => {
    const api = await request(app).get('/api/v1/nope').expect(404);
    expect(api.body.error.code).toBe('not_found');
    expect(api.headers['content-security-policy']).toContain("default-src 'none'");

    const missing = await request(app).get('/admin/assets/missing.js').expect(404);
    expect(missing.body.error.code).toBe('not_found');

    await request(app).post('/admin/login').expect(404);
    await request(app).get('/admin/login').set('Accept', 'application/json').expect(404);
  });

  it('still answers the admin API as an API', async () => {
    const withSecret = createApp({ webDir, adminDir, jwtSecret: 'a-test-secret-that-is-long-enough-000' });
    const me = await request(withSecret).get('/api/v1/admin/auth/me').expect(401);
    expect(me.headers['content-type']).toMatch(/json/);

    const off = await request(createApp({ adminDir, jwtSecret: null })).get('/api/v1/admin/auth/me').expect(503);
    expect(off.body.error.code).toBe('admin_disabled');
  });

  it('does not expose files outside the build', async () => {
    await request(app).get('/admin/..%2f..%2fpackage.json').expect(404);
    await request(app).get('/admin/assets/..%2f..%2fpackage.json').expect(404);
  });

  it('serves no panel when there is no build of it', async () => {
    const siteOnly = createApp({ webDir });
    const res = await request(siteOnly).get('/admin/').expect(200);
    expect(res.text).toContain('data-app="site"');

    const apiOnly = createApp();
    const none = await request(apiOnly).get('/admin/').expect(404);
    expect(none.body.error.code).toBe('not_found');
  });
});

describe('admin panel build', () => {
  it('hashes only the scripts written into the page', () => {
    expect(inlineScriptHashes(adminPage)).toEqual([sha(THEME_SCRIPT)]);
    expect(inlineScriptHashes('<script src="/a.js"></script><script>  </script>')).toEqual([]);
    expect(inlineScriptHashes('<script>a()</script><SCRIPT type="text/javascript">b()</SCRIPT>')).toEqual([sha('a()'), sha('b()')]);
  });

  it('hashes a script the way a browser reads it, whatever the line endings', () => {
    const unix = '<script>\n  a();\n  b();\n</script>';
    const windows = unix.replaceAll('\n', '\r\n');
    expect(inlineScriptHashes(windows)).toEqual(inlineScriptHashes(unix));
    expect(inlineScriptHashes(unix)).toEqual([sha('\n  a();\n  b();\n')]);
  });

  it('tells a build made for /admin from one made for another address, or none', () => {
    expect(adminBuildState(adminDir)).toBe('ready');
    expect(adminBuildState(webDir)).toBe('other_address');
    expect(adminBuildState(path.join(adminDir, 'nothing-here'))).toBe('none');
  });
});
