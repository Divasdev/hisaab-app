// The mock database: one JSON object saved in localStorage, shaped like the future Postgres tables
// (users, groups, members, expenses + splits, settlements, invites, activity, transactions, imports...).
import { createSeed } from './seed';
import { addSpending } from './seedSpending';
import { notifyChange } from '../api/events';

const KEY = 'hisaab.mockdb.v2'; // v2: people in a group are members (joined or added by name)

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    // Saved before spending existed: add its tables, keep everything else.
    if (saved?.version === 2) return saved.transactions ? saved : addSpending(saved);
  } catch {
    /* corrupted or blocked storage: start fresh */
  }
  return null;
}

export const db = {
  state: load() || addSpending(createSeed()),
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {
      /* private mode: data lives in memory only */
    }
  },
  reset() {
    this.state = addSpending(createSeed());
    this.save();
  },
};
db.save();

// Keep two open tabs in sync.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  const fresh = load();
  if (fresh) {
    db.state = fresh;
    notifyChange();
  }
});
