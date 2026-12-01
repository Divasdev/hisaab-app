import { cn } from '../../lib/cn';
import { categoryById } from '../../lib/categories';
import { formatINR } from '../../lib/money';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Row, SectionHeader } from '../../components/ui/Card';
import { BalanceStack } from '../../components/ui/Money';

/** Everyone's balance in the group (you first, then who is owed the most), then where the money went. */
export function BalancesTab({ group, people, meId }) {
  const members = [...group.members].sort((a, b) => (a.id === meId ? -1 : b.id === meId ? 1 : b.balance_paise - a.balance_paise));
  const allSettled = members.every((m) => m.balance_paise === 0);
  return (
    <div>
      {allSettled && (
        <div className="pt-6 pb-5">
          <h3 className="font-display text-[22px] leading-8">Everyone is settled up</h3>
          <p className="mt-1 text-[16px] leading-relaxed text-ink-2">Nobody owes anything in this group right now.</p>
        </div>
      )}
      {/* Right under the tabs, the tab line is the first rule; after the settled note, the list draws its own. */}
      <ul className={cn('divide-y divide-line border-b border-line', allSettled && 'border-t')}>
        {members.map((m) => (
          <Row
            key={m.id}
            leading={<Avatar user={m} me={m.id === meId} />}
            title={people.name(m.id)}
            subtitle={!m.joined ? 'Not joined yet' : m.role === 'admin' ? 'Admin' : m.upi_id || 'No UPI ID yet'}
            trailing={<BalanceStack paise={m.balance_paise} you={m.id === meId} />}
          />
        ))}
      </ul>
      {!allSettled && (
        <Button variant="secondary" size="md" full className="mt-6" to={`/groups/${group.id}/settle`}>
          See the fewest payments to settle
        </Button>
      )}
      <Totals group={group} people={people} />
    </div>
  );
}

/**
 * Where the money went: spending added up by category, and by who paid.
 * Worked out here from the expenses the screen already has, so it needs nothing new from the server.
 * Payments between people are not spending, so they are left out.
 */
function Totals({ group, people }) {
  const expenses = group.expenses || [];
  if (!expenses.length) return null;

  const sumBy = (key) => {
    const totals = new Map();
    for (const e of expenses) totals.set(e[key], (totals.get(e[key]) || 0) + e.amount_paise);
    return [...totals].map(([id, paise]) => ({ id, paise })).sort((a, b) => b.paise - a.paise);
  };
  const total = expenses.reduce((sum, e) => sum + e.amount_paise, 0);
  const byCategory = sumBy('category').map((x) => ({ ...x, label: categoryById(x.id).label }));
  const byPayer = sumBy('paid_by').map((x) => ({ ...x, label: people.name(x.id) }));

  return (
    <>
      <section aria-labelledby="spent-on-h">
        <SectionHeader id="spent-on-h" title="Where the money went" />
        <p className="-mt-1 pb-3 text-[15px] text-ink-2">
          <b className="tabular font-semibold text-ink">{formatINR(total)}</b> spent across {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
        </p>
        <ShareList rows={byCategory} total={total} />
      </section>
      <section aria-labelledby="paid-by-h">
        <SectionHeader id="paid-by-h" title="Who paid" />
        <ShareList rows={byPayer} total={total} />
      </section>
    </>
  );
}

/** Each line: a name, its amount and share of the total, and a plain bar as long as that share. */
function ShareList({ rows, total }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rows.map((r) => {
        const pct = Math.round((r.paise / total) * 100);
        return (
          <li key={r.id} className="px-1 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[16px] font-semibold">{r.label}</span>
              <span className="shrink-0 text-[14px] text-ink-2">
                <span className="tabular text-[16px] font-semibold text-ink">{formatINR(r.paise, { exact: true })}</span> · {pct < 1 ? 'under 1' : pct}%
              </span>
            </div>
            <div aria-hidden="true" className="mt-2 h-1.5 rounded-sm bg-sunken">
              <div className="h-full rounded-sm bg-accent-text" style={{ width: `${Math.max(1, (r.paise / total) * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
