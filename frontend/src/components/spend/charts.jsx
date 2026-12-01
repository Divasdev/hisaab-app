// Small charts for the spending screen. One pen: ballpoint blue marks what you are looking at,
// grey is everything else. Every number in a chart can also be read as text next to it.
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/cn';
import { dayLabel, monthLabel, monthShort, shortDay } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { spendLabel } from '../../lib/spendCategories';

/** Arrow keys move along the bars; only one bar is a tab stop. */
function useRoving(count, start, onMove) {
  const refs = useRef([]);
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(count - 1, start + step));
    onMove(next);
    refs.current[next]?.focus();
  };
  return { refs, onKeyDown };
}

/** A round number above the tallest bar, for the one gridline: 1,240 -> 2,000. */
function niceTop(paise) {
  const rupees = Math.max(1, paise / 100);
  const unit = 10 ** Math.floor(Math.log10(rupees));
  return [1, 2, 5, 10].map((m) => m * unit).find((v) => v >= rupees) * 100;
}

/** Spending per day. Hover, tap or use the arrow keys to read a day. */
export function DayBars({ days, today }) {
  const past = days.filter((d) => d.date <= today);
  const high = past.reduce((a, b) => (b.spent_paise > a.spent_paise ? b : a), past[0] || days[0]);
  const [picked, setPicked] = useState(null);
  const index = picked ?? days.indexOf(high);
  const { refs, onKeyDown } = useRoving(Math.max(1, past.length), index, setPicked);
  const top = niceTop(high?.spent_paise || 0);
  const day = days[index];
  return (
    <div>
      <p className="text-[15px] leading-6 text-ink-2" aria-live="polite">
        <b className="tabular text-[17px] font-semibold text-ink">{formatINR(day.spent_paise)}</b> {/^(Today|Yesterday)$/.test(dayLabel(day.date)) ? dayLabel(day.date).toLowerCase() : `on ${dayLabel(day.date)}`}
        {picked === null && ', your highest day'}
      </p>
      <div className="mt-3 flex gap-2">
        <div aria-hidden="true" className="flex h-32 w-auto flex-col justify-between text-right text-[12px] leading-none text-ink-2">
          <span className="tabular">{formatINR(top)}</span>
          <span>₹0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex h-32 items-end border-t border-b border-line" role="group" aria-label="Spending each day" onKeyDown={onKeyDown} onPointerLeave={() => setPicked(null)}>
            {days.map((d, i) => (
              <button
                key={d.date}
                ref={(el) => (refs.current[i] = el)}
                type="button"
                disabled={d.date > today}
                tabIndex={i === index ? 0 : -1}
                aria-label={`${shortDay(d.date)}: ${formatINR(d.spent_paise)}`}
                onPointerEnter={() => d.date <= today && setPicked(i)}
                onFocus={() => setPicked(i)}
                onClick={() => setPicked(i)}
                className="flex h-full min-w-0 flex-1 items-end justify-center px-px"
              >
                <span
                  className={cn('block w-full max-w-3.5 rounded-t', i === index ? 'bg-accent-text' : 'bg-line-strong')}
                  style={{ height: d.spent_paise ? `max(3px, ${(d.spent_paise / top) * 100}%)` : 0 }}
                />
              </button>
            ))}
          </div>
          <div aria-hidden="true" className="relative mt-1.5 h-4 text-[12px] leading-4 text-ink-2">
            {days.map((d, i) =>
              [1, 8, 15, 22, 29].includes(i + 1) ? (
                <span key={d.date} className="absolute -translate-x-1/2" style={{ left: `${((i + 0.5) / days.length) * 100}%` }}>
                  {i + 1}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Where it went: a ring with ONE slice in blue (the picked category) on grey, and the list beside it.
 * Not one colour per category: with twelve of them, colours would be a puzzle, not a help.
 */
export function CategoryRing({ rows, total, custom, month }) {
  const [picked, setPicked] = useState(rows[0].key);
  const current = rows.find((r) => r.key === picked) || rows[0];
  const pct = (r) => (r.total_paise / total) * 100;
  const R = 42;
  const C = 2 * Math.PI * R;
  // Thin slices sit together without gaps, so they read as one "everything else" and not as scratches.
  const gapOf = (r) => (rows.length > 1 && (pct(r) >= 4 || r.key === current.key) ? 2 : 0);
  let offset = 0;
  const share = Math.round(pct(current));
  return (
    <div className="sm:flex sm:items-start sm:gap-8">
      <div className="relative mx-auto mb-5 size-48 shrink-0 sm:mx-0 sm:mb-0">
        <svg viewBox="0 0 108 108" className="size-full -rotate-90" aria-hidden="true">
          {rows.map((r) => {
            const len = (pct(r) / 100) * C;
            const dash = Math.max(0.6, len - gapOf(r));
            const at = offset;
            offset += len;
            return (
              <circle
                key={r.key}
                cx="54"
                cy="54"
                r={R}
                fill="none"
                strokeWidth="14"
                strokeDasharray={`${dash} ${C - dash}`}
                strokeDashoffset={-at}
                className={cn('cursor-pointer', r.key === current.key ? 'stroke-accent-text' : 'stroke-line-strong')}
                onPointerEnter={() => setPicked(r.key)}
                onClick={() => setPicked(r.key)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center px-9 text-center">
          <span className="font-display text-[26px] leading-8 text-accent-text">{share < 1 ? 'Under 1' : share}%</span>
          <span className="text-[14px] leading-[18px] text-ink-2">{spendLabel(current.key, custom)}</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 divide-y divide-line border-y border-line">
        {rows.map((r) => {
          const on = r.key === current.key;
          return (
            <li key={r.key}>
              <button type="button" aria-pressed={on} onClick={() => setPicked(r.key)} className="flex min-h-12 w-full items-center gap-3 px-1 py-2.5 text-left hover:bg-surface-2 active:bg-sunken">
                <span aria-hidden="true" className={cn('size-3 shrink-0 rounded-[3px]', on ? 'bg-accent-text' : 'bg-line-strong')} />
                <span className={cn('min-w-0 flex-1 truncate pt-0.5 text-[16px]', on ? 'font-semibold' : 'font-medium')}>{spendLabel(r.key, custom)}</span>
                <span className="tabular shrink-0 pt-0.5 text-[16px] font-semibold">{formatINR(r.total_paise, { exact: true })}</span>
              </button>
              {on && (
                <p className="-mt-1 pb-3 pl-7 text-[14px]">
                  <Link to={`/spending/all?month=${month}&category=${r.key}`} className="inline-block py-1 font-semibold text-accent-text underline decoration-[1.5px]">
                    See {r.count === 1 ? 'this 1 line' : `all ${r.count} lines`}
                  </Link>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Six months: spent is a filled bar, money in is a hollow one, so they differ by shape and not only by colour. */
export function MonthBars({ months, current, onPick }) {
  const top = niceTop(Math.max(...months.flatMap((m) => [m.spent_paise, m.income_paise])));
  const at = months.findIndex((m) => m.month === current);
  const { refs, onKeyDown } = useRoving(months.length, at, (i) => onPick(months[i].month));
  const h = (v) => (v ? `max(3px, ${(v / top) * 100}%)` : 0);
  return (
    <div>
      <div className="flex gap-5 text-[14px] text-ink-2">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-[3px] bg-accent-text" /> Spent
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-[3px] border-[1.5px] border-ink-2" /> Came in
        </span>
      </div>
      <div className="mt-3 flex gap-2">
        <div aria-hidden="true" className="flex h-32 flex-col justify-between text-right text-[12px] leading-none text-ink-2">
          <span className="tabular">{formatINR(top)}</span>
          <span>₹0</span>
        </div>
        <div className="flex min-w-0 flex-1" role="group" aria-label="Last six months" onKeyDown={onKeyDown}>
          {months.map((m, i) => {
            const on = m.month === current;
            return (
              <button
                key={m.month}
                ref={(el) => (refs.current[i] = el)}
                type="button"
                tabIndex={on ? 0 : -1}
                aria-pressed={on}
                aria-label={`${monthLabel(m.month)}: spent ${formatINR(m.spent_paise)}, came in ${formatINR(m.income_paise)}`}
                onClick={() => onPick(m.month)}
                className="min-w-0 flex-1 rounded-lg hover:bg-surface-2"
              >
                <span className="flex h-32 items-end justify-center gap-0.5 border-t border-b border-line">
                  <span className={cn('block w-full max-w-4 rounded-t', on ? 'bg-accent-text' : 'bg-line-strong')} style={{ height: h(m.spent_paise) }} />
                  <span className={cn('block w-full max-w-4 rounded-t border-[1.5px] border-b-0', on ? 'border-ink-2' : 'border-line-strong')} style={{ height: h(m.income_paise) }} />
                </span>
                <span className={cn('block pt-2 pb-1 text-[13px] leading-4', on ? 'font-semibold text-ink' : 'text-ink-2')}>{monthShort(m.month)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <details className="mt-3 text-[15px]">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-accent-text underline decoration-[1.5px] underline-offset-4">Show the numbers</summary>
        <table className="mt-1 w-full border-y border-line text-left">
          <thead className="text-[14px] text-ink-2">
            <tr>
              <th className="py-2 pl-1 font-medium">Month</th>
              <th className="py-2 text-right font-medium">Spent</th>
              <th className="py-2 pr-1 text-right font-medium">Came in</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line border-t border-line">
            {months.map((m) => (
              <tr key={m.month}>
                <td className="py-2 pl-1">{monthLabel(m.month)}</td>
                <td className="tabular py-2 text-right font-semibold">{formatINR(m.spent_paise, { exact: true })}</td>
                <td className="tabular py-2 pr-1 text-right font-semibold">{formatINR(m.income_paise, { exact: true })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
