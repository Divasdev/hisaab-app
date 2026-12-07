import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, gql } from '../../api';
import { TRANSACTION_SCREEN } from '../../api/queries';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../lib/cn';
import { clock, dayLabel } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { prefersReducedMotion } from '../../lib/spring';
import { METHODS, SOURCES, spendLabel } from '../../lib/spendCategories';
import { Icon } from '../../components/Icon';
import { GroupRow } from '../../components/GroupRow';
import { CategoryChips } from '../../components/spend/CategoryChips';
import { Button } from '../../components/ui/Button';
import { Card, List, SectionHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Content, ErrorPage, LargeTitle, Page, TopBar } from '../../components/ui/Page';
import { Sheet } from '../../components/ui/Sheet';
import { ListSkeleton, Skeleton } from '../../components/ui/Skeleton';

const WHY = { you: 'You picked this.', shop: 'Picked from the shop.', word: 'Picked from a word in the name.', none: 'Hisaab Karo was not sure. Pick one.' };
const when = (t) => `${dayLabel(t.date)}${t.has_time ? `, ${clock(t.happened_at)}` : ''}`;

export default function TransactionPage() {
  const { paymentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const screen = useApi(() => gql(TRANSACTION_SCREEN, { id: Number(paymentId) }), [paymentId]);
  const [splitting, setSplitting] = useState(false);
  const [remember, setRemember] = useState(null); // the category just picked, offered as a rule
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = screen.data?.transaction;
  const custom = screen.data?.spend_categories || [];
  useTitle(t?.merchant || 'Payment');

  if (screen.error && !t) return <ErrorPage error={screen.error} back="/spending" />;
  if (!t)
    return (
      <Page>
        <TopBar back="/spending" backLabel="Spending" />
        <Content>
          <Skeleton className="h-9 w-48" />
          <Skeleton className="mt-6 h-12 w-40" />
          <ListSkeleton rows={4} className="mt-8" />
        </Content>
      </Page>
    );

  const run = async (fn, done) => {
    setBusy(true);
    try {
      const r = await fn();
      done?.(r);
    } catch (err) {
      toast(err.detail || err.message);
    } finally {
      setBusy(false);
    }
  };
  const month = t.date.slice(0, 7);
  const credit = t.direction === 'credit';
  const linked = t.linked_expense || t.linked_settlement;

  const pick = (category) => {
    if (category === t.category) return;
    const before = t.category;
    run(
      () => api.setCategory(t.id, { category, remember: false }),
      () => {
        setRemember(category);
        toast(`Moved to ${spendLabel(category, custom)}`, { action: { label: 'Undo', onClick: () => (setRemember(null), api.setCategory(t.id, { category: before, remember: false })) } });
      },
    );
  };

  async function remove() {
    setBusy(true);
    try {
      await api.deleteTransaction(t.id);
      setDeleted(true);
      await new Promise((r) => setTimeout(r, prefersReducedMotion() ? 0 : 420));
      navigate(`/spending?month=${month}`, { replace: true });
      toast(`Deleted ${t.merchant}`, { action: { label: 'Undo', onClick: () => api.restoreTransaction(t.id) } });
    } catch (err) {
      toast(err.detail || err.message);
      setBusy(false);
    }
  }

  const facts = [
    ['Paid with', [METHODS[t.payment_method], t.account_tail && `ending ${t.account_tail}`].filter(Boolean).join(', ')],
    ['Bank reference', t.reference_id],
    ['Order number', t.order_id || t.seen_in.find((x) => x.order_id)?.order_id],
    ['Note', t.note],
    ['Added', `${SOURCES[t.source]}, ${dayLabel(t.created_at.slice(0, 10))}`],
  ].filter(([, v]) => v);

  return (
    <Page>
      <TopBar
        back={`/spending?month=${month}`}
        backLabel="Spending"
        title={t.merchant}
        right={
          <Button variant="secondary" size="sm" to={`/spending/${t.id}/edit`} icon={<Icon name="pencil" size={15} />}>
            Edit
          </Button>
        }
      />
      <Content>
        <LargeTitle className={cn('break-words', deleted && 'struck text-ink-2')}>{t.merchant}</LargeTitle>
        <section aria-label="Amount" className="mt-5">
          {credit && <p className="text-[16px] font-semibold text-owed">Came in</p>}
          <p className="tabular font-display text-[44px] leading-[1.15] break-words text-accent-text min-[380px]:text-[52px]">
            <span className={cn('relative inline-block double-underline', deleted && 'strike-draw')}>{formatINR(t.amount_paise)}</span>
          </p>
          <p className="mt-4 text-[16px] leading-6 text-ink-2">{when(t)}</p>
        </section>

        {t.status === 'review' && (
          <Card className="mt-7">
            <p className="text-[16px] font-semibold">This one needs a look</p>
            <p className="mt-1 text-[15px] text-ink-2">It is not counted until you answer.</p>
            <Button size="sm" className="mt-3.5 h-11" to="/spending/review">
              Look at it
            </Button>
          </Card>
        )}

        {t.linked_expense && (
          <Card className="mt-7">
            <p className="text-[16px] leading-snug">
              Split as{' '}
              <Link to={`/groups/${t.linked_expense.group_id}/expenses/${t.linked_expense.id}`} className="font-semibold text-accent-text underline decoration-[1.5px]">
                {t.linked_expense.description}
              </Link>{' '}
              in {t.linked_expense.group.name}
            </p>
            <p className="mt-1 text-[15px] leading-snug text-ink-2">Your spending counts only your share, so this payment is not counted again.</p>
            <Unlink busy={busy} onClick={() => run(() => api.unlinkTransaction(t.id), () => toast('Counted as its own payment now'))} />
          </Card>
        )}
        {t.linked_settlement && (
          <Card className="mt-7">
            <p className="text-[16px] leading-snug font-semibold">This was settling up with a group</p>
            <p className="mt-1 text-[15px] leading-snug text-ink-2">The expenses behind it are already counted, so this is not counted again.</p>
            <Unlink busy={busy} onClick={() => run(() => api.unlinkTransaction(t.id), () => toast('Counted as its own payment now'))} />
          </Card>
        )}

        {!credit && !linked && t.status === 'ok' && (
          <Button variant="secondary" full className="mt-7" onClick={() => setSplitting(true)}>
            Split this with a group
          </Button>
        )}

        {!credit && (
          <section aria-labelledby="cat-h">
            <SectionHeader id="cat-h" title="Category" />
            <p className="-mt-1 pb-3 text-[15px] text-ink-2">{WHY[t.category_by]}</p>
            <CategoryChips value={t.category} custom={custom} onPick={pick} labelledBy="cat-h" disabled={busy} />
            {remember && remember === t.category && (
              <Card className="mt-5">
                <p className="text-[16px] leading-snug">
                  Use <b className="font-semibold">{spendLabel(remember, custom)}</b> for {t.merchant} from now on?
                </p>
                <div className="mt-3.5 flex gap-2">
                  <Button size="sm" className="h-11" loading={busy} onClick={() => run(() => api.setCategory(t.id, { category: remember, remember: true }), () => (setRemember(null), toast(`${t.merchant} will be ${spendLabel(remember, custom)} from now on`)))}>
                    Yes, remember
                  </Button>
                  <Button size="sm" variant="ghost" className="h-11" onClick={() => setRemember(null)}>
                    Just this one
                  </Button>
                </div>
              </Card>
            )}
          </section>
        )}

        <SectionHeader title="Details" />
        <dl className="divide-y divide-line border-y border-line">
          {facts.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 px-1 py-3">
              <dt className="shrink-0 text-[15px] text-ink-2">{k}</dt>
              <dd className="min-w-0 text-right text-[16px] font-semibold break-words">{v}</dd>
            </div>
          ))}
        </dl>
        {t.same_shop_count > 0 && (
          <Link to={`/spending/all?q=${encodeURIComponent(t.merchant)}`} className="inline-flex min-h-11 items-center pt-2 text-[15px] font-semibold text-accent-text underline decoration-[1.5px] underline-offset-4">
            {t.same_shop_count} more {t.same_shop_count === 1 ? 'payment' : 'payments'} to {t.merchant}
          </Link>
        )}

        {t.seen_in.length > 0 && (
          <section aria-labelledby="seen-h">
            <SectionHeader id="seen-h" title="Also seen in" />
            <p className="-mt-1 pb-3 text-[15px] text-ink-2">The same payment, found twice and counted once.</p>
            <List>
              {t.seen_in.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 py-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold">{SOURCES[x.source]}</span>
                    <span className="block text-[14px] text-ink-2">
                      {x.merchant}, {when(x)}
                    </span>
                  </span>
                  <Button variant="quiet" size="sm" className="h-11" disabled={busy} onClick={() => run(() => api.reopenReview(x.id), () => toast('Now two payments', { action: { label: 'Undo', onClick: () => api.joinTransactions(x.id, { into_id: t.id }) } }))}>
                    Not the same
                  </Button>
                </li>
              ))}
            </List>
          </section>
        )}

        {!linked && t.status === 'ok' && (
          <>
            <SectionHeader title="In your totals" />
            <label className="flex min-h-14 cursor-pointer items-center gap-4 border-y border-line px-1 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">{credit ? 'Count as money in' : 'Count as spending'}</span>
                <span className="block text-[14px] leading-5 text-ink-2">Turn off for money moved between your own accounts.</span>
              </span>
              <input type="checkbox" checked={t.counted} disabled={busy} onChange={(e) => run(() => api.setCounted(t.id, e.target.checked))} className="size-6 shrink-0 accent-accent" />
            </label>
          </>
        )}

        <Button variant="danger" className="mt-16" loading={busy && deleted} disabled={busy} icon={<Icon name="trash" size={18} />} onClick={remove}>
          Delete payment
        </Button>
        {t.source !== 'manual' && <p className="mt-3 text-[14px] text-ink-2">It will not come back the next time you import.</p>}
      </Content>

      <Sheet open={splitting} onClose={() => setSplitting(false)} title="Split with which group?" description={`${t.merchant}, ${formatINR(t.amount_paise)}`}>
        {screen.data.groups.length ? (
          <List>
            {screen.data.groups.map((g) => (
              <GroupRow key={g.id} group={g} onClick={() => navigate(`/groups/${g.id}/add?payment=${t.id}`)} />
            ))}
          </List>
        ) : (
          <EmptyState title="No groups yet" action={<Button to="/groups/new">Create a group</Button>}>
            Make a group first, then split this with it.
          </EmptyState>
        )}
      </Sheet>
    </Page>
  );
}

function Unlink({ onClick, busy }) {
  return (
    <Button variant="quiet" size="sm" className="mt-2 -ml-3.5 h-11" disabled={busy} onClick={onClick}>
      This is not the same payment
    </Button>
  );
}
