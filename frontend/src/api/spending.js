// REST writes for spending. Reads are in GraphQL (api/queries.js).
// The import itself is the pipeline in src/mock/ingest/: parse → normalise → duplicates → category → save.
import { request, fail, me, nextId } from './client';
import { dateOf, linkedExpense, linkedSettlement, myTransactions } from './spendLedger';
import { SPEND_CATEGORIES, METHODS } from '../lib/spendCategories';
import { formatINR, MAX_EXPENSE_PAISE } from '../lib/money';
import { todayISO, toISODate } from '../lib/dates';
import { parseSms, splitMessages } from '../mock/ingest/parseSms';
import { parseEmail } from '../mock/ingest/parseEmail';
import { fingerprint, merchantKey, normalize } from '../mock/ingest/normalize';
import { ASK_AT, JOIN_AT, matchScore } from '../mock/ingest/dedupe';
import { categorize } from '../mock/ingest/categorize';
import { sampleInbox } from '../mock/ingest/samples';

export const MAX_IMPORT_CHARS = 60_000;
const DAY = 86_400_000;

function findMine(s, id, userId, { allowDeleted = false } = {}) {
  const t = s.transactions.find((x) => x.id === Number(id));
  // Someone else's payment answers exactly like a missing one, so ids can't be probed.
  if (!t || t.user_id !== userId || (t.deleted_at && !allowDeleted)) fail(404, 'This payment does not exist.');
  return t;
}

/** Duplicate check against every row, including joined ones, reported on the main row. */
function duplicateOf(s, userId, n) {
  const rows = myTransactions(s, userId, { joined: true });
  const families = new Map();
  for (const t of rows) {
    const main = t.merged_into_id ?? t.id;
    families.set(main, [...(families.get(main) || []), t]);
  }
  const best = [];
  for (const [mainId, list] of families) {
    const scores = list.map((t) => matchScore(n, t));
    const conflict = list.some((t) => n.reference_id && t.reference_id && n.reference_id !== t.reference_id) || list.some((t) => n.order_id && t.order_id && n.order_id !== t.order_id);
    const score = scores.includes(100) ? 100 : conflict ? 0 : Math.max(...scores);
    if (score) best.push({ main: rows.find((t) => t.id === mainId), score });
  }
  const top = best.sort((a, b) => b.score - a.score)[0];
  if (!top?.main || top.score < ASK_AT) return { action: 'new' };
  return { action: top.score >= JOIN_AT ? 'join' : 'ask', transaction: top.main, score: top.score };
}

/** Is this the same money as something already in one of my groups? */
function groupMatch(s, userId, n) {
  const day = toISODate(new Date(n.happened_at));
  const near = (iso, days) => Math.abs(new Date(iso) - new Date(day)) <= days * DAY;
  const mine = new Set(s.members.filter((m) => m.user_id === userId).map((m) => m.id));
  const taken = myTransactions(s, userId);
  if (n.direction === 'debit') {
    const e = s.expenses.find((x) => !x.deleted_at && mine.has(x.paid_by) && x.amount_paise === n.amount_paise && near(x.date, 1) && !taken.some((t) => t.linked_expense_id === x.id));
    if (e) return { reason: 'expense', id: e.id, score: 80 };
  }
  const p = s.settlements.find(
    (x) => mine.has(n.direction === 'debit' ? x.from_member_id : x.to_member_id) && x.amount_paise === n.amount_paise && near(toISODate(new Date(x.created_at)), 2) && !taken.some((t) => t.linked_settlement_id === x.id),
  );
  return p ? { reason: 'settlement', id: p.id, score: 80 } : null;
}

function save(s, userId, n, print, importId) {
  const rules = s.merchant_rules.filter((r) => r.user_id === userId);
  const c = categorize(n, rules);
  const now = new Date().toISOString();
  const t = {
    id: nextId(s, 'transaction'), user_id: userId, ...n, category: c.category, category_by: c.by, note: '', fingerprint: print, import_id: importId,
    status: 'ok', review_reason: null, match_id: null, match_score: null, counted: true, merged_into_id: null,
    linked_expense_id: null, linked_settlement_id: null, created_at: now, updated_at: now, deleted_at: null,
  };
  const dup = duplicateOf(s, userId, n);
  let outcome = 'added';
  if (dup.action === 'join') {
    t.merged_into_id = dup.transaction.id;
    outcome = 'joined';
  } else if (dup.action === 'ask') {
    Object.assign(t, { status: 'review', review_reason: 'duplicate', match_id: dup.transaction.id, match_score: dup.score });
    outcome = 'review';
  } else {
    const g = groupMatch(s, userId, n);
    if (g) {
      Object.assign(t, { status: 'review', review_reason: g.reason, match_id: g.id, match_score: g.score });
      outcome = 'review';
    } else if (n.confidence < 75) {
      Object.assign(t, { status: 'review', review_reason: 'check' });
      outcome = 'review';
    }
  }
  s.transactions.push(t);
  return { outcome, t };
}

/** items: [{ text (for the fingerprint), parsed, shown }] -> the import row plus what to show once and then forget. */
function ingest(s, userId, source, items) {
  const imp = { id: nextId(s, 'import'), user_id: userId, source, created_at: new Date().toISOString(), status: 'done', added: 0, joined: 0, already: 0, review: 0, unread: 0, ignored: {}, undone: false };
  const unread = [];
  const payments = [];
  for (const { text, parsed, shown } of items) {
    if (parsed.kind === 'ignored') {
      imp.ignored[parsed.reason] = (imp.ignored[parsed.reason] || 0) + 1;
      continue;
    }
    if (parsed.kind === 'unread') {
      imp.unread++;
      unread.push(shown.slice(0, 300));
      continue;
    }
    const n = normalize(parsed);
    if (n.happened_at > new Date(Date.now() + DAY).toISOString()) {
      imp.unread++;
      unread.push(shown.slice(0, 300));
      continue;
    }
    const print = fingerprint(`${source}:${text}`);
    if (s.transactions.some((t) => t.user_id === userId && t.fingerprint === print)) {
      imp.already++;
      continue;
    }
    const { outcome, t } = save(s, userId, n, print, imp.id);
    imp[outcome]++;
    payments.push({ id: t.id, outcome, merchant: t.merchant, amount_paise: t.amount_paise, direction: t.direction, date: dateOf(t), category: t.category, review_reason: t.review_reason });
  }
  s.imports.push(imp);
  return { ...imp, payments, unread_messages: unread };
}

/**
 * POST /api/imports/sms  { text } -> 201 import result
 * The text is read and thrown away. Only the extracted fields and a fingerprint are kept. unread_messages is
 * sent back once, so the person can add those by hand, and is never stored.
 */
export function importSms({ text }) {
  return request((s) => {
    const user = me(s);
    const clean = (text || '').trim();
    if (!clean) fail(422, 'Paste at least one message.');
    if (clean.length > MAX_IMPORT_CHARS) fail(422, 'That is a lot of text. Paste up to about 300 messages at a time.');
    return ingest(s, user.id, 'sms', splitMessages(clean).map((m) => ({ text: m, shown: m, parsed: parseSms(m) })));
  }, { write: true });
}

/** DELETE /api/imports/{id} -> undo: removes the payments this import added, so it can be imported again */
export function undoImport(importId) {
  return request((s) => {
    const user = me(s);
    const imp = s.imports.find((i) => i.id === Number(importId) && i.user_id === user.id);
    if (!imp) fail(404, 'This import does not exist.');
    removeRows(s, user.id, (t) => t.import_id === imp.id);
    imp.undone = true;
  }, { write: true });
}

/** Hard delete, then let go of anything that pointed at the removed rows. */
function removeRows(s, userId, test) {
  const gone = new Set(s.transactions.filter((t) => t.user_id === userId && test(t)).map((t) => t.id));
  s.transactions = s.transactions.filter((t) => !gone.has(t.id));
  for (const t of s.transactions) {
    if (gone.has(t.merged_into_id)) t.merged_into_id = null;
    if (t.review_reason === 'duplicate' && gone.has(t.match_id)) Object.assign(t, { status: 'ok', review_reason: null, match_id: null, match_score: null });
  }
  return gone.size;
}

/** DELETE /api/transactions/imported -> forget everything that came from messages and email */
export function deleteImported() {
  return request((s) => {
    const user = me(s);
    const removed = removeRows(s, user.id, (t) => t.source !== 'manual');
    s.imports = s.imports.filter((i) => i.user_id !== user.id);
    return { removed };
  }, { write: true });
}

function checkCategory(s, userId, id, direction) {
  if ((id === 'income') !== (direction === 'credit')) fail(422, 'That category does not fit.');
  if (id === 'income' || SPEND_CATEGORIES.some((c) => c.id === id) || s.spend_categories.some((c) => c.user_id === userId && c.id === id)) return;
  fail(422, 'Unknown category.');
}

function validate(s, userId, body) {
  const merchant = (body.merchant || '').trim();
  if (!merchant) fail(422, 'Say where the money went.');
  if (merchant.length > 40) fail(422, 'Keep the name under 40 characters.');
  if (!Number.isInteger(body.amount_paise) || body.amount_paise <= 0) fail(422, 'Enter an amount above ₹0.');
  if (body.amount_paise > MAX_EXPENSE_PAISE) fail(422, `One payment can be at most ${formatINR(MAX_EXPENSE_PAISE)}.`);
  if (!['debit', 'credit'].includes(body.direction)) fail(422, 'Pick money out or money in.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date || '') || body.date > todayISO()) fail(422, 'Pick a date that is not in the future.');
  if (!METHODS[body.payment_method]) fail(422, 'Unknown payment method.');
  if ((body.note || '').length > 200) fail(422, 'Keep the note under 200 characters.');
  const category = body.direction === 'credit' ? 'income' : body.category;
  checkCategory(s, userId, category, body.direction);
  return { merchant, merchant_key: merchantKey(merchant), amount_paise: body.amount_paise, direction: body.direction, payment_method: body.payment_method, category, note: (body.note || '').trim() };
}

/** POST /api/transactions  { direction, amount_paise, merchant, category, date, payment_method, note } -> 201 (cash, or anything no message covers) */
export function createTransaction(body) {
  return request((s) => {
    const user = me(s);
    const clean = validate(s, user.id, body);
    const now = new Date().toISOString();
    const t = {
      id: nextId(s, 'transaction'), user_id: user.id, ...clean, happened_at: body.date === todayISO() ? now : `${body.date}T06:30:00.000Z`, has_time: false, category_by: 'you',
      account_tail: null, reference_id: null, order_id: null, source: 'manual', parser: null, fingerprint: null, import_id: null, confidence: 100,
      status: 'ok', review_reason: null, match_id: null, match_score: null, counted: true, merged_into_id: null, linked_expense_id: null, linked_settlement_id: null,
      created_at: now, updated_at: now, deleted_at: null,
    };
    s.transactions.push(t);
    return t;
  }, { write: true });
}

/** PUT /api/transactions/{id}  (full body) -> transaction. A later sync never overwrites what a person edited. */
export function updateTransaction(id, body) {
  return request((s) => {
    const user = me(s);
    const t = findMine(s, id, user.id);
    const clean = validate(s, user.id, body);
    if (clean.category !== t.category) t.category_by = 'you';
    if (body.date !== dateOf(t)) Object.assign(t, { happened_at: `${body.date}T06:30:00.000Z`, has_time: false });
    Object.assign(t, clean, { updated_at: new Date().toISOString() });
    if (t.review_reason === 'check') Object.assign(t, { status: 'ok', review_reason: null });
    return t;
  }, { write: true });
}

/**
 * PATCH /api/transactions/{id}/category  { category, remember } -> { transaction, rule_id }
 * remember: future payments to this shop get this category. Past ones stay as they are.
 */
export function setCategory(id, { category, remember }) {
  return request((s) => {
    const user = me(s);
    const t = findMine(s, id, user.id);
    checkCategory(s, user.id, category, t.direction);
    Object.assign(t, { category, category_by: 'you', updated_at: new Date().toISOString() });
    let rule = s.merchant_rules.find((r) => r.user_id === user.id && r.merchant_key === t.merchant_key);
    if (remember) {
      if (rule) rule.category = category;
      else {
        rule = { id: nextId(s, 'merchant_rule'), user_id: user.id, merchant_key: t.merchant_key, merchant: t.merchant, category, created_at: new Date().toISOString() };
        s.merchant_rules.push(rule);
      }
    }
    return { transaction: t, rule_id: remember ? rule.id : null };
  }, { write: true });
}

/** PATCH /api/transactions/{id}  { counted } -> leave it out of the totals, or put it back */
export function setCounted(id, counted) {
  return request((s) => {
    const t = findMine(s, id, me(s).id);
    t.counted = Boolean(counted);
    return t;
  }, { write: true });
}

/** DELETE /api/transactions/{id} -> soft delete. The fingerprint stays, so the next import does not bring it back. */
export function deleteTransaction(id) {
  return request((s) => {
    findMine(s, id, me(s).id).deleted_at = new Date().toISOString();
  }, { write: true });
}

/** POST /api/transactions/{id}/restore -> undo a delete */
export function restoreTransaction(id) {
  return request((s) => {
    const t = findMine(s, id, me(s).id, { allowDeleted: true });
    t.deleted_at = null;
    return t;
  }, { write: true });
}

/** POST /api/transactions/{id}/resolve  { same: true | false } -> answer a review question */
export function resolveReview(id, { same }) {
  return request((s) => {
    const user = me(s);
    const t = findMine(s, id, user.id);
    if (t.status !== 'review') fail(409, 'This one is already sorted.');
    if (same) {
      if (t.review_reason === 'duplicate') t.merged_into_id = t.match_id;
      if (t.review_reason === 'expense') t.linked_expense_id = t.match_id;
      if (t.review_reason === 'settlement') t.linked_settlement_id = t.match_id;
    }
    t.status = 'ok';
    return t;
  }, { write: true });
}

/** POST /api/transactions/{id}/reopen -> undo an answer, or take apart two records that were joined */
export function reopenReview(id) {
  return request((s) => {
    const t = findMine(s, id, me(s).id);
    Object.assign(t, { merged_into_id: null, linked_expense_id: null, linked_settlement_id: null, status: t.review_reason ? 'review' : 'ok' });
    return t;
  }, { write: true });
}

/** POST /api/transactions/{id}/join  { into_id } -> these two records are one payment (undo of taking them apart) */
export function joinTransactions(id, { into_id }) {
  return request((s) => {
    const user = me(s);
    const t = findMine(s, id, user.id);
    const into = findMine(s, into_id, user.id);
    if (t.id === into.id || into.merged_into_id) fail(422, 'Pick two different payments.');
    if (t.direction !== into.direction || t.amount_paise !== into.amount_paise) fail(422, 'They must be the same amount.');
    Object.assign(t, { merged_into_id: into.id, status: 'ok' });
    return into;
  }, { write: true });
}

/** DELETE /api/transactions/{id}/link -> this payment is not that group expense or settlement after all */
export function unlinkTransaction(id) {
  return request((s) => {
    const t = findMine(s, id, me(s).id);
    if (!linkedExpense(s, t) && !linkedSettlement(s, t)) fail(409, 'This payment is not linked to anything.');
    Object.assign(t, { linked_expense_id: null, linked_settlement_id: null, review_reason: null });
    return t;
  }, { write: true });
}

/** POST /api/spend-categories  { name } -> 201 { id, label } */
export function createCategory({ name }) {
  return request((s) => {
    const user = me(s);
    const label = (name || '').trim();
    if (!label || label.length > 24) fail(422, 'Give it a name up to 24 letters.');
    const taken = [...SPEND_CATEGORIES, ...s.spend_categories.filter((c) => c.user_id === user.id)].some((c) => c.label.toLowerCase() === label.toLowerCase());
    if (taken) fail(409, 'You already have a category with this name.');
    const c = { id: `c${nextId(s, 'spend_category')}`, user_id: user.id, label };
    s.spend_categories.push(c);
    return { id: c.id, label };
  }, { write: true });
}

/** DELETE /api/spend-categories/{id} -> its payments become "Other", and what it remembered is forgotten */
export function deleteCategory(id) {
  return request((s) => {
    const user = me(s);
    if (!s.spend_categories.some((c) => c.id === id && c.user_id === user.id)) fail(404, 'This category does not exist.');
    s.spend_categories = s.spend_categories.filter((c) => c.id !== id || c.user_id !== user.id);
    s.merchant_rules = s.merchant_rules.filter((r) => r.user_id !== user.id || r.category !== id);
    for (const t of s.transactions) if (t.user_id === user.id && t.category === id) Object.assign(t, { category: 'other', category_by: 'none' });
  }, { write: true });
}

/** DELETE /api/merchant-rules/{id} -> forget a remembered category */
export function deleteRule(id) {
  return request((s) => {
    const user = me(s);
    if (!s.merchant_rules.some((r) => r.id === Number(id) && r.user_id === user.id)) fail(404, 'This is already forgotten.');
    s.merchant_rules = s.merchant_rules.filter((r) => r.id !== Number(id));
  }, { write: true });
}

/**
 * POST /api/integrations/gmail/start -> { auth_url }
 * The real server answers with Google's consent page (OAuth 2.0 with state and PKCE) and the app goes there.
 * The mock has no Google, so it connects a pretend inbox and answers { auth_url: null }.
 */
export function startGmail() {
  return request((s) => {
    const user = me(s);
    s.gmail_connections = s.gmail_connections.filter((g) => g.user_id !== user.id);
    s.gmail_connections.push({ user_id: user.id, email: user.email, status: 'connected', connected_at: new Date().toISOString(), last_sync_at: null, last_error: null });
    return { auth_url: null };
  }, { write: true });
}

/** POST /api/integrations/gmail/sync -> import result (the real server answers 202 and works in the background) */
export function syncGmail() {
  return request((s) => {
    const user = me(s);
    const g = s.gmail_connections.find((x) => x.user_id === user.id);
    if (!g) fail(409, 'Connect Gmail first.');
    const hint = (key) => {
      const t = myTransactions(s, user.id).filter((x) => x.merchant_key === key && x.source === 'sms').sort((a, b) => b.happened_at.localeCompare(a.happened_at))[0];
      return t && { rupees: (t.amount_paise / 100).toFixed(2), at: new Date(new Date(t.happened_at).getTime() + 4 * 60_000).toISOString() };
    };
    const inbox = sampleInbox({ swiggy: hint('swiggy'), amazon: hint('amazon') });
    const result = ingest(s, user.id, 'gmail', inbox.map((m) => ({ text: `${user.id}:${m.id}:${m.subject}`, shown: `${m.from}: ${m.subject}`, parsed: parseEmail(m) })));
    g.last_sync_at = new Date().toISOString();
    g.last_error = null;
    return result;
  }, { write: true });
}

/** DELETE /api/integrations/gmail?delete_data=true -> revoke Google's access, forget the token, and (if asked) the payments from Gmail */
export function disconnectGmail({ delete_data }) {
  return request((s) => {
    const user = me(s);
    s.gmail_connections = s.gmail_connections.filter((g) => g.user_id !== user.id);
    if (delete_data) removeRows(s, user.id, (t) => t.source === 'gmail');
  }, { write: true });
}

/** Called by createExpense when the form was opened from a payment: ties the two together. */
export function linkToExpense(s, userId, transactionId, expense) {
  const t = findMine(s, transactionId, userId);
  if (t.direction !== 'debit') fail(422, 'Only money you paid can be split.');
  if (linkedExpense(s, t)) fail(409, 'This payment is already split with a group.');
  const payer = s.members.find((m) => m.id === expense.paid_by);
  if (payer?.user_id !== userId) fail(422, 'You must be the one who paid.');
  Object.assign(t, { linked_expense_id: expense.id, status: 'ok' });
}
