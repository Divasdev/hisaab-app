// Step 4: is this payment already here? A purchase often shows up twice: once from the bank, once as a receipt.
// Nothing is ever deleted. Joining two records keeps both sources, and can be undone.

const MIN = 60_000;
export const JOIN_AT = 85; // this sure or more: join them
export const ASK_AT = 60; // this sure or more: ask the person; below it, they are two payments

function sameShop(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  return (a.length > 3 && b.includes(a)) || (b.length > 3 && a.includes(b)) ? 0.8 : 0;
}

/** 0 to 100: how likely it is that the new record and an existing transaction are one payment. */
export function matchScore(n, t) {
  if (n.direction !== t.direction || n.amount_paise !== t.amount_paise) return 0;
  // Bank references are unique per payment. Equal: certainly the same. Different: certainly not,
  // so two ₹20 chais from the same stall on the same day stay two payments. Same for order ids.
  if (n.reference_id && t.reference_id) return n.reference_id === t.reference_id ? 100 : 0;
  if (n.order_id && t.order_id) return n.order_id === t.order_id ? 100 : 0;

  const gap = Math.abs(new Date(n.happened_at) - new Date(t.happened_at)) / MIN;
  if (gap > 36 * 60) return 0;
  let score = 40; // same amount, same direction, close in time
  score += gap <= 60 ? 22 : gap <= 6 * 60 ? 16 : gap <= 24 * 60 ? 12 : 5;
  score += Math.round(30 * sameShop(n.merchant_key, t.merchant_key));
  if (n.payment_method === t.payment_method) score += 8;
  if (n.account_tail && t.account_tail) score += n.account_tail === t.account_tail ? 4 : -20;
  return Math.max(0, Math.min(99, score));
}
