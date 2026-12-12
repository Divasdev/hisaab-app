import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, gql } from '../api';
import { HOME_SCREEN, HOME_SPENDING } from '../api/queries';
import { useApi } from '../hooks/useApi';
import { useTitle } from '../hooks/useTitle';
import { useAuth } from '../context/AuthContext';
import { monthLabel, thisMonth } from '../lib/dates';
import { SPENDING } from '../lib/features';
import { formatINR } from '../lib/money';
import { useToast } from '../context/ToastContext';
import { Icon } from '../components/Icon';
import { ActivityItem } from '../components/ActivityItem';
import { GroupRow } from '../components/GroupRow';
import { MainTabs } from '../components/MainTabs';
import { Avatar } from '../components/ui/Avatar';
import { ThemeSwitch } from '../components/ui/ThemeSwitch';
import { Wordmark } from '../components/ui/Brand';
import { Button } from '../components/ui/Button';
import { Card, List, Row, SectionHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { BottomBar, Content, LargeTitle, Page, TopBar } from '../components/ui/Page';
import { Sheet } from '../components/ui/Sheet';
import { ListSkeleton, Skeleton } from '../components/ui/Skeleton';

export default function HomePage() {
  useTitle('Groups');
  const { user } = useAuth();
  const navigate = useNavigate();
  // One GraphQL query gives this screen everything it shows.
  const home = useApi(() => gql(HOME_SCREEN), []);
  const [picker, setPicker] = useState({ open: false, mode: 'add' });
  const openPicker = (mode) => setPicker({ open: true, mode });
  const list = home.data?.groups;
  const none = list && list.length === 0;

  // The most common job is adding an expense, so that is the big bottom button.
  function addExpense() {
    if (!list?.length) return navigate('/groups/new');
    if (list.length === 1) return navigate(`/groups/${list[0].id}/add`);
    openPicker('add');
  }

  if (home.error && !list) {
    return (
      <Page>
        <Content>
          <MainTabs />
          <EmptyState title="Couldn’t load your groups" action={<Button onClick={home.reload}>Try again</Button>}>
            {home.error.detail || home.error.message}
          </EmptyState>
        </Content>
      </Page>
    );
  }

  return (
    <Page className="home-page">
      <TopBar
        left={
          <Link to="/" className="rounded-md px-2 pt-1 lg:hidden">
            <Wordmark />
          </Link>
        }
        right={
          <div className="flex items-center gap-1 lg:hidden">
            <ThemeSwitch compact />
            <Link to="/account" aria-label="Account" className="rounded-lg">
              <Avatar user={user} size="md" me />
            </Link>
          </div>
        }
      />
      <Content className="overview-page">
        <MainTabs />
        <div className="overview-title flex items-center justify-between gap-4">
          <LargeTitle>Your <em>hisaab</em></LargeTitle>
          {!none && (
            <Button className="mb-1 max-lg:hidden" icon={<Icon name="plus" size={16} />} onClick={addExpense} disabled={!list}>
              Add expense
            </Button>
          )}
        </div>

        {!none && <Overall data={home.data?.my_balance} groups={list} onPick={openPicker} />}
        <PendingInvites invites={home.data?.my_invites} />

        {none ? (
          <>
            <EmptyState
              title="No groups yet"
              className="mt-8"
              action={
                <Button size="lg" to="/groups/new" icon={<Icon name="plus" size={18} />}>
                  Create a group
                </Button>
              }
            >
              Make one for your hostel room, your flat or your next trip.
            </EmptyState>
            {/* The order matters here, so the steps are numbered. */}
            <section aria-labelledby="how-h" className="pt-8">
              <h2 id="how-h" className="text-[15px] font-semibold text-ink-2">
                How it works
              </h2>
              <ol className="mt-2 space-y-3 text-[16px] leading-6">
                {[
                  'Make a group and add your friends by name. They can join later.',
                  'Add an expense each time someone pays for something.',
                  'Settle up. Hisaab Karo opens your UPI app with the exact amount filled in.',
                ].map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span aria-hidden="true" className="w-4 shrink-0 font-display text-[17px] text-accent-text">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        ) : (
          <div className="overview-ledgers">
            <section aria-labelledby="groups-h">
              <SectionHeader
                id="groups-h"
                title="Groups"
                action={
                  <Button className="lg:hidden" variant="secondary" size="sm" to="/groups/new" icon={<Icon name="plus" size={15} />}>
                    New group
                  </Button>
                }
              />
              {!list ? (
                <ListSkeleton rows={3} />
              ) : (
                <List>
                  {list.map((g) => (
                    <GroupRow key={g.id} group={g} to={`/groups/${g.id}`} />
                  ))}
                </List>
              )}
            </section>
            <section aria-labelledby="recent-h">
              <SectionHeader id="recent-h" title="Recent activity" />
              {!home.data ? (
                <ListSkeleton rows={5} />
              ) : home.data.recent_activity.length ? (
                <List>
                  {home.data.recent_activity.map((a) => (
                    <ActivityItem key={a.id} item={a} meId={user.id} showGroup />
                  ))}
                </List>
              ) : (
                <p className="text-ink-2">New expenses and payments will appear here.</p>
              )}
            </section>
          </div>
        )}
        {SPENDING && home.data && <SpendingLine />}
      </Content>

      {!none && (
        <BottomBar desktop={false}>
          <Button size="lg" full icon={<Icon name="plus" size={18} />} onClick={addExpense} disabled={!list}>
            Add expense
          </Button>
        </BottomBar>
      )}

      <GroupPicker {...picker} groups={list || []} onClose={() => setPicker({ ...picker, open: false })} />
    </Page>
  );
}

/** One quiet line that leads to your own spending. Groups stay the main thing on this screen. */
function SpendingLine() {
  const { data } = useApi(() => gql(HOME_SPENDING, { month: thisMonth() }), []);
  if (!data) return null;
  const spent = data.spending.spent_paise;
  const review = data.review_queue.length;
  return (
    <List className="mt-8">
      <Row
        to="/spending"
        chevron
        title={
          <>
            You spent <span className="tabular">{formatINR(spent)}</span> in {monthLabel(thisMonth())}
          </>
        }
        subtitle={review ? `${review} ${review === 1 ? 'payment needs' : 'payments need'} a look` : 'Your payments and your share of group expenses'}
      />
    </List>
  );
}

/** Someone added you to a group using your email: join it, or say "Not me". */
function PendingInvites({ invites }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  if (!invites?.length) return null;

  async function answer(inv, accept) {
    setBusy(`${inv.member_id}-${accept}`);
    try {
      if (accept) {
        const { group_id } = await api.acceptInvite(inv.member_id);
        toast(`You joined ${inv.group.name}`);
        navigate(`/groups/${group_id}`);
      } else {
        await api.declineInvite(inv.member_id);
        toast('Invite removed');
      }
    } catch (err) {
      toast(err.detail || err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-label="Invites" className="mt-5 space-y-3">
      {invites.map((inv) => (
        <Card key={inv.member_id} className="invitation-strip">
          <div className="min-w-0 break-words">
            <p className="text-[16px] leading-snug">
              <b className="font-semibold">{inv.added_by.name.split(' ')[0]}</b> added you to <b className="font-semibold">{inv.group.name}</b>
            </p>
            <p className="mt-0.5 text-[14px] text-ink-2">
              as “{inv.name}” · {inv.group.member_count} people
            </p>
          </div>
          <div className="invite-actions">
            <Button size="sm" loading={busy === `${inv.member_id}-true`} disabled={Boolean(busy)} onClick={() => answer(inv, true)}>
              Join
            </Button>
            <Button size="sm" variant="secondary" loading={busy === `${inv.member_id}-false`} disabled={Boolean(busy)} onClick={() => answer(inv, false)}>
              Not me
            </Button>
          </div>
        </Card>
      ))}
    </section>
  );
}

function GroupPicker({ open, mode, groups, onClose }) {
  const adding = mode === 'add';
  const paying = mode === 'pay';
  const visible = adding ? groups : groups.filter((g) => paying ? g.my_balance_paise < 0 : g.my_balance_paise > 0);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={adding ? 'Add an expense to…' : paying ? 'Groups you owe' : 'Money coming back'}
      description={adding ? 'Pick the group it belongs to.' : paying ? 'Choose a group to see who to pay.' : 'Choose a group to see who owes you.'}
    >
      <List>
        {visible.map((g) => (
          <GroupRow key={g.id} group={g} to={`/groups/${g.id}/${adding ? 'add' : 'settle'}`} />
        ))}
      </List>
    </Sheet>
  );
}

/** The net figure is for comparison. Each direction has its own set of payments. */
function Overall({ data, groups, onPick }) {
  if (!data) {
    return <Skeleton className="mt-5 h-40 w-full" />;
  }
  if (!data.i_owe_paise && !data.owed_to_me_paise) {
    if (!groups.some((g) => g.total_spent_paise)) return null;
    return (
      <section aria-label="Overall balance" className="settled-statement">
        <Icon name="check" size={24} />
        <h2>You’re all settled up</h2>
      </section>
    );
  }

  const signedNet = data.net_paise < 0 ? '−' : data.net_paise > 0 ? '+' : '';
  const owed = formatINR(data.i_owe_paise);
  const incoming = formatINR(data.owed_to_me_paise);
  const longest = Math.max(owed.length, incoming.length);
  return (
    <section aria-label="Overall balance" className="overall-statement">
      <div className="balance-sides" style={{ '--digits': longest }} data-long={longest > 12}>
        <BalanceSide label="You owe" amount={owed} count={data.groups_owe} onClick={() => onPick('pay')} />
        <BalanceSide label="You get back" amount={incoming} count={data.groups_owed} onClick={() => onPick('receive')} />
      </div>
      <div className="net-line">
        <span>Net balance</span>
        <strong className="tabular">{signedNet}{formatINR(data.net_paise)}</strong>
      </div>
    </section>
  );
}

function BalanceSide({ label, amount, count, onClick }) {
  return (
    <button
      type="button"
      className="balance-side"
      disabled={!count}
      onClick={onClick}
      aria-haspopup={count ? 'dialog' : undefined}
    >
      <span className="balance-label">{label}</span>
      <strong className="tabular">{amount}</strong>
      <span className="balance-link">
        {count ? `${count} ${count === 1 ? 'group' : 'groups'}` : 'All clear'}
        {count > 0 && <Icon name="chevronRight" size={13} />}
      </span>
    </button>
  );
}
