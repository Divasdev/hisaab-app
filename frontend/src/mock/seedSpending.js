// Adds the spending tables to the mock database, and sample spending for the demo account.
// Used for a fresh database and to upgrade one saved before this feature existed (nothing else is touched).
import { toISODate } from '../lib/dates';
import { categorize } from './ingest/categorize';
import { merchantKey } from './ingest/normalize';

const DEMO = 'divas@hisaab.demo';

export function addSpending(s) {
  s.transactions = [];
  s.imports = [];
  s.merchant_rules = [];
  s.spend_categories = [];
  s.gmail_connections = [];
  Object.assign(s.seq, { transaction: 0, import: 0, merchant_rule: 0, spend_category: 0 });
  const user = s.users.find((u) => u.email === DEMO);
  if (user) seedFor(s, user.id);
  return s;
}

function seedFor(s, user_id) {
  const now = new Date();
  const at = (ago, hour, minute) => {
    const d = new Date();
    d.setDate(d.getDate() - ago);
    d.setHours(hour, minute, 0, 0);
    return d > now ? new Date(now.getTime() - (25 - hour) * 4 * 60_000) : d;
  };
  const imp = { id: ++s.seq.import, user_id, source: 'sms', created_at: at(0, 9, 5).toISOString(), status: 'done', added: 0, joined: 0, already: 0, review: 0, unread: 1, ignored: { otp: 14, promo: 9, balance: 6, upcoming: 3 }, undone: false };
  s.imports.push(imp);

  let ref = 633400100000;
  const add = (when, merchant, rupees, o = {}) => {
    if (when > now) return null;
    const merchant_key = merchantKey(merchant);
    const direction = o.direction || 'debit';
    const source = o.source || 'sms';
    const c = categorize({ merchant, merchant_key, direction }, []);
    const t = {
      id: ++s.seq.transaction, user_id, direction, amount_paise: Math.round(rupees * 100), happened_at: when.toISOString(), has_time: true,
      merchant, merchant_key, category: o.category || c.category, category_by: o.category ? 'you' : c.by,
      payment_method: o.method || 'upi', account_tail: source === 'manual' ? null : o.tail || '4821',
      reference_id: source === 'sms' && o.method !== 'card' ? String((ref += 7919)) : null, order_id: o.order || null,
      note: o.note || '', source, parser: source === 'manual' ? null : 'seed', fingerprint: source === 'manual' ? null : `seed-${s.seq.transaction}`,
      import_id: source === 'sms' ? imp.id : null, confidence: 95,
      status: 'ok', review_reason: null, match_id: null, match_score: null, counted: o.counted ?? true,
      merged_into_id: null, linked_expense_id: null, linked_settlement_id: null,
      created_at: when.toISOString(), updated_at: when.toISOString(), deleted_at: null, ...o.extra,
    };
    s.transactions.push(t);
    if (source === 'sms') imp.added++;
    return t;
  };

  // Things that come every month, for this month and the three before it.
  for (let back = 3; back >= 0; back--) {
    const on = (day, h, m) => new Date(now.getFullYear(), now.getMonth() - back, day, h, m);
    add(on(1, 8, 12), 'Papa', 14000, { direction: 'credit', method: 'netbanking' });
    add(on(3, 11, 40), 'Godavari Hostel Mess', 3600, { category: 'food' });
    add(on(5, 7, 2), 'Netflix', 199, { method: 'card', tail: '9876' });
    add(on(12, 7, 30), 'Spotify', 119);
    add(on(18, 13, 15), 'Jio', 299);
    add(on(21, 15, 20), 'IIT Madras', back === 2 ? 8000 : 0.5, { counted: back === 2 });
  }
  s.transactions = s.transactions.filter((t) => t.amount_paise > 100);
  imp.added = s.transactions.filter((t) => t.source === 'sms').length;

  // Everyday spending, oldest first: [days ago, hour, minute, shop, rupees, options]
  const daily = [
    [96, 20, 10, 'Swiggy', 312], [94, 18, 5, 'Uber', 186], [91, 12, 40, 'Amazon', 899], [88, 21, 0, 'Zomato', 428], [85, 17, 30, 'Blinkit', 356],
    [82, 13, 10, 'Apollo Pharmacy', 240], [79, 19, 50, 'BookMyShow', 640], [76, 20, 30, 'Swiggy', 274], [72, 11, 0, 'Myntra', 1799], [69, 22, 15, 'Zomato', 366],
    [66, 9, 40, 'Namma Metro', 200], [62, 20, 45, 'Swiggy', 338], [59, 16, 20, 'IRCTC', 1485], [57, 18, 0, 'Blinkit', 412], [54, 21, 20, 'Zomato', 295],
    [50, 14, 0, 'Sri Ganesh Xerox', 160], [47, 19, 10, 'Uber', 242], [44, 20, 20, 'Swiggy', 301], [41, 12, 30, 'Flipkart', 1299], [38, 21, 40, 'Zomato', 452],
    [35, 17, 0, 'Ramesh Tea Stall', 40], [33, 20, 5, 'Swiggy', 289], [29, 10, 30, 'Namma Metro', 200], [27, 19, 45, 'Swiggy', 344], [26, 13, 0, 'Decathlon', 1499, { category: 'shopping', method: 'card', tail: '9876' }],
    [24, 21, 10, 'Zomato', 387], [22, 18, 30, 'Blinkit', 298], [20, 16, 45, 'Ramesh Tea Stall', 20], [16, 20, 0, 'Swiggy', 265], [15, 11, 20, 'Apollo Pharmacy', 185],
    [13, 19, 0, 'Uber', 174], [11, 20, 50, 'Swiggy', 318], [9, 17, 10, 'Ramesh Tea Stall', 40], [8, 21, 30, 'Amazon', 749], [7, 13, 30, 'Chai Point', 85, { source: 'manual', method: 'cash' }],
    [5, 20, 15, 'Swiggy', 292], [4, 18, 20, 'Zepto', 264], [3, 9, 15, 'Namma Metro', 100], [2, 16, 30, 'Ramesh Tea Stall', 20], [1, 19, 40, 'Swiggy', 356], [0, 8, 50, 'Ramesh Tea Stall', 20],
  ];
  for (const [ago, h, m, shop, rupees, o] of daily) add(at(ago, h, m), shop, rupees, o);

  // Bank payments that are the same money as something already in a group.
  const expense = (description) => s.expenses.find((e) => e.description === description);
  const link = (description, shop) => {
    const e = expense(description);
    if (e) add(new Date(e.created_at), shop, e.amount_paise / 100, { extra: { linked_expense_id: e.id } });
  };
  link('Wi-Fi recharge', 'Airtel');
  link('Gas cylinder', 'HP Gas');
  link('Dinner at the beach shack', 'Curlies Goa');
  const toArjun = s.settlements.find((p) => p.amount_paise === 850000);
  if (toArjun) add(new Date(toArjun.created_at), 'Arjun Singh', 8500, { extra: { linked_settlement_id: toArjun.id } });

  // Three that need a look.
  const review = (extra) => ({ extra: { status: 'review', ...extra } });
  const zomato = add(at(6, 20, 32), 'Zomato', 412);
  add(at(6, 20, 35), 'Eternal', 412, { source: 'gmail', method: 'upi', order: 'ZM6120447', ...review({ review_reason: 'duplicate', match_id: zomato.id, match_score: 70 }) });
  const paper = expense('Printer paper');
  if (paper) add(new Date(new Date(paper.created_at).getTime() - 60_000), 'Sri Balaji Stationers', 180, review({ review_reason: 'expense', match_id: paper.id, match_score: 80 }));
  const toRiya = s.settlements.find((p) => p.amount_paise === 500000);
  if (toRiya) add(new Date(toRiya.created_at), 'Riya Iyer', 5000, review({ review_reason: 'settlement', match_id: toRiya.id, match_score: 85 }));

  imp.review = s.transactions.filter((t) => t.status === 'review' && t.source === 'sms').length;
  imp.added = s.transactions.filter((t) => t.source === 'sms').length - imp.review;
  s.merchant_rules.push({ id: ++s.seq.merchant_rule, user_id, merchant_key: 'decathlon', merchant: 'Decathlon', category: 'shopping', created_at: `${toISODate(at(26, 13, 0))}T08:00:00.000Z` });
}
