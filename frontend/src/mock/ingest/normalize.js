// Step 3: one shape for every source. The same shop is written many ways
// ("SWIGGY*ORDER", "swiggy8@ybl", "Swiggy Limited"), so each gets a clean name and a key to match on.

const KNOWN = [
  ['Swiggy Instamart', /instamart/], ['Swiggy', /swiggy/], ['Zomato', /zomato/], ['Blinkit', /blinkit|grofers/], ['Zepto', /zepto/], ['BigBasket', /big ?basket/],
  ['Amazon', /amazon|amzn/], ['Flipkart', /flipkart|fkrt/], ['Myntra', /myntra/], ['Uber', /uber/], ['Ola', /\bola\b|olacabs/], ['Rapido', /rapido|roppen/],
  ['Netflix', /netflix/], ['Spotify', /spotify/], ['YouTube Premium', /youtube|google ?play/], ['Jio', /\bjio\b|reliance jio/], ['Airtel', /airtel/],
  ['IRCTC', /irctc/], ['BookMyShow', /bookmyshow|bigtree/], ['Apollo Pharmacy', /apollo/], ['BESCOM', /bescom/], ['HP Gas', /hp ?gas|hindustan petroleum/], ['IIT Madras', /iit ?m|iitmadras/],
];
const NOISE = /\b(limited|ltd|pvt|private|india|technologies|services|payments?|razorpay|payu|paytm(?:qr)?|bharatpe|phonepe|order|online|pos|upi|vpa|info|www|com|in)\b/g;

const titleCase = (s) => s.replace(/\b([a-z])([a-z']*)/g, (_, a, b) => a.toUpperCase() + b);

export function cleanMerchant(raw) {
  let s = raw.toLowerCase().trim();
  const known = KNOWN.find(([, re]) => re.test(s));
  if (known) return known[0];
  if (s.includes('@')) s = s.split('@')[0];
  s = s.replace(/^(?:neft|imps|rtgs|upi|transfer)\s+(?:from|by|to)\s+/, '').replace(/^(?:mr|mrs|ms)\.?\s+/, '');
  s = s.replace(/[*_/\\|.-]+/g, ' ').replace(NOISE, ' ').replace(/\b\d{4,}\b/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? titleCase(s).slice(0, 40) : raw.trim().slice(0, 40);
}

/** What two records must share to be "the same shop". */
export const merchantKey = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** A parsed record -> the fields a transaction needs. Times are Indian time; no time given means noon. */
export function normalize(p) {
  const merchant = cleanMerchant(p.merchant_raw);
  return {
    direction: p.direction,
    amount_paise: p.amount_paise,
    happened_at: new Date(`${p.date}T${p.time || '12:00'}:00+05:30`).toISOString(),
    has_time: Boolean(p.time),
    merchant,
    merchant_key: merchantKey(merchant),
    payment_method: p.payment_method,
    account_tail: p.account_tail,
    reference_id: p.reference_id,
    order_id: p.order_id,
    source: p.source,
    parser: p.parser,
    confidence: p.confidence,
  };
}

/**
 * A fingerprint of one message, so importing it again adds nothing, without keeping the message itself.
 * The mock uses a quick hash. The real server must use HMAC-SHA256 with a secret: messages are short and
 * predictable, so a plain hash could be guessed.
 */
export function fingerprint(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (const ch of text.replace(/\s+/g, ' ').trim().toLowerCase()) {
    h1 = Math.imul(h1 ^ ch.charCodeAt(0), 2654435761);
    h2 = Math.imul(h2 ^ ch.charCodeAt(0), 1597334677);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
