// The one place that talks to FastAPI. Every real request goes through http().
//
//   1. Sends and receives JSON.
//   2. Adds "Authorization: Bearer <token>" when a token is saved (FastAPI's get_current_user reads it).
//   3. Turns any non-2xx answer into an ApiError(status, detail), the same error the mock throws,
//      so the screens show err.detail without knowing which backend answered.
//
// Paths start with /api. In development the Vite proxy (vite.config.js) forwards them to http://127.0.0.1:8000,
// so the browser only ever talks to its own origin and CORS never comes up.
import { ApiError, getToken, clearToken } from './client';

/** FastAPI's detail is a sentence for our own errors, or a list for its validation errors (422). */
function readDetail(body, status) {
  const d = body?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d.length) return d[0].msg?.replace(/^Value error, /, '') || 'Check what you typed.';
  if (status >= 500) return 'Something went wrong on the server. Please try again.';
  return 'Please try again.';
}

export async function http(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    // fetch only throws when there is no answer at all: server stopped, no internet.
    throw new ApiError(0, 'Could not reach the server. Check that it is running, then try again.');
  }

  // 204 No Content has no body to read.
  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    // A saved token that the server rejects is useless: forget it, which sends the app back to log in.
    if (res.status === 401 && token) clearToken();
    throw new ApiError(res.status, readDetail(data, res.status));
  }
  return data;
}
