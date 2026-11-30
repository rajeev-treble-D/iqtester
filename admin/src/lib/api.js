import { fetchBaseQuery } from '@reduxjs/toolkit/query/react';

// One base query for every feature slice, so the API address, the session
// rules and what happens when a session ends are decided in one place.

// The panel calls the API on its own origin and something in front forwards
// /api to the real one: the Vite dev server locally (see vite.config.js, which
// is where VITE_API_URL is read), a rewrite rule on the static host in
// production. Calling the API's own host directly would make the session
// cookie a cross-site one, which browsers do not send with sameSite 'lax'.
export const API_URL = '';

// Everything the panel calls lives under the admin router. Nothing here should
// ever reach the endpoints the public quiz site uses.
export const ADMIN_BASE = `${API_URL}/api/v1/admin`;

const rawBaseQuery = fetchBaseQuery({
  baseUrl: ADMIN_BASE,
  // The session is an httpOnly cookie the panel cannot read, so the browser has
  // to send it rather than us attaching it by hand.
  credentials: 'include',
  prepareHeaders: (headers) => {
    // Proof to the server that this request came from our own JavaScript: a
    // cross-site form post cannot set a custom header, and a cross-origin fetch
    // that tries triggers a preflight only our origin is allowed to pass. Sent
    // on reads too — the server only enforces it on methods that change state,
    // and one unconditional header beats threading the method through here.
    // See server/src/middleware/adminAuth.js.
    headers.set('X-Admin-Request', '1');
    return headers;
  },
});

// Session expiry is handled once, here. Without it an expired cookie left the
// user staring at a page whose every panel had quietly failed.
let onUnauthorized = null;
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export const adminBaseQuery = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);

  if (result.error?.status === 401) {
    // Not on the sign-in request itself, or a wrong password would look like a
    // dropped session and bounce the user away from the error they need to read.
    const url = typeof args === 'string' ? args : args.url;
    if (!String(url).includes('/auth/login')) onUnauthorized?.();
  }

  return result;
};

// Errors answer { error: { code, message, details } }, which RTK Query nests
// under `.data` — awkward to read at every call site. A request that never got
// an answer (the API is not running) has no body at all.
export const errorMessage = (error, fallback = 'Something went wrong') =>
  error?.data?.error?.message ||
  (error?.status === 'FETCH_ERROR' || error?.status === 'PARSING_ERROR' || error?.status >= 500
    ? 'The server did not answer. Check that it is running.'
    : fallback);

export const errorCode = (error) => error?.data?.error?.code;

// What the server found wrong with a form, as `{ path, message }` pairs (the
// forms put each one next to its field).
export const errorIssues = (error) => error?.data?.error?.details?.issues ?? [];
