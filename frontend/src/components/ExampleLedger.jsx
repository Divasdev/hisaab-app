import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';
import { useMediaQuery } from '../hooks/useMediaQuery';

/*
 * A made-up Goa trip, worked out the way Hisaab Karo does it, on the log in and sign up pages.
 *   12,000 + 2,400 + 3,200 = 17,600. Split 4 ways = 4,400 each.
 *   Aman paid 12,000, so Aman gets back 7,600: Karan's 4,400 (already paid), Riya's 2,000 and your 1,200.
 *   Riya paid 2,400, so owes 2,000. You paid 3,200, so you owe 1,200. Karan paid nothing, so owed 4,400.
 */
const PAID = [
  { what: 'Villa, 2 nights', who: 'Aman', amount: '₹12,000' },
  { what: 'Scooter rent', who: 'Riya', amount: '₹2,400' },
  { what: 'Dinner at the shack', who: 'You', amount: '₹3,200' },
];

// Lines are written one after another, 110 ms apart. Each takes 340 ms (--animate-write in index.css).
const GAP = 110;
const at = (line) => `${line * GAP}ms`;
const UNDERLINE_AT = `${4 * GAP + 300}ms`;
const STRIKE_AT = `${8 * GAP + 360}ms`;

/**
 * Plays once, when it scrolls into view (on phones it sits below the form).
 * With reduced motion it is simply there, already written.
 */
export function ExampleLedger({ className }) {
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (reduce || seen) return;
    if (!('IntersectionObserver' in window)) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [reduce, seen]);

  // still: already written. waiting: not on screen yet. writing: being written, line by line.
  const mode = reduce ? 'still' : seen ? 'writing' : 'waiting';
  const line = (n) => ({ n, mode });

  return (
    <figure ref={ref} className={cn('w-full', className)} aria-label="An example: a Goa trip split between 4 friends">
      <Line {...line(0)} as="figcaption" className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
        <span className="font-display text-[22px] leading-8">Goa trip</span>
        <span className="text-[14px] text-ink-2">Example · 4 friends</span>
      </Line>

      <ul>
        {PAID.map((p, i) => (
          <Line
            key={p.what}
            {...line(i + 1)}
            as="li"
            className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-line py-3 sm:grid-cols-[minmax(0,1fr)_6.5rem_5.5rem] lg:py-2.5"
          >
            <span className="text-[17px] leading-6 text-ink">{p.what}</span>
            <span className="tabular text-right text-[17px] leading-6 font-semibold text-ink sm:order-last">{p.amount}</span>
            <span className="col-span-2 text-[15px] leading-5 text-ink-2 sm:col-span-1 sm:leading-6">{p.who} paid</span>
          </Line>
        ))}
      </ul>

      {/* The sum line: one rule in ink under the column, like in a notebook. */}
      <Line {...line(4)} className="-mt-px flex items-end justify-between gap-4 border-t-[1.5px] border-ink pt-4 pb-5">
        <span className="min-w-0">
          <span className="block text-[17px] leading-6 font-semibold text-ink">Each person&apos;s share</span>
          <span className="tabular block text-[15px] leading-6 text-ink-2">₹17,600 ÷ 4</span>
        </span>
        <span className="tabular relative shrink-0 font-display text-[34px] leading-none text-accent-text sm:text-[40px]">
          ₹4,400
          <span
            aria-hidden="true"
            className={cn(
              'absolute inset-x-0 -bottom-2.5 h-[6px] origin-left border-y-2 border-accent-text',
              mode === 'writing' && 'animate-draw',
              mode === 'waiting' && 'scale-x-0',
            )}
            style={mode === 'writing' ? { animationDelay: UNDERLINE_AT } : undefined}
          />
        </span>
      </Line>

      <Line {...line(5)} as="p" className="mt-5 border-b border-line pb-2 text-[15px] leading-6 font-semibold text-ink-2">
        Who pays whom
      </Line>
      <ul className="text-[17px] leading-6">
        {/* Paid already: struck through, the way a settled line is crossed out in a notebook. */}
        <Line {...line(6)} as="li" className="border-b border-line py-3 text-ink-2 lg:py-2.5">
          <span
            className={cn('relative flex items-baseline justify-between gap-4', mode !== 'waiting' && 'strike-draw')}
            style={{ '--strike-color': 'var(--ink-2)', ...(mode === 'writing' && { '--strike-delay': STRIKE_AT, '--strike-duration': '380ms' }) }}
          >
            <span>Karan paid Aman</span>
            <span className="tabular">₹4,400</span>
          </span>
          <span className="sr-only">Settled.</span>
        </Line>
        <Line {...line(7)} as="li" className="flex items-baseline justify-between gap-4 border-b border-line py-3 text-ink lg:py-2.5">
          <span>Riya pays Aman</span>
          <span className="tabular font-semibold">₹2,000</span>
        </Line>
        {/* You owe: red, and the word "pay" says it too. */}
        <Line {...line(8)} as="li" className="flex items-baseline justify-between gap-4 border-b border-line py-3 text-ink lg:py-2.5">
          <span>
            <span className="font-semibold text-owe">You pay</span> Aman on UPI
          </span>
          <span className="tabular font-semibold text-owe">₹1,200</span>
        </Line>
      </ul>
    </figure>
  );
}

/** One line of the example. Hidden until it is its turn, then written in. */
function Line({ as: Tag = 'div', n, mode, className, children }) {
  return (
    <Tag
      className={cn(mode === 'writing' && 'animate-write', mode === 'waiting' && 'opacity-0', className)}
      style={mode === 'writing' ? { animationDelay: at(n) } : undefined}
    >
      {children}
    </Tag>
  );
}
