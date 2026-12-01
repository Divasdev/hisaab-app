// Step 2 of the pipeline (Gmail receipts). An email is { id, from, subject, date, body }.
// Same idea as parseSms.js: a list of rules, one per sender. Only emails from known senders are read at all,
// so a personal email never reaches a parser. (The real connector asks Gmail for these senders only.)
import { parsePaise } from './parseSms';

const TOTAL = /(?:order total|grand total|total paid|amount paid|you paid|total)\s*:?\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
const ORDER = /(?:order (?:id|no\.?|number)|booking id|invoice (?:no\.?|id)|transaction id|pnr)\s*[:#]?\s*([A-Z0-9-]{5,24})/i;
const PAID_WITH = /(?:paid (?:with|using|via|by)|payment (?:method|mode))\s*:?\s*(upi|credit card|debit card|card|net ?banking|wallet)/i;

export const SENDERS = [
  { domain: 'swiggy.in', merchant: 'Swiggy' },
  { domain: 'zomato.com', merchant: 'Zomato' },
  { domain: 'amazon.in', merchant: 'Amazon' },
  { domain: 'flipkart.com', merchant: 'Flipkart' },
  { domain: 'myntra.com', merchant: 'Myntra' },
  { domain: 'uber.com', merchant: 'Uber' },
  { domain: 'netflix.com', merchant: 'Netflix' },
  { domain: 'spotify.com', merchant: 'Spotify' },
  { domain: 'irctc.co.in', merchant: 'IRCTC' },
  { domain: 'bookmyshow.com', merchant: 'BookMyShow' },
];
// Emails from the same senders that are not receipts.
const NOT_RECEIPT = /\b(sale|offers?|deals?|recommended|picked for you|out for delivery|has shipped|rate your|password|sign[- ]in|cancelled)\b/i;

export function parseEmail(mail) {
  const host = mail.from.split('@').pop().toLowerCase();
  const sender = SENDERS.find((s) => host === s.domain || host.endsWith(`.${s.domain}`));
  if (!sender) return { kind: 'ignored', reason: 'sender' };
  if (NOT_RECEIPT.test(mail.subject)) return { kind: 'ignored', reason: 'not_receipt' };
  const total = TOTAL.exec(mail.body);
  if (!total) return { kind: 'unread' };
  const paid = PAID_WITH.exec(mail.body)?.[1]?.toLowerCase() || '';
  const when = new Date(mail.date);
  const p = (n) => String(n).padStart(2, '0');
  return {
    kind: 'transaction',
    source: 'gmail',
    parser: `email:${sender.domain}`,
    direction: /refund/i.test(mail.subject) ? 'credit' : 'debit',
    payment_method: paid.includes('card') ? 'card' : paid.includes('bank') ? 'netbanking' : paid || 'other',
    amount_paise: parsePaise(total[1]),
    date: `${when.getFullYear()}-${p(when.getMonth() + 1)}-${p(when.getDate())}`,
    time: `${p(when.getHours())}:${p(when.getMinutes())}`,
    merchant_raw: sender.merchant,
    account_tail: null,
    reference_id: null,
    order_id: ORDER.exec(mail.body)?.[1] || null,
    confidence: 92,
  };
}
