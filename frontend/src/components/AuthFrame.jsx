import { cn } from '../lib/cn';
import { Wordmark } from './ui/Brand';

/**
 * Plain white page for log in, sign up, welcome, invites and "page not found".
 * The app's name and one line on what it does, then the screen's own content.
 * Phones: one column with 16px gutters. Laptops: a centred column about 400px wide.
 * `example` (log in and sign up) adds a small worked hisaab, so a new person sees what the app does:
 * under the form on phones; on laptops the example is on the left and the form on the right.
 * (The form stays first in the page order, so the keyboard and screen readers reach it first.)
 */
export function AuthFrame({ children, example = false }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg px-4 pt-[max(24px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] sm:px-6">
      <div className={cn('mx-auto flex w-full flex-1 flex-col lg:flex-row-reverse lg:items-center lg:justify-center lg:gap-20', example ? 'max-w-[400px] lg:max-w-[880px]' : 'max-w-[400px]')}>
        <main id="main" className="flex w-full max-w-[400px] flex-col pt-4 pb-10 sm:py-12 lg:shrink-0">
          <header>
            <Wordmark className="text-[32px]" />
            <p className="mt-3 text-[16px] leading-6 text-ink-2">Split expenses with friends. Settle up with UPI.</p>
          </header>
          {children}
        </main>
        {example && <ExampleHisaab />}
      </div>
      <p className={cn('mx-auto w-full text-[14px] text-ink-2', example ? 'max-w-[400px] lg:max-w-[880px]' : 'max-w-[400px]')}>Made by Divas Sharma</p>
    </div>
  );
}

/**
 * A made-up trip, worked through the way Hisaab does it: what was paid, each person's share,
 * who gets back and who owes, and a payment struck through once it is made.
 * 12,000 + 2,400 + 3,200 = 17,600, split between 4 = 4,400 each.
 */
function ExampleHisaab() {
  const paid = [
    ['Villa, 2 nights', 'Aman paid', '₹12,000'],
    ['Scooter rent', 'Riya paid', '₹2,400'],
    ['Dinner at the shack', 'You paid', '₹3,200'],
  ];
  return (
    <aside aria-label="An example" className="mb-10 w-full max-w-[400px] lg:mb-0">
      <p className="text-[15px] font-semibold text-ink-2">For example, a Goa trip with 4 friends</p>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {paid.map(([what, who, amount]) => (
          <li key={what} className="flex items-baseline justify-between gap-3 px-1 py-2.5">
            <span className="min-w-0">
              <span className="text-[16px] font-semibold">{what}</span> <span className="text-[14px] text-ink-2">· {who}</span>
            </span>
            <span className="tabular shrink-0 text-[16px] font-semibold">{amount}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-end justify-between gap-3 px-1 pt-4">
        <span className="pb-2 text-[16px] text-ink-2">Each person&apos;s share</span>
        <span className="font-display text-[34px] leading-[1.3] text-accent-text double-underline">₹4,400</span>
      </div>
      <ul className="mt-5 space-y-1 px-1 text-[16px] leading-6">
        <li>
          Aman <span className="font-semibold text-owed">gets back ₹7,600</span>
        </li>
        <li>
          You <span className="font-semibold text-owe">owe ₹1,200</span>, and pay it with UPI in one tap
        </li>
        <li className="text-ink-2">
          <span className="struck">Karan paid Aman ₹4,400</span> <span className="text-[14px]">· settled</span>
        </li>
      </ul>
    </aside>
  );
}
