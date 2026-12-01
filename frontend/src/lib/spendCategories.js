// Categories for your own spending. Separate from group expense categories (lib/categories.js),
// because they answer a different question: "where does MY money go?"
// Custom categories a person adds have ids like "c12" and come from the API.
export const SPEND_CATEGORIES = [
  { id: 'food', label: 'Food & dining' },
  { id: 'groceries', label: 'Groceries' },
  { id: 'transport', label: 'Transport' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'education', label: 'Education' },
  { id: 'health', label: 'Health' },
  { id: 'bills', label: 'Bills & utilities' },
  { id: 'subscriptions', label: 'Subscriptions' },
  { id: 'travel', label: 'Travel' },
  { id: 'home', label: 'Rent & home' },
  { id: 'other', label: 'Other' },
];
export const INCOME = { id: 'income', label: 'Money in' };

/** A category's name, given the custom ones this person has added. */
export function spendLabel(id, custom = []) {
  return (id === INCOME.id ? INCOME : SPEND_CATEGORIES.find((c) => c.id === id) || custom.find((c) => c.id === id))?.label || 'Other';
}

/** Group expense category -> spending category, for "your share" lines. */
export const FROM_GROUP = { food: 'food', groceries: 'groceries', rent: 'home', bills: 'bills', travel: 'travel', stay: 'travel', household: 'home', fun: 'entertainment', other: 'other' };

/** Spending category -> group expense category, when a payment is split with a group. */
export const TO_GROUP = { food: 'food', groceries: 'groceries', transport: 'travel', travel: 'travel', entertainment: 'fun', bills: 'bills', home: 'household' };

export const METHODS = { upi: 'UPI', card: 'Card', netbanking: 'Net banking', wallet: 'Wallet', cash: 'Cash', other: 'Other' };
export const SOURCES = { sms: 'Bank SMS', gmail: 'Gmail', manual: 'Added by you', group: 'Group' };
