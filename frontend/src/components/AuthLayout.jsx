import { Link } from 'react-router';
import { cn } from '../lib/cn';
import { Wordmark } from './ui/Brand';
import { ExampleLedger } from './ExampleLedger';

const TAGLINE = 'Split bills with your room, flat or trip, and settle up on UPI.';

/**
 * The frame around every page you see before you are in the app: the name at the top, the credit at the bottom.
 * Phones and tablets: one column, about 440px wide. Laptops (1024px up): up to 1200px, for the two-column pages.
 */
export function AuthShell({ children }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5 sm:px-6 lg:max-w-[1200px] lg:px-12">
      <header className="pt-[max(22px,env(safe-area-inset-top))] sm:pt-8">
        <Wordmark className="text-[24px]" />
      </header>
      {children}
      <footer className="mt-auto pt-12 pb-[max(20px,env(safe-area-inset-bottom))] text-[14px] text-ink-2 sm:pb-8 lg:pt-6">Made by Divas Sharma</footer>
    </div>
  );
}

/**
 * Log in and sign up.
 * Laptops: the form on the right; on the left, what the app does and a worked example that writes itself.
 * Phones: the form first, the example under it. The form is first in the page order on every screen,
 * so the keyboard and screen readers reach it first.
 */
export function AuthLayout({ children }) {
  return (
    <AuthShell>
      <div className="flex flex-col gap-14 pt-6 sm:pt-10 lg:grid lg:flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] lg:items-center lg:gap-20 lg:py-8 xl:gap-28">
        <main id="main" className="lg:order-2">
          <p className="mb-9 text-[16px] leading-6 text-balance text-ink-2 lg:hidden">{TAGLINE}</p>
          {children}
        </main>
        <section aria-labelledby="pitch" className="border-t border-line pt-12 lg:order-1 lg:border-t-0 lg:pt-0">
          <h2 id="pitch" className="max-w-[13ch] font-display text-[32px] leading-[1.15] text-ink sm:text-[38px] lg:text-[46px] xl:text-[52px]">
            Keep the hisaab, keep the friends.
          </h2>
          <p className="mt-4 hidden max-w-[36rem] text-[18px] leading-7 text-ink-2 lg:block">{TAGLINE}</p>
          <ExampleLedger className="mt-10 lg:max-w-[540px]" />
        </section>
      </div>
    </AuthShell>
  );
}

/** The title above a form, with an optional line under it. */
export function AuthHeading({ title, children, className }) {
  return (
    <div className={cn('mb-8', className)}>
      <h1 className="font-display text-[30px] leading-[1.25] text-ink sm:text-[34px]">{title}</h1>
      {children && <p className="mt-2 text-[16px] leading-6 text-ink-2">{children}</p>}
    </div>
  );
}

/** An underlined blue link inside a sentence, with a taller tap area than the text itself. */
export function TextLink({ className, ...rest }) {
  return (
    <Link
      className={cn(
        '-my-2 inline-block py-2 font-semibold text-accent-text underline decoration-[1.5px] underline-offset-4 hover:decoration-[2.5px]',
        className,
      )}
      {...rest}
    />
  );
}

/** A thin rule with a word in the middle: "or". */
export function OrRule({ children = 'or' }) {
  return (
    <div className="my-5 flex items-center gap-3 text-[14px] text-ink-2">
      <span className="h-px flex-1 bg-line" />
      <span className="pt-0.5">{children}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
