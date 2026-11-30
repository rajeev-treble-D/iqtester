import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode, command, isPreview }) => {
  // Where the panel lives. While developing it has port 5174 to itself. A
  // build is made to be served by the API under /admin (see
  // server/src/middleware/adminPanel.js), which is how it is deployed. To
  // host a build somewhere else, at the root of a site of its own, build it
  // with VITE_BASE_URL=/ .
  const built = command === 'build' || isPreview;
  const base = process.env.VITE_BASE_URL || (built ? '/admin/' : '/');

  // The browser only ever talks to this server; /api is passed on to the API
  // named in .env. That keeps the admin session cookie same-origin, which is
  // what lets the browser send it (see src/lib/api.js). A deployed panel does
  // the same job with a rewrite rule on its host.
  const apiUrl = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL || 'http://localhost:4000';
  const proxy = { '/api': { target: apiUrl, changeOrigin: true } };

  // The admin panel has a port of its own, next to the public site on 5173.
  // strictPort: if 5174 is taken, say so instead of quietly moving elsewhere
  // (the API only answers the addresses listed in ADMIN_ORIGINS).
  const port = { port: 5174, strictPort: true, proxy };

  return {
    plugins: [react(), tailwindcss()],
    base,
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: port,
    preview: port,
    // One bundle of about 0.8 MB (the Metronic components): fine for a panel a
    // few people use, so no warning about its size.
    build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 1500 },
  };
});
