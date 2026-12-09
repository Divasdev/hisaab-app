import { Link, useSearchParams } from 'react-router';
import { gql } from '../../api';
import { SPENDING_SCREEN } from '../../api/queries';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { useAuth } from '../../context/AuthContext';
import { dayLabel, monthLabel, shiftMonth, shortDay, thisMonth, timeAgo, todayISO } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { Icon } from '../../components/Icon';
import { MainTabs } from '../../components/MainTabs';
import { CategoryRing, DayBars, MonthBars } from '../../components/spend/charts';
import { LineRow } from '../../components/spend/LineRow';
import { Avatar } from '../../components/ui/Avatar';
import { ThemeSwitch } from '../../components/ui/ThemeSwitch';
import { Wordmark } from '../../components/ui/Brand';
import { Button, IconButton } from '../../components/ui/Button';
import { Card, List, Row, SectionHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { BottomBar, Content, ErrorPage, LargeTitle, Page, TopBar } from '../../components/ui/Page';
import { ListSkeleton, Skeleton } from '../../components/ui/Skeleton';

/** Your own money for one month: your payments, plus your share of group expenses. */
export default function SpendingPage() {
  useTitle('My spending');
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const now = thisMonth();
  const asked = params.get('month');
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked || '') && asked <= now ? asked : now;
  const go = (m) => m <= now && setParams(m === now ? {} : { month: m }, { replace: true });
  const screen = useApi(() => gql(SPENDING_SCREEN, { month }), [month]);
  if (screen.error && !screen.data) return <ErrorPage error={screen.error} />;
  const d = screen.data;
  const custom = d?.spend_categories;
  const never = d && d.spending.line_count === 0 && !d.spend_sources.last_import_at && d.spending.months.every((m) => !m.spent_paise && !m.income_paise);

  return (
    <Page>
      <TopBar
        title="My spending"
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
      <Content className="spending-page">
        <MainTabs />
        <div className="flex items-center justify-between gap-3 pt-5 lg:pt-2">
          <LargeTitle>{monthLabel(month)}</LargeTitle>
          <div className="flex items-center">
            {d && !never && (
              <div className="mr-2 flex gap-2 max-lg:hidden">
                <Button size="sm" className="h-11" to="/spending/import">
                  Import messages
                </Button>
                <Button size="sm" variant="secondary" className="h-11" to="/spending/new" aria-label="Add a payment by hand">
                  Add
                </Button>
              </div>
            )}
            <IconButton label="Month before" onClick={() => go(shiftMonth(month, -1))}>
              <Icon name="chevronLeft" size={20} />
            </IconButton>
            <IconButton label="Month after" disabled={month === now} className="disabled:opacity-30" onClick={() => go(shiftMonth(month, 1))}>
              <Icon name="chevronRight" size={20} />
            </IconButton>
          </div>
        </div>

        {!d ? (
          <Loading />
        ) : never ? (
          <FirstTime />
        ) : (
          <>
            <div className="spending-overview">
              <Total s={d.spending} month={month} now={now} />
              {d.spending.spent_paise > 0 && (
                <section className="spending-chart" aria-labelledby="days-h">
                  <h2 id="days-h">Day by day</h2>
                  <DayBars key={month} days={d.spending.days} today={todayISO()} />
                </section>
              )}
            </div>
            {d.review_queue.length > 0 && (
              <Card className="mt-7">
                <p className="text-[16px] leading-snug font-semibold">
                  {d.review_queue.length} {d.review_queue.length === 1 ? 'payment needs' : 'payments need'} a look
                </p>
                <p className="mt-1 text-[15px] leading-snug text-ink-2">They may be the same as something already here. They are not counted until you answer.</p>
                <Button variant="secondary" size="sm" className="mt-3.5" to="/spending/review">
                  Look at {d.review_queue.length === 1 ? 'it' : 'them'}
                </Button>
              </Card>
            )}
            {d.spend_sources.gmail?.status === 'needs_reconnect' && (
              <Card className="mt-7">
                <p className="text-[16px] leading-snug font-semibold">Gmail stopped</p>
                <p className="mt-1 text-[15px] text-ink-2">Google needs you to connect again. Nothing was lost.</p>
                <Button variant="secondary" size="sm" className="mt-3.5" to="/spending/sources">
                  Connect again
                </Button>
              </Card>
            )}

            {d.spending.spent_paise === 0 && (
              <p className="mt-8 border-y border-line py-6 text-[16px] text-ink-2">
                {d.spending.line_count ? 'Nothing here is counted as spending.' : `Nothing in ${monthLabel(month)} yet.`}
              </p>
            )}

            {d.spending.recent.length > 0 && (
              <section aria-labelledby="recent-h">
                <SectionHeader
                  id="recent-h"
                  title="Latest"
                  action={
                    <Button variant="quiet" size="sm" to={`/spending/all?month=${month}`} className="-mr-3.5 h-11">
                      See all {d.spending.line_count}
                    </Button>
                  }
                />
                <List>
                  {d.spending.recent.map((l) => (
                    <LineRow key={l.key} line={l} custom={custom} date={dayLabel(l.date)} />
                  ))}
                </List>
              </section>
            )}

            <details className="group mt-8 border-y border-line">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-1 py-2 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                <span className="flex-1 pt-0.5 text-[16px] font-semibold">More spending insights</span>
                <Icon name="chevronDown" size={18} className="shrink-0 text-ink-3 transition-transform duration-150 group-open:rotate-180" />
              </summary>
              <div className="pb-5">
                {d.spending.spent_paise > 0 && (
                  <>
                    <section aria-labelledby="cat-h">
                      <SectionHeader id="cat-h" title="Where it went" />
                      <CategoryRing key={month} rows={d.spending.by_category} total={d.spending.spent_paise} custom={custom} month={month} />
                    </section>
                    {d.spending.by_merchant.length > 0 && <Shops rows={d.spending.by_merchant} month={month} />}
                  </>
                )}
                <section aria-labelledby="months-h">
                  <SectionHeader id="months-h" title="Six months" />
                  <MonthBars months={d.spending.months} current={month} onPick={go} />
                </section>
                {month === now && d.subscriptions.length > 0 && <Monthly list={d.subscriptions} />}
              </div>
            </details>

            <p className="pt-6 text-[14px] text-ink-2">
              {d.spend_sources.last_import_at ? `Last import ${timeAgo(d.spend_sources.last_import_at)}. ` : ''}
              <Link to="/spending/sources" className="inline-block py-2 font-semibold text-accent-text underline decoration-[1.5px]">
                Messages, Gmail and your data
              </Link>
            </p>
          </>
        )}
      </Content>
      {d && !never && (
        <BottomBar desktop={false}>
          <div className="flex gap-2">
            <Button size="lg" className="min-w-0 flex-1" to="/spending/import">
              Import messages
            </Button>
            <Button size="lg" variant="secondary" to="/spending/new" icon={<Icon name="plus" size={18} />} aria-label="Add a payment by hand">
              Add
            </Button>
          </div>
        </BottomBar>
      )}
    </Page>
  );
}

/** The month's total, then one sentence each: compared with last month, and against what came in. */
function Total({ s, month, now }) {
  const isNow = month === now;
  const before = isNow ? s.previous_to_date_paise : s.previous_paise;
  const prev = monthLabel(shiftMonth(month, -1));
  const diff = s.spent_paise - before;
  const left = s.income_paise - s.spent_paise;
  return (
    <section aria-label="Total spent" className="receipt-summary">
      <p className="text-[16px] leading-[22px] font-semibold text-ink-2">You spent</p>
      <p className="tabular mt-1.5 font-display text-[44px] leading-[1.15] break-words text-accent-text min-[380px]:text-[52px]">
        {formatINR(s.spent_paise)}
      </p>
      <p className="mt-2 text-[14px] leading-5 text-ink-2">Your payments, plus your share of group expenses.</p>
      <div className="mt-5 space-y-0.5 text-[15px] leading-6 text-ink-2">
        {before > 0 && (
          <p>
            {diff === 0 ? (
              `The same as ${isNow ? `at this point in ${prev}` : prev}`
            ) : (
              <>
                <b className="tabular font-semibold text-ink">{formatINR(Math.abs(diff))}</b> {diff > 0 ? 'more' : 'less'} than {isNow ? `at this point in ${prev}` : prev}
              </>
            )}
          </p>
        )}
        {s.group_share_paise > 0 && (
          <p>
            <b className="tabular font-semibold text-ink">{formatINR(s.group_share_paise)}</b> of it is your share of group expenses
          </p>
        )}
        {s.income_paise > 0 && (
          <p>
            <b className="tabular font-semibold text-owed">{formatINR(s.income_paise)}</b> came in, so you {left >= 0 ? 'have' : 'are'}{' '}
            <b className="tabular font-semibold text-ink">{formatINR(Math.abs(left))}</b> {left >= 0 ? 'left' : 'over'}
          </p>
        )}
      </div>
    </section>
  );
}

function Shops({ rows, month }) {
  const top = rows[0].total_paise;
  return (
    <section aria-labelledby="shops-h">
      <SectionHeader id="shops-h" title="Who you paid most" />
      <ul className="divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <li key={r.key}>
            <Link to={`/spending/all?month=${month}&q=${encodeURIComponent(r.key)}`} className="block px-1 py-3 hover:bg-surface-2 active:bg-sunken">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[16px] font-semibold">
                  {r.key} <span className="text-[14px] font-normal text-ink-2">· {r.count === 1 ? 'once' : `${r.count} times`}</span>
                </span>
                <span className="tabular shrink-0 text-[16px] font-semibold">{formatINR(r.total_paise, { exact: true })}</span>
              </span>
              <span aria-hidden="true" className="mt-2 block h-1.5 rounded-sm bg-sunken">
                <span className="block h-full rounded-sm bg-accent-text" style={{ width: `${Math.max(1, (r.total_paise / top) * 100)}%` }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Same shop, same amount, a month apart: shown with the day it is expected next. */
function Monthly({ list }) {
  const total = list.reduce((t, x) => t + x.amount_paise, 0);
  return (
    <section aria-labelledby="monthly-h">
      <SectionHeader id="monthly-h" title="Comes every month" />
      <p className="-mt-1 pb-3 text-[15px] text-ink-2">
        <b className="tabular font-semibold text-ink">{formatINR(total)}</b> a month in all
      </p>
      <List>
        {list.map((x) => (
          <Row
            key={x.merchant}
            title={x.merchant}
            subtitle={`Expected ${shortDay(x.next_on)} · paid ${x.times} times`}
            trailing={<span className="tabular shrink-0 text-[17px] font-bold">{formatINR(x.amount_paise, { exact: true })}</span>}
          />
        ))}
      </List>
    </section>
  );
}

function FirstTime() {
  return (
    <>
      <EmptyState
        title="Track spending without typing it in"
        className="mt-6"
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="lg" to="/spending/import">
              Import bank messages
            </Button>
            <Button size="lg" variant="secondary" to="/spending/sources">
              Connect Gmail
            </Button>
          </div>
        }
      >
        Paste the messages your bank already sends you. Hisaab Karo finds the payments, skips the OTPs and offers, and adds it all up.
      </EmptyState>
      <section aria-labelledby="how-h" className="pt-8">
        <h2 id="how-h" className="text-[15px] font-semibold text-ink-2">
          What it does
        </h2>
        <ol className="mt-2 space-y-3 text-[16px] leading-6">
          {['Reads each message once, keeps the amount, shop and date, and throws the message away.', 'Spots when a message and an email are the same payment, and asks you when it is not sure.', 'Lets you split any payment with a group in one tap. Then only your share counts.'].map((step, i) => (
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
  );
}

function Loading() {
  return (
    <div className="mt-6 space-y-3" aria-busy="true">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-12 w-60" />
      <Skeleton className="h-4 w-64" />
      <Skeleton className="mt-8 h-36 w-full" />
      <ListSkeleton rows={4} className="mt-8" />
    </div>
  );
}
