// Step 2 of the pipeline (bank SMS). Text in, extracted fields out. Nothing here touches the database.
//
// There is no standard format for bank messages, so this is a LIST OF RULES, tried from top to bottom.
// To support another bank, add one rule. A rule has a name, a regular expression with named groups
// (amount, merchant, date, time, account, ref) and the fixed facts that format implies (direction, method).

const AMT = String.raw`(?:rs\.?|inr|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)`;
const AMT_BARE = String.raw`(?:rs\.?|inr|₹)?\s*(?<amount>[\d,]+(?:\.\d{1,2})?)`;
const ACC = String.raw`(?:a\/?c|acct|account|ac)\.?\s*(?:no\.?)?\s*(?:ending\s*)?[x*]*(?<account>\d{3,6})`;
const DATE = String.raw`(?<date>\d{4}-\d{2}-\d{2}|\d{1,2}[-\/ ]?(?:\d{1,2}|[a-z]{3})[-\/ ]?\d{2,4})`;
const TIME = String.raw`(?:[ ,:]+(?<time>\d{1,2}:\d{2}(?::\d{2})?))?`;
const REF = String.raw`(?:upi|ref(?:erence)?|refno|rrn|utr)[\s:.a-z()]*?(?<ref>\d{9,16})`;
const rx = (s) => new RegExp(s, 'is');

export const RULES = [
  { name: 'upi-sent-to', direction: 'debit', method: 'upi', re: rx(String.raw`sent\s+${AMT}\s+from\s+.*?${ACC}\s+to\s+(?<merchant>.+?)\s+on\s+${DATE}${TIME}(?:.*?${REF})?`) },
  { name: 'acct-debited-merchant-credited', direction: 'debit', method: 'upi', re: rx(String.raw`${ACC}\s+(?:is\s+)?debited\s+(?:for|by|with)\s+${AMT}\s+on\s+${DATE}${TIME}[;,.]?\s*(?<merchant>.+?)\s+credited(?:.*?${REF})?`) },
  { name: 'debited-transferred', direction: 'debit', method: 'upi', re: rx(String.raw`${ACC}[^.]*?debited\s+by\s+${AMT_BARE}\s+on\s+(?:date\s+)?${DATE}${TIME}\s+trf\s+to\s+(?<merchant>.+?)\s+ref(?:no)?\s*(?<ref>\d{9,16})`) },
  { name: 'upi-slash', direction: 'debit', method: 'upi', re: rx(String.raw`${AMT}\s+debited.*?${ACC}.*?${DATE}${TIME}.*?upi\/(?:p2m|p2a)\/(?<ref>\d{9,16})\/(?<merchant>.+?)(?=\s+not you|[.;\n]|$)`) },
  { name: 'card-spent', direction: 'debit', method: 'card', re: rx(String.raw`${AMT}\s+(?:was\s+)?spent\s+(?:on|using|via)\s+.*?card.*?[x*]+(?<account>\d{3,4})\s+(?:at|on)\s+(?<merchant>.+?)\s+on\s+${DATE}${TIME}`) },
  { name: 'card-used', direction: 'debit', method: 'card', re: rx(String.raw`card.*?[x*]+(?<account>\d{3,4}).*?used\s+for\s+${AMT}\s+at\s+(?<merchant>.+?)\s+on\s+${DATE}${TIME}`) },
  { name: 'credited-by-vpa', direction: 'credit', method: 'upi', re: rx(String.raw`${AMT}\s+(?:has been\s+)?credited\s+to\s+.*?${ACC}\s+on\s+${DATE}${TIME}\s+(?:by|from)\s+(?:a\/c linked to\s+)?(?:vpa\s+)?(?<merchant>[^\s(]+@[^\s(]+|.+?)(?=\s*(?:\(|ref|upi|\.|$))(?:.*?${REF})?`) },
  { name: 'acct-credited', direction: 'credit', method: 'netbanking', re: rx(String.raw`${ACC}\s+(?:is\s+)?credited\s+(?:for|by|with)\s+${AMT}\s+on\s+${DATE}${TIME}\s+(?:by|from|towards)\s+(?<merchant>.+?)(?=\s*(?:\(|ref|utr|\.|$))(?:.*?${REF})?`) },
  { name: 'generic-debit', direction: 'debit', method: 'other', confidence: 60, re: rx(String.raw`${AMT}\s+(?:has been\s+|is\s+)?(?:debited|paid|withdrawn)(?:.*?${ACC})?.*?\b(?:to|at)\s+(?<merchant>[a-z0-9 .&'*@-]{3,40}?)\s+on\s+${DATE}${TIME}(?:.*?${REF})?`) },
];

// Messages that talk about money but are not a payment. Checked before the rules, so
// "will be debited" or "requested ₹500" never becomes an expense.
const IGNORE = [
  ['otp', /\b(?:\d{4,8} is (?:your|the) (?:otp|one[- ]time|verification)|otp (?:is|for)\b|one[- ]time password is|verification code is)/i],
  ['failed', /\b(declined|failed|unsuccessful|could not be (?:processed|completed)|reversed due)\b/i],
  ['request', /\b(has requested|is requesting|collect request|payment request)\b/i],
  ['upcoming', /\b(will be (?:debited|charged|deducted)|is due|due on|payment due|minimum amount|bill generated|e-?mandate.*(?:scheduled|upcoming))\b/i],
];
// Checked AFTER the rules: a real payment can have the word "offer" in its last line, and must not be dropped.
const PROMO = /\b(offers?|cashback up to|pre-?approved|apply now|congratulations|voucher|loan of|limited period)\b|% off/i;
const BALANCE_ONLY = /\b(avl\.? ?bal|available balance|a\/c balance|balance (?:in|is))\b/i;
const MONEY_WORD = /\b(debited|credited|sent|spent|paid|withdrawn|received|used for)\b/i;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "01-12-26", "01/12/2026", "1Dec26", "2026-12-01" -> "2026-12-01", or null. Indian order: day first. */
export function parseDate(text) {
  if (!text) return null;
  let y, m, d;
  let x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (x) [, y, m, d] = x.map(Number);
  else if ((x = /^(\d{1,2})[-/ ]?([a-z]{3})[-/ ]?(\d{2,4})$/i.exec(text))) [d, m, y] = [Number(x[1]), MONTHS.indexOf(x[2].toLowerCase()) + 1, Number(x[3])];
  else if ((x = /^(\d{1,2})[-/ ](\d{1,2})[-/ ](\d{2,4})$/.exec(text))) [d, m, y] = [Number(x[1]), Number(x[2]), Number(x[3])];
  else return null;
  if (y < 100) y += 2000;
  const real = new Date(y, m - 1, d);
  if (real.getFullYear() !== y || real.getMonth() !== m - 1 || real.getDate() !== d) return null; // 31-02-26
  const p = (n) => String(n).padStart(2, '0');
  return `${y}-${p(m)}-${p(d)}`;
}

/** "1,140.50" -> 114050. Works on the string, never a float. */
export function parsePaise(text) {
  const [rupees, paise = ''] = text.replace(/,/g, '').split('.');
  return Number(rupees) * 100 + Number((paise + '00').slice(0, 2));
}

/** One message -> { kind: 'transaction', ... } | { kind: 'ignored', reason } | { kind: 'unread' } */
export function parseSms(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  for (const [reason, re] of IGNORE) if (re.test(t)) return { kind: 'ignored', reason };
  for (const rule of RULES) {
    const g = rule.re.exec(t)?.groups;
    if (!g) continue;
    const date = parseDate(g.date);
    const amount_paise = parsePaise(g.amount);
    if (!date || !amount_paise) continue;
    return {
      kind: 'transaction',
      source: 'sms',
      parser: rule.name,
      direction: rule.direction,
      payment_method: rule.method,
      amount_paise,
      date,
      time: g.time?.slice(0, 5) || null,
      merchant_raw: g.merchant.trim(),
      account_tail: g.account?.slice(-4) || null,
      reference_id: g.ref || null,
      order_id: null,
      confidence: rule.confidence || 95,
    };
  }
  if (PROMO.test(t)) return { kind: 'ignored', reason: 'promo' };
  if (BALANCE_ONLY.test(t) && !MONEY_WORD.test(t)) return { kind: 'ignored', reason: 'balance' };
  if (!MONEY_WORD.test(t) && !/(?:rs\.?|inr|₹)\s*\d/i.test(t)) return { kind: 'ignored', reason: 'not_money' };
  return { kind: 'unread' };
}

/** Pasted text -> separate messages: split on blank lines, or one per line when there are none. */
export function splitMessages(text) {
  const t = text.replace(/\r/g, '').trim();
  const blocks = /\n\s*\n/.test(t) ? t.split(/\n\s*\n/) : t.split('\n');
  return blocks.map((b) => b.replace(/\s+/g, ' ').trim()).filter((b) => b.length > 8);
}
