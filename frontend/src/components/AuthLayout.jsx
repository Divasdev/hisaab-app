import { Link, NavLink } from 'react-router';
import { cn } from '../lib/cn';
import { ThemeSwitch } from './ui/ThemeSwitch';
import { Wordmark } from './ui/Brand';
import { ExampleLedger } from './ExampleLedger';

export function AuthShell({ children }) {
  return (
    <div className="auth-shell">
      <header className="auth-masthead flex items-center justify-between gap-3">
        <Wordmark />
        <ThemeSwitch />
      </header>
      {children}
      <footer className="auth-credit">Made by Divas Sharma</footer>
    </div>
  );
}

export function AuthLayout({ children, carry }) {
  return (
    <AuthShell>
      <div className="auth-spread">
        <section className="auth-intro" aria-labelledby="pitch">
          <h2 id="pitch">One dinner bill.<em>Four clear shares.</em></h2>
          <p>Split expenses with your roommates and trip friends. See who owes whom and settle up on UPI.</p>
        </section>
        <main id="main" className="auth-form">
          <nav className="auth-switch" aria-label="Account access">
            <NavLink to="/signup" state={carry}>Sign up</NavLink>
            <NavLink to="/login" state={carry}>Log in</NavLink>
          </nav>
          {children}
        </main>
        <div className="auth-example"><ExampleLedger /></div>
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
