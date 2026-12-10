// Shared pieces for the mock API. Errors look like FastAPI errors: { status, detail }.
import { db } from '../mock/db';
import { notifyChange } from './events';
import { REAL_API } from '../lib/features';

export class ApiError extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}
export const fail = (status, detail) => {
  throw new ApiError(status, detail);
};

const TOKEN_KEY = 'hisaab.token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('hisaab.realUser');
  window.dispatchEvent(new Event('hisaab:logged-out'));
}

/** Fake network delay so loading states are visible (the Doherty threshold is ~400 ms). */
export const wait = () => new Promise((r) => setTimeout(r, 140 + Math.random() * 240));

/** Runs a mock handler like a request: delay, then a deep copy of the result (like JSON over the wire). */
export async function request(handler, { write = false } = {}) {
  await wait();
  const result = handler(db.state);
  if (write) {
    db.save();
    notifyChange();
  }
  return result === undefined ? null : structuredClone(result);
}

// With VITE_API=real the token is a real JWT, so the mock cannot read a user id from it. Instead, the account
// FastAPI returned is remembered here, and the mock uses its own user with the same email (made if missing).
// This goes away once groups and expenses are real.
const REAL_USER_KEY = 'hisaab.realUser';
export function linkRealUser(user) {
  localStorage.setItem(REAL_USER_KEY, JSON.stringify({ name: user.name, email: user.email, upi_id: user.upi_id ?? null }));
  const mockUser = db.state.users.find((u) => u.email === user.email);
  if (mockUser) {
    mockUser.name = user.name;
    mockUser.upi_id = user.upi_id ?? null;
    db.save();
  }
}
function mockUserForRealAccount(state) {
  let real;
  try {
    real = JSON.parse(localStorage.getItem(REAL_USER_KEY));
  } catch {
    return undefined;
  }
  if (!real?.email || !getToken()) return undefined;
  let user = state.users.find((u) => u.email === real.email);
  if (!user) {
    user = { id: nextId(state, 'user'), name: real.name, email: real.email, password: null, upi_id: real.upi_id, created_at: new Date().toISOString() };
    state.users.push(user);
    db.save();
  }
  return user;
}

/** The logged-in user's id from the token, or a 401 (the real backend decodes a JWT here). */
export function me(state) {
  if (REAL_API) {
    const user = mockUserForRealAccount(state);
    if (!user) {
      clearToken();
      fail(401, 'Please log in again.');
    }
    return user;
  }
  const token = getToken();
  const id = Number(token?.startsWith('mock.') && token.slice(5));
  const user = state.users.find((u) => u.id === id);
  if (!user) {
    clearToken();
    fail(401, 'Please log in again.');
  }
  return user;
}

/** A random, unguessable token for links (invites, password resets). */
export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 22);
}

export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, upi_id: u.upi_id });
export const nextId = (state, key) => ++state.seq[key];

export function logActivity(state, group_id, actor_id, type, data = {}) {
  state.activity.push({ id: nextId(state, 'activity'), group_id, actor_id, type, data, created_at: new Date().toISOString() });
}

/** The logged-in user's member row in a group (active, not removed), or undefined. */
export const findMember = (state, groupId, userId) =>
  state.members.find((m) => m.group_id === groupId && m.user_id === userId && !m.removed_at);

/** Permission check used by every group endpoint: you must be a member. Returns your member row too. */
export function requireMember(state, groupId, userId) {
  const group = state.groups.find((g) => g.id === Number(groupId));
  if (!group) fail(404, 'This group does not exist.');
  const membership = findMember(state, group.id, userId);
  if (!membership) fail(403, 'You are not a member of this group.');
  return { group, membership };
}

export function requireAdmin(state, groupId, userId) {
  const r = requireMember(state, groupId, userId);
  if (r.membership.role !== 'admin') fail(403, 'Only group admins can do this.');
  return r;
}
