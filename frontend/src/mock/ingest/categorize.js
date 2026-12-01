// Step 5: pick a category. Rules only, in this order, so the answer is always explainable:
//   1. what this person told us about this shop   2. the shop   3. a word in the name   4. "other"
// A machine-learning model could later replace step 4 without touching the rest.

const BY_SHOP = {
  swiggy: 'food', zomato: 'food', swiggyinstamart: 'groceries', blinkit: 'groceries', zepto: 'groceries', bigbasket: 'groceries',
  amazon: 'shopping', flipkart: 'shopping', myntra: 'shopping', uber: 'transport', ola: 'transport', rapido: 'transport',
  netflix: 'subscriptions', spotify: 'subscriptions', youtubepremium: 'subscriptions', jio: 'bills', airtel: 'bills', bescom: 'bills', hpgas: 'bills',
  irctc: 'travel', bookmyshow: 'entertainment', apollopharmacy: 'health', iitmadras: 'education',
};
const BY_WORD = [
  ['food', /tea|chai|cafe|coffee|restaurant|hotel|canteen|mess|bakery|juice|dosa|biryani|pizza|kitchen|foods?\b|darshini/],
  ['groceries', /mart|grocer|kirana|provision|supermarket|fruits?|vegetable|milk|dairy/],
  ['transport', /cab|auto|metro|petrol|fuel|parking|bmtc|bus\b/],
  ['health', /pharma|medical|clinic|hospital|diagnos|dental/],
  ['education', /school|college|university|course|exam|book ?store|stationer|xerox/],
  ['bills', /electric|water board|broadband|recharge|gas\b|insurance/],
  ['travel', /airlines?|indigo|hotels|oyo|makemytrip|redbus/],
  ['entertainment', /cinema|pvr|inox|theatre|game/],
  ['home', /rent\b|landlord|furniture|hardware/],
];

/** -> { category, by: 'you' | 'shop' | 'word' | 'none' } */
export function categorize(n, rules) {
  if (n.direction === 'credit') return { category: 'income', by: 'shop' };
  const mine = rules.find((r) => r.merchant_key === n.merchant_key);
  if (mine) return { category: mine.category, by: 'you' };
  if (BY_SHOP[n.merchant_key]) return { category: BY_SHOP[n.merchant_key], by: 'shop' };
  const word = BY_WORD.find(([, re]) => re.test(n.merchant.toLowerCase()));
  return word ? { category: word[0], by: 'word' } : { category: 'other', by: 'none' };
}
