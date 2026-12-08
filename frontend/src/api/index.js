// Everything the screens are allowed to call.
//
//   Screens READ with GraphQL:   gql(QUERY, variables)   → POST /api/graphql   (see queries.js)
//   Buttons WRITE with REST:     api.createExpense(...)  → POST /api/groups/{id}/expenses
//   Auth stays REST:             api.login, api.signup, api.getMe
//
// Today both run against the mock database in the browser. In step 5 the function bodies become
// fetch() calls to FastAPI with the same inputs and outputs.
import * as auth from './auth';
import * as groups from './groups';
import * as invites from './invites';
import * as expenses from './expenses';
import * as settlements from './settlements';
import * as spending from './spending';
import { db } from '../mock/db';
import { notifyChange } from './events';
import { logRest } from './devlog';

export { ApiError } from './client';
export { onChange } from './events';
export { gql } from './graphql';

/** The REST endpoints, in one list. {placeholders} are filled from the call's arguments, in order. */
export const REST_ROUTES = {
  signup: 'POST /api/auth/signup',
  login: 'POST /api/auth/login',
  forgotPassword: 'POST /api/auth/forgot',
  resetPassword: 'POST /api/auth/reset',
  getMe: 'GET /api/users/me',
  updateMe: 'PATCH /api/users/me',
  createGroup: 'POST /api/groups',
  updateGroup: 'PATCH /api/groups/{id}',
  addMember: 'POST /api/groups/{id}/members',
  updateMember: 'PATCH /api/groups/{id}/members/{member_id}',
  removeMember: 'DELETE /api/groups/{id}/members/{member_id}',
  leaveGroup: 'DELETE /api/groups/{id}/members/me',
  getInvite: 'POST /api/groups/{id}/invites',
  resetInvite: 'POST /api/groups/{id}/invites/reset',
  previewInvite: 'GET /api/invites/{token}/preview',
  joinInvite: 'POST /api/invites/{token}/join',
  acceptInvite: 'POST /api/members/{member_id}/accept',
  declineInvite: 'POST /api/members/{member_id}/decline',
  createExpense: 'POST /api/groups/{id}/expenses',
  updateExpense: 'PUT /api/expenses/{id}',
  deleteExpense: 'DELETE /api/expenses/{id}',
  restoreExpense: 'POST /api/expenses/{id}/restore',
  createSettlement: 'POST /api/groups/{id}/settlements',
  deleteSettlement: 'DELETE /api/settlements/{id}',
  importSms: 'POST /api/imports/sms',
  undoImport: 'DELETE /api/imports/{id}',
  deleteImported: 'DELETE /api/transactions/imported',
  createTransaction: 'POST /api/transactions',
  updateTransaction: 'PUT /api/transactions/{id}',
  setCounted: 'PATCH /api/transactions/{id}',
  setCategory: 'PATCH /api/transactions/{id}/category',
  deleteTransaction: 'DELETE /api/transactions/{id}',
  restoreTransaction: 'POST /api/transactions/{id}/restore',
  resolveReview: 'POST /api/transactions/{id}/resolve',
  reopenReview: 'POST /api/transactions/{id}/reopen',
  joinTransactions: 'POST /api/transactions/{id}/join',
  unlinkTransaction: 'DELETE /api/transactions/{id}/link',
  createCategory: 'POST /api/spend-categories',
  deleteCategory: 'DELETE /api/spend-categories/{id}',
  deleteRule: 'DELETE /api/merchant-rules/{id}',
  startGmail: 'POST /api/integrations/gmail/start',
  syncGmail: 'POST /api/integrations/gmail/sync',
  disconnectGmail: 'DELETE /api/integrations/gmail',
};

function withLog(name, fn) {
  const route = REST_ROUTES[name];
  if (!route) return fn;
  return async (...args) => {
    const ids = args.filter((a) => typeof a !== 'object');
    const path = route.replace(/\{\w+\}/g, () => ids.shift() ?? '?');
    const started = performance.now();
    try {
      const result = await fn(...args);
      logRest(path, performance.now() - started);
      return result;
    } catch (error) {
      logRest(path, performance.now() - started, error);
      throw error;
    }
  };
}

const all = { ...auth, ...groups, ...invites, ...expenses, ...settlements, ...spending };

export const api = {
  ...Object.fromEntries(Object.entries(all).filter(([, fn]) => typeof fn === 'function').map(([name, fn]) => [name, withLog(name, fn)])),
  /** Demo only: put the sample data back. */
  resetDemo() {
    db.reset();
    notifyChange();
  },
};
