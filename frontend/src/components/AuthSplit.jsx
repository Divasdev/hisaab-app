import { Link } from 'react-router';
import { cn } from '../lib/cn';
import { Wordmark } from './ui/Brand';

const TAGLINE = 'Split expenses with friends. Settle up with UPI.';

/**
 * Log in and sign up.
 * Laptops (1024px up): the name, a worked example and the credit on the left, the form on the right.
 * Smaller screens: the name and the form first, then the example underneath.
 * The form stays first in the page order, so the keyboard and screen readers reach it first.
 */
export function AuthSplit({ children }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg lg:grid lg:grid-cols-[55fr_45fr]">
      <main id="main" className="flex flex-col items-center px-4 pt-[max(28px,env(safe-area-inset-top))] pb-8 sm:px-6 sm:pt-14 sm:pb-14 lg:justify-center lg:px-10 lg:py-12">
        <div className="w-full max-w-[380px]">
          <header className="mb-8 lg:hidden">
            <Wordmark className="text-[28px]" />
          </header>
          {children}
        </div>
      </main>

      <aside
        aria-label="About Hisaab Karo"
        className="flex flex-1 flex-col border-t border-line bg-pane px-4 pt-8 pb-[max(20px,env(safe-area-inset-bottom))] sm:px-6 lg:order-first lg:border-t-0 lg:border-r lg:px-10 lg:py-8 xl:px-12"
      >
        <div className="mx-auto w-full max-w-[440px] lg:mx-0 lg:max-w-none">
          <Wordmark className="mb-3 hidden text-[32px] lg:block" />
          <p className="text-[16px] leading-6 text-ink-2 lg:text-[17px]">{TAGLINE}</p>
        </div>
        <div className="flex flex-1 items-center justify-center py-5">
          <ExampleHisaab />
        </div>
        <p className="mx-auto w-full max-w-[440px] text-[14px] text-ink-2 lg:mx-0">Made by Divas Sharma</p>
      </aside>
    </div>
  );
}

/** The title above the form, with an optional line under it. */
export function AuthHeading({ title, children }) {
  return (
    <>
      <h1 className="font-display text-[28px] leading-10">{title}</h1>
      {children && <p className="mt-1 text-[16px] leading-6 text-ink-2">{children}</p>}
    </>
  );
}

/** The line under the form that leads to the other screen ("New to Hisaab Karo? Create an account"). */
export function AuthSwitch({ question, to, state, children }) {
  return (
    <p className="mt-5 flex flex-wrap items-center justify-center gap-x-2 text-[15px] text-ink-2">
      <span className="pt-0.5">{question}</span>
      <Link
        to={to}
        state={state}
        className="inline-flex min-h-11 items-center rounded-md px-1 pt-0.5 font-semibold text-accent-text underline decoration-[1.5px] underline-offset-4 hover:bg-accent-soft"
      >
        {children}
      </Link>
    </p>
  );
}

const PAID = [
  ['Villa, 2 nights', 'Aman paid', '₹12,000'],
  ['Scooter rent', 'Riya paid', '₹2,400'],
  ['Dinner at the shack', 'You paid', '₹3,200'],
];

/**
 * A made-up trip, worked through the way Hisaab Karo does it: what was paid, each person's share,
 * who gets back and who owes, and a payment struck through once it is made.
 * 12,000 + 2,400 + 3,200 = 17,600, split between 4 = 4,400 each.
 * Aman paid 12,000, so was owed 7,600. Karan has since paid Aman 4,400, which leaves 3,200:
 * your 1,200 plus Riya's 2,000.
 */
function ExampleHisaab() {
  return (
    <div className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-card-line bg-card shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-card-line px-4 py-3.5 sm:px-5">
        <h2 className="font-display text-[20px] leading-8">Goa trip</h2>
        <Badge>Example</Badge>
      </div>

      <ul className="divide-y divide-card-line px-4 sm:px-5">
        {PAID.map(([what, who, amount]) => (
          <li key={what} className="flex items-center justify-between gap-3 py-2.5">
            <span className="min-w-0">
              <span className="block text-[16px] leading-6 font-semibold">{what}</span>
              <span className="block text-[14px] leading-5 text-ink-2">{who}</span>
            </span>
            <span className="tabular shrink-0 text-[17px] font-semibold">{amount}</span>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between gap-3 border-y border-card-line bg-accent-soft px-4 py-3 sm:px-5">
        <p className="min-w-0">
          <span className="block text-[16px] leading-6 font-semibold">Each person&apos;s share</span>
          <span className="block text-[14px] leading-5 text-ink-2">₹17,600 split 4 ways</span>
        </p>
        <span className="shrink-0 font-display text-[26px] leading-[1.4] text-accent-text min-[360px]:text-[30px]">₹4,400</span>
      </div>

      {/* Red and green mean money direction only, and always come with the words. */}
      <ul className="px-4 py-2.5 text-[16px] leading-6 sm:px-5">
        <Outcome dot="bg-owed" amount="₹3,200" amountClass="text-owed">
          <span>
            Aman <span className="font-semibold text-owed">gets back</span>
          </span>
        </Outcome>
        <Outcome dot="bg-owe" amount="₹1,200" amountClass="text-owe">
          <span>
            You <span className="font-semibold text-owe">owe</span>
          </span>
          <Badge className="border-transparent bg-accent-soft text-accent-text">UPI · 1 tap</Badge>
        </Outcome>
        <li className="flex min-h-10 items-center gap-2.5 text-ink-2">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full border border-line-strong" />
          <span className="min-w-0 flex-1">
            <span className="struck">Karan paid Aman ₹4,400</span>
          </span>
          <Badge>Settled</Badge>
        </li>
      </ul>
    </div>
  );
}

function Outcome({ dot, amount, amountClass, children }) {
  return (
    <li className="flex min-h-10 items-center gap-2.5">
      <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', dot)} />
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5">{children}</span>
      <span className={cn('tabular shrink-0 text-[17px] font-semibold', amountClass)}>{amount}</span>
    </li>
  );
}

/** A small rounded label. Used only on the example card. Pass border and text colours to tint it. */
function Badge({ className = 'border-line-strong text-ink-2', children }) {
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center rounded-full border px-2.5 pt-0.5 text-[12px] leading-none font-semibold whitespace-nowrap', className)}>
      {children}
    </span>
  );
}
