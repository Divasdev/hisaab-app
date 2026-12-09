import { useState } from 'react';
import { Link } from 'react-router';
import { api, gql } from '../../api';
import { REVIEW_SCREEN } from '../../api/queries';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { useToast } from '../../context/ToastContext';
import { clock, dayLabel, toISODate } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { SOURCES } from '../../lib/spendCategories';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Content, ErrorPage, LargeTitle, Page, TopBar } from '../../components/ui/Page';
import { ListSkeleton } from '../../components/ui/Skeleton';

const when = (t) => `${dayLabel(t.date)}${t.has_time ? `, ${clock(t.happened_at)}` : ''}`;

/** What is being asked, and the two answers, for each reason a payment can wait. */
function question(t) {
  if (t.review_reason === 'duplicate' && t.match_transaction) {
    const m = t.match_transaction;
    return { ask: 'Are these one payment?', other: { label: SOURCES[m.source], name: m.merchant, at: when(m) }, yes: 'Yes, one payment', no: 'No, two payments', did: ['Joined into one', 'Kept as two'] };
  }
  if (t.review_reason === 'expense' && t.match_expense) {
    const e = t.match_expense;
    return { ask: `Is this the same as an expense in ${e.group.name}?`, other: { label: 'Group expense you added', name: e.description, at: dayLabel(e.date) }, yes: 'Yes, same one', no: 'No, separate', did: ['Linked. Only your share counts', 'Kept as its own payment'] };
  }
  if (t.review_reason === 'settlement' && t.match_settlement) {
    const p = t.match_settlement;
    return { ask: 'Was this settling up?', other: { label: 'Marked as paid in a group', name: `${p.from_member.name} paid ${p.to_member.name}`, at: dayLabel(toISODate(new Date(p.created_at))) }, yes: 'Yes, settling up', no: 'No, separate', did: ['Linked. Not counted again', 'Kept as its own payment'] };
  }
  return { ask: 'Did Hisaab Karo read this right?', other: null, yes: null, no: 'Looks right', did: [null, 'Thanks, it counts now'] };
}

export default function ReviewPage() {
  useTitle('Needs a look');
  const toast = useToast();
  const screen = useApi(() => gql(REVIEW_SCREEN), []);
  const [busy, setBusy] = useState(null);
  if (screen.error && !screen.data) return <ErrorPage error={screen.error} back="/spending" />;
  const queue = screen.data?.review_queue;

  async function answer(t, same, did) {
    setBusy(`${t.id}${same}`);
    try {
      await api.resolveReview(t.id, { same });
      toast(did, { action: { label: 'Undo', onClick: () => api.reopenReview(t.id) } });
    } catch (err) {
      toast(err.detail || err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Page>
      <TopBar back="/spending" backLabel="Spending" title="Needs a look" />
      <Content>
        <LargeTitle>Needs a look</LargeTitle>
        <p className="mt-2 text-[16px] leading-relaxed text-ink-2">Hisaab Karo was not sure about these. They are not in your totals until you answer, and any answer can be undone.</p>
        {!queue ? (
          <ListSkeleton rows={3} className="mt-6" />
        ) : queue.length === 0 ? (
          <EmptyState title="All sorted" className="mt-8" action={<Button to="/spending">Back to spending</Button>}>
            Nothing needs a look right now.
          </EmptyState>
        ) : (
          <ul className="mt-7 space-y-5">
            {queue.map((t) => {
              const q = question(t);
              return (
                <li className="receipt-summary" key={t.id} aria-label={`${t.merchant}, ${formatINR(t.amount_paise)}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="min-w-0 text-[18px] leading-6 font-bold">{q.ask}</h2>
                    <span className="tabular shrink-0 font-display text-[24px] leading-8 text-accent-text">{formatINR(t.amount_paise)}</span>
                  </div>
                  <div className="mt-3 grid divide-y divide-line border-y border-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                    <Side label={SOURCES[t.source]} name={<Link to={`/spending/${t.id}`} className="underline decoration-line-strong decoration-[1.5px] underline-offset-4">{t.merchant}</Link>} at={when(t)} />
                    {q.other && <Side {...q.other} />}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {q.yes ? (
                      <Button loading={busy === `${t.id}true`} disabled={Boolean(busy)} onClick={() => answer(t, true, q.did[0])}>
                        {q.yes}
                      </Button>
                    ) : (
                      <Button variant="secondary" to={`/spending/${t.id}/edit`}>
                        Fix it
                      </Button>
                    )}
                    <Button variant={q.yes ? 'secondary' : 'primary'} className={q.yes ? '' : 'order-first'} loading={busy === `${t.id}false`} disabled={Boolean(busy)} onClick={() => answer(t, false, q.did[1])}>
                      {q.no}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Content>
    </Page>
  );
}

function Side({ label, name, at }) {
  return (
    <div className="px-1 py-3.5 sm:px-4 sm:first:pl-1">
      <p className="text-[14px] leading-5 text-ink-2">{label}</p>
      <p className="text-[17px] leading-6 font-semibold break-words">{name}</p>
      <p className="text-[14px] leading-5 text-ink-2">{at}</p>
    </div>
  );
}
