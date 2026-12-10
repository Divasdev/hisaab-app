import { request, fail, me, publicUser, nextId, setToken, clearToken, randomToken, linkRealUser } from './client';
import { http } from './http';
import { REAL_API } from '../lib/features';
import { UPI_ID_PATTERN } from '../lib/upi';

// With VITE_API=real (frontend/.env.local) each function below sends a real request to FastAPI and returns
// exactly what the mock returns, so the screens do not change. Without it, the mock in this file answers.

/** Save the JWT and remember the account, after sign up, log in or a password reset. */
function loggedIn(data) {
  setToken(data.access_token);
  linkRealUser(data.user);
  return data;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** POST /api/auth/signup  { name, email, password } -> 201 { access_token, token_type, user } */
export function signup({ name, email, password }) {
  if (REAL_API) return http('POST', '/api/auth/signup', { name: name.trim(), email: email.trim(), password }).then(loggedIn);
  return request((s) => {
    name = name.trim();
    email = email.trim().toLowerCase();
    if (!name || name.length > 40) fail(422, 'Enter your name (up to 40 characters).');
    if (!EMAIL.test(email)) fail(422, 'Enter a valid email address.');
    if (password.length < 8) fail(422, 'Password must be at least 8 characters.');
    if (s.users.some((u) => u.email === email)) fail(409, 'An account with this email already exists. Try logging in.');
    // The real backend stores a bcrypt hash, never the password.
    const user = { id: nextId(s, 'user'), name, email, password, upi_id: null, created_at: new Date().toISOString() };
    s.users.push(user);
    const access_token = `mock.${user.id}`;
    setToken(access_token);
    return { access_token, token_type: 'bearer', user: publicUser(user) };
  }, { write: true });
}

/** POST /api/auth/login  { email, password } -> { access_token, token_type, user } */
export function login({ email, password }) {
  if (REAL_API) return http('POST', '/api/auth/login', { email: email.trim(), password }).then(loggedIn);
  return request((s) => {
    const user = s.users.find((u) => u.email === email.trim().toLowerCase());
    if (!user || user.password !== password) fail(401, 'Wrong email or password.');
    const access_token = `mock.${user.id}`;
    setToken(access_token);
    return { access_token, token_type: 'bearer', user: publicUser(user) };
  });
}

const RESET_MINUTES = 30;

/**
 * POST /api/auth/forgot  { email } -> 202, no body.
 * The same answer whether or not the email has an account, so nobody can use it to find out who has one.
 * The real server emails the link from a background job and never puts it in the response.
 * This browser mock cannot send email, so it returns { demo_link } for the screen to show instead.
 */
export function forgotPassword({ email }) {
  if (REAL_API) return http('POST', '/api/auth/forgot', { email: email.trim() }).then(() => ({ demo_link: null }));
  return request((s) => {
    email = email.trim().toLowerCase();
    if (!EMAIL.test(email)) fail(422, 'Enter a valid email address.');
    s.password_resets ||= [];
    const user = s.users.find((u) => u.email === email);
    if (!user) return { demo_link: null };
    // The real server keeps only a SHA-256 hash of the token, so a copy of the database cannot reset passwords.
    const token = randomToken();
    s.password_resets.push({ token, user_id: user.id, expires_at: new Date(Date.now() + RESET_MINUTES * 60_000).toISOString(), used_at: null });
    return { demo_link: `/reset/${token}` };
  }, { write: true });
}

/**
 * POST /api/auth/reset  { token, password } -> 200 { access_token, token_type, user }  (logged in straight away)
 * A link works once, for 30 minutes. Using it closes every other open link for the same account.
 */
export function resetPassword({ token, password }) {
  if (REAL_API) return http('POST', '/api/auth/reset', { token, password }).then(loggedIn);
  return request((s) => {
    const reset = (s.password_resets || []).find((r) => r.token === token);
    if (!reset) fail(404, 'This reset link does not work. Ask for a new one.');
    if (reset.used_at || new Date(reset.expires_at) <= new Date()) fail(410, 'This reset link has expired. Ask for a new one.');
    if (password.length < 8) fail(422, 'Password must be at least 8 characters.');
    const user = s.users.find((u) => u.id === reset.user_id);
    user.password = password;
    const now = new Date().toISOString();
    s.password_resets.filter((r) => r.user_id === user.id && !r.used_at).forEach((r) => (r.used_at = now));
    // The real server also adds 1 to users.token_version, so every token made before the reset stops working.
    const access_token = `mock.${user.id}`;
    setToken(access_token);
    return { access_token, token_type: 'bearer', user: publicUser(user) };
  }, { write: true });
}

/** GET /api/users/me -> user */
export function getMe() {
  if (REAL_API)
    return http('GET', '/api/users/me').then((user) => {
      linkRealUser(user);
      return user;
    });
  return request((s) => publicUser(me(s)));
}

/** PATCH /api/users/me  { name?, upi_id? } -> user */
export function updateMe(changes) {
  if (REAL_API)
    return http('PATCH', '/api/users/me', changes).then((user) => {
      linkRealUser(user);
      return user;
    });
  return request((s) => {
    const user = me(s);
    if ('name' in changes) {
      const name = changes.name.trim();
      if (!name || name.length > 40) fail(422, 'Enter your name (up to 40 characters).');
      user.name = name;
    }
    if ('upi_id' in changes) {
      const upi = (changes.upi_id || '').trim();
      if (upi && !UPI_ID_PATTERN.test(upi)) fail(422, 'That UPI ID looks wrong. It should look like name@bank.');
      user.upi_id = upi || null;
    }
    return publicUser(user);
  }, { write: true });
}

export function logout() {
  clearToken();
}
