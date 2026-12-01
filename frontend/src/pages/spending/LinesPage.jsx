import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { gql } from '../../api';
import { SPEND_LINES } from '../../api/queries';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { cn } from '../../lib/cn';
import { dayLabel, monthLabel } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { SOURCES, SPEND_CATEGORIES, INCOME, spendLabel } from '../../lib/spendCategories';
import { Icon } from '../../components/Icon';
import { LineRow } from '../../components/spend/LineRow';
import { Button } from '../../components/ui/Button';
import { List } from '../../components/ui/Card';
import { inputClass } from '../../components/ui/Field';
import { Content, ErrorPage, LargeTitle, Page, TopBar } from '../../components/ui/Page';
import { ListSkeleton } from '../../components/ui/Skeleton';

/** Every line of your spending, by day, with search and filters. Filters live in the address, so Back works. */
export default function LinesPage() {
  const [params, setParams] = useSearchParams();
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get('month') || '') ? params.get('month') : null;
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const source = params.get('source') in SOURCES ? params.get('source') : '';
  const [text, setText] = useState(q);
  useTitle(month ? `Spending in ${monthLabel(month)}` : 'All spending');

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  // Search a moment after typing stops, not on every letter.
  useEffect(() => {
    if (text === q) return;
    const t = setTimeout(() => set('q', text), 250);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const screen = useApi(() => gql(SPEND_LINES, { month, q: q || null, category: category || null, source: source || null }), [month, q, category, source]);
  if (screen.error && !screen.data) return <ErrorPage error={screen.error} back="/spending" />;
  const lines = screen.data?.spend_lines;
  const custom = screen.data?.spend_categories || [];
  const filtered = Boolean(q || category || source);
  const spent = lines?.filter((l) => l.counted && l.direction === 'debit').reduce((t, l) => t + l.amount_paise, 0);

  const days = [];
  for (const l of lines || []) {
    const last = days.at(-1);
    if (last?.date === l.date) last.lines.push(l);
    else days.push({ date: l.date, lines: [l] });
  }

  return (
    <Page>
      <TopBar back={month ? `/spending?month=${month}` : '/spending'} backLabel="Spending" title={month ? monthLabel(month) : 'All spending'} />
      <Content>
        <LargeTitle>{month ? monthLabel(month) : 'All spending'}</LargeTitle>
        <div className="relative mt-4">
          <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search a shop, group or amount" aria-label="Search spending" className={cn(inputClass, 'pl-11 [&::-webkit-search-cancel-button]:hidden', text && 'pr-12')} />
          {text && (
            <button type="button" aria-label="Clear search" onClick={() => setText('')} className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-ink-2 hover:text-ink">
              <Icon name="x" size={16} />
            </button>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Select label="Category" value={category} onChange={(v) => set('category', v)} all="All categories" options={[...SPEND_CATEGORIES, ...custom, INCOME].map((c) => [c.id, c.label])} />
          <Select label="Where it came from" value={source} onChange={(v) => set('source', v)} all="All sources" options={Object.entries(SOURCES)} />
        </div>

        {!lines ? (
          <ListSkeleton rows={6} className="mt-6" />
        ) : lines.length === 0 ? (
          <div className="pt-8">
            <p className="text-[17px] leading-6 font-semibold">{filtered ? 'Nothing matches' : 'Nothing here yet'}</p>
            <p className="mt-1 text-[15px] text-ink-2">{filtered ? 'Try fewer filters, or another word.' : 'Import your bank messages, or add a payment by hand.'}</p>
            {filtered && (
              <Button
                variant="secondary"
                size="sm"
                className="mt-4 h-11"
                onClick={() => {
                  setText('');
                  setParams(month ? { month } : {}, { replace: true });
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <>
            <p className="pt-4 text-[15px] text-ink-2" role="status">
              {lines.length === 300 ? 'First 300' : lines.length} {lines.length === 1 ? 'line' : 'lines'}
              {category ? ` in ${spendLabel(category, custom)}` : ''} · <b className="tabular font-semibold text-ink">{formatINR(spent)}</b> spent
            </p>
            {days.map((d) => (
              <section key={d.date} aria-label={dayLabel(d.date)}>
                <h3 className="px-1 pt-6 pb-2 text-[14px] leading-5 font-semibold text-ink-2">{dayLabel(d.date)}</h3>
                <List>
                  {d.lines.map((l) => (
                    <LineRow key={l.key} line={l} custom={custom} />
                  ))}
                </List>
              </section>
            ))}
          </>
        )}
      </Content>
    </Page>
  );
}

function Select({ label, value, onChange, all, options }) {
  return (
    <div className="relative">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputClass, 'appearance-none truncate pr-9 text-[15px]', value && 'border-accent-text font-semibold')}>
        <option value="">{all}</option>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </div>
  );
}
