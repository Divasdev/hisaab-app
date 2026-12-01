// Server-side helpers for spending (mock only; the backend does this with SQL).
// The one rule everything rests on:
//   your spending = your own payments + your share of group expenses
// so a bank payment linked to a group expense or a settlement is never counted a second time.
import { FROM_GROUP } from '../lib/spendCategories';
import { daysInMonth, shiftMonth, toISODate, todayISO } from '../lib/dates';

/** My payments, not deleted. Rows joined into another row are left out unless asked for. */
export const myTransactions = (s, userId, { joined = false } = {}) => s.transactions.filter((t) => t.user_id === userId && !t.deleted_at && (joined || !t.merged_into_id));

export const linkedExpense = (s, t) => (t.linked_expense_id && s.expenses.find((e) => e.id === t.linked_expense_id && !e.deleted_at)) || null;
export const linkedSettlement = (s, t) => (t.linked_settlement_id && s.settlements.find((p) => p.id === t.linked_settlement_id)) || null;

/** Does this payment count in the totals? Not while it waits for review, when switched off, or when a group already counts it. */
export const counts = (s, t) => t.status === 'ok' && t.counted && !linkedExpense(s, t) && !linkedSettlement(s, t);

export const dateOf = (t) => toISODate(new Date(t.happened_at));

/** Every line of my spending: my payments, and my share of each group expense. */
export function spendLines(s, userId) {
  const payments = myTransactions(s, userId).map((t) => {
    const e = linkedExpense(s, t);
    const p = linkedSettlement(s, t);
    const group_id = e?.group_id ?? p?.group_id ?? null;
    return {
      key: `t${t.id}`, kind: 'payment', date: dateOf(t), happened_at: t.happened_at, title: t.merchant, category: t.category, amount_paise: t.amount_paise,
      direction: t.direction, source: t.source, status: t.status, counted: counts(s, t), why_not: t.status === 'review' ? 'review' : e ? 'group' : p ? 'settlement' : t.counted ? null : 'off',
      transaction_id: t.id, expense_id: e?.id ?? null, group_id, group_name: s.groups.find((g) => g.id === group_id)?.name ?? null,
    };
  });
  const mine = new Map(s.members.filter((m) => m.user_id === userId).map((m) => [m.id, m]));
  const shares = [];
  for (const e of s.expenses) {
    if (e.deleted_at) continue;
    const split = e.splits.find((x) => mine.has(x.member_id) && x.amount_paise > 0);
    if (!split) continue;
    const group = s.groups.find((g) => g.id === e.group_id);
    shares.push({
      key: `e${e.id}`, kind: 'group_share', date: e.date, happened_at: e.created_at, title: e.description, category: FROM_GROUP[e.category] || 'other', amount_paise: split.amount_paise,
      direction: 'debit', source: 'group', status: 'ok', counted: true, why_not: null, transaction_id: null, expense_id: e.id, group_id: group.id, group_name: group.name,
    });
  }
  return [...payments, ...shares].sort((a, b) => b.date.localeCompare(a.date) || b.happened_at.localeCompare(a.happened_at));
}

const sum = (list) => list.reduce((t, x) => t + x.amount_paise, 0);
const spent = (list) => list.filter((l) => l.counted && l.direction === 'debit');
const income = (list) => list.filter((l) => l.counted && l.direction === 'credit');

function groupTotals(lines, keyOf) {
  const map = new Map();
  for (const l of lines) {
    const k = keyOf(l);
    const row = map.get(k) || { key: k, total_paise: 0, count: 0 };
    row.total_paise += l.amount_paise;
    row.count++;
    map.set(k, row);
  }
  return [...map.values()].sort((a, b) => b.total_paise - a.total_paise || a.key.localeCompare(b.key));
}

/** Same shop, nearly the same amount, about a month apart, at least twice: a subscription. */
function subscriptions(s, userId) {
  const byShop = new Map();
  for (const t of myTransactions(s, userId)) {
    if (t.direction !== 'debit' || t.status !== 'ok' || !t.counted) continue;
    byShop.set(t.merchant_key, [...(byShop.get(t.merchant_key) || []), t]);
  }
  const out = [];
  for (const list of byShop.values()) {
    list.sort((a, b) => a.happened_at.localeCompare(b.happened_at));
    const last = list.at(-1);
    const steady = list.every((t) => Math.abs(t.amount_paise - last.amount_paise) <= last.amount_paise * 0.05);
    const gaps = list.slice(1).map((t, i) => Math.round((new Date(t.happened_at) - new Date(list[i].happened_at)) / 86400000));
    if (list.length < 2 || !steady || !gaps.every((g) => g >= 26 && g <= 35)) continue;
    const next = new Date(last.happened_at);
    next.setMonth(next.getMonth() + 1);
    const next_on = toISODate(next);
    const stopped = (new Date() - next) / 86400000 > 10;
    if (!stopped) out.push({ merchant: last.merchant, category: last.category, amount_paise: last.amount_paise, last_on: dateOf(last), next_on, times: list.length });
  }
  return out.sort((a, b) => a.next_on.localeCompare(b.next_on));
}

export function spendingMonth(s, userId, month) {
  const all = spendLines(s, userId);
  const inMonth = (m) => all.filter((l) => l.date.startsWith(m));
  const lines = inMonth(month);
  const out = spent(lines);
  const prev = shiftMonth(month, -1);
  const today = todayISO();
  // Compare like with like: on the 9th, compare with the first 9 days of last month.
  const upTo = month === today.slice(0, 7) ? Number(today.slice(8)) : 31;
  const prevSpent = spent(inMonth(prev));
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { date, spent_paise: sum(out.filter((l) => l.date === date)) };
  });
  return {
    month,
    spent_paise: sum(out),
    income_paise: sum(income(lines)),
    group_share_paise: sum(out.filter((l) => l.kind === 'group_share')),
    previous_paise: sum(prevSpent),
    previous_to_date_paise: sum(prevSpent.filter((l) => Number(l.date.slice(8)) <= upTo)),
    days,
    by_category: groupTotals(out, (l) => l.category),
    by_merchant: groupTotals(out.filter((l) => l.kind === 'payment'), (l) => l.title).slice(0, 6),
    months: Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((m) => ({ month: m, spent_paise: sum(spent(inMonth(m))), income_paise: sum(income(inMonth(m))) })),
    recent: lines.slice(0, 6),
    line_count: lines.length,
  };
}

export const mySubscriptions = subscriptions;
