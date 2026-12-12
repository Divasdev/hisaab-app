import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { gql } from '../../api';
import { GROUP_SCREEN } from '../../api/queries';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { useAuth } from '../../context/AuthContext';
import { kindById } from '../../lib/categories';
import { formatINR } from '../../lib/money';
import { listNames, peopleOf } from '../../lib/people';
import { Icon } from '../../components/Icon';
import { InviteCard } from '../../components/InviteCard';
import { Button } from '../../components/ui/Button';
import { BottomBar, Content, ErrorPage, LargeTitle, Page, TopBar } from '../../components/ui/Page';
import { Segmented } from '../../components/ui/Segmented';
import { Skeleton } from '../../components/ui/Skeleton';
import { ExpensesTab } from './ExpensesTab';
import { BalancesTab } from './BalancesTab';
import { ActivityTab } from './ActivityTab';

const TABS = [
  { value: 'expenses', label: 'Expenses' },
  { value: 'balances', label: 'Balances' },
  { value: 'activity', label: 'Activity' },
];

export default function GroupPage() {
  const { groupId } = useParams();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'expenses';
  // Header, members, expenses and payments come from one GraphQL query.
  const group = useApi(() => gql(GROUP_SCREEN, { id: Number(groupId) }), [groupId]);
  const g = group.data?.group;
  const people = useMemo(() => peopleOf(g), [g]);
  const meId = g?.my_member_id;
  useTitle(g?.name);

  if (group.error && !g) return <ErrorPage error={group.error} />;

  const kind = kindById(g?.kind);
  return (
    <Page>
      <TopBar title={g?.name} back="/" backLabel="Groups" />
      <Content>
        {!g ? (
          <HeaderSkeleton />
        ) : (
          <>
            <LargeTitle>{g.name}</LargeTitle>
            <div className="flex flex-wrap items-center justify-between gap-x-3 text-[15px] text-ink-2">
              <span>{kind.label} · {g.members.length} {g.members.length === 1 ? 'member' : 'members'}</span>
              <Link to={`/groups/${g.id}/members`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent-text hover:underline">
                <Icon name="userPlus" size={17} />
                Members and invite
              </Link>
            </div>
            <Summary g={g} />
            <JoinNudge g={g} />
          </>
        )}

        <Segmented
          className="mt-3 sm:mt-5"
          label="Group sections"
          idPrefix="group"
          options={TABS}
          value={tab}
          onChange={(t) => setParams(t === 'expenses' ? {} : { tab: t }, { replace: true })}
        />
        <div id="group-panel" role="tabpanel" aria-labelledby={`group-tab-${tab}`}>
          {tab === 'expenses' && <ExpensesTab groupId={groupId} expenses={g?.expenses} payments={g?.settlements} people={people} meId={meId} />}
          {tab === 'balances' && g && <BalancesTab group={g} people={people} meId={meId} />}
          {tab === 'activity' && <ActivityTab groupId={groupId} meId={user.id} />}
        </div>
      </Content>
      <BottomBar desktop={false}>
        <Button size="lg" full to={`/groups/${groupId}/add`} icon={<Icon name="plus" size={18} />}>
          Add expense
        </Button>
      </BottomBar>
    </Page>
  );
}

function Summary({ g }) {
  const b = g.my_balance_paise;
  const anyoneOwes = g.members.some((m) => m.balance_paise !== 0);
  const hasActivity = g.expenses.length > 0 || g.settlements.length > 0;
  return (
    <>
      {hasActivity && (
        <section aria-label="Your balance in this group" className="receipt-summary group-statement">
          <div className="group-figures">
            {b ? (
              <div className={b < 0 ? 'text-owe' : 'text-owed'}>
                <p>{b < 0 ? 'You owe' : 'You get back'}</p>
                <strong className="tabular">{formatINR(b)}</strong>
              </div>
            ) : (
              <p className="settled-label">{anyoneOwes ? 'You’re settled' : 'All settled up'}</p>
            )}
            <div>
              <p>Group spent</p>
              <strong className="tabular">{formatINR(g.total_spent_paise)}</strong>
            </div>
          </div>
          <div className={anyoneOwes ? 'group-actions' : 'max-lg:hidden'}>
            {anyoneOwes && (
              <Button size="sm" variant={b < 0 ? 'primary' : 'secondary'} to={`/groups/${g.id}/settle`}>
                {b > 0 ? 'See who owes you' : 'Settle up'}
              </Button>
            )}
            <Button variant={b < 0 ? 'secondary' : 'primary'} size="sm" to={`/groups/${g.id}/add`} icon={<Icon name="plus" size={15} />} className="max-lg:hidden">
              Add expense
            </Button>
          </div>
        </section>
      )}
      {!hasActivity && (
        <Button size="md" to={`/groups/${g.id}/add`} icon={<Icon name="plus" size={16} />} className="mt-3 max-lg:hidden">
          Add expense
        </Button>
      )}
    </>
  );
}

/** Shown while friends added by name haven't joined, or when you are alone in the group. */
function JoinNudge({ g }) {
  const waiting = g.members.filter((m) => !m.joined);
  const alone = g.members.length === 1;
  if (alone) {
    return (
      <div className="mt-6">
        <InviteCard groupId={g.id} groupName={g.name} isAdmin={g.my_role === 'admin'} headline="Invite your group" />
        <Button variant="quiet" size="sm" to={`/groups/${g.id}/members?add=1`} className="mt-2 -ml-3.5">
          Or add people by name
        </Button>
      </div>
    );
  }
  if (!waiting.length) return null;
  return (
    <p className="mt-3 text-[14px] leading-5 text-ink-2">
      {listNames(waiting)} {waiting.length === 1 ? "hasn't" : "haven't"} joined yet. You can already split with them.
    </p>
  );
}

function HeaderSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="mt-2 h-8 w-3/5" />
      <Skeleton className="mt-3 h-4 w-1/3" />
      <Skeleton className="mt-9 h-4 w-44" />
      <Skeleton className="mt-3 h-12 w-56" />
      <Skeleton className="mt-6 h-4 w-52" />
    </div>
  );
}
