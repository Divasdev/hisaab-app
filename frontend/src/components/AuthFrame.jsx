import { Wordmark } from './ui/Brand';

/**
 * Plain page for welcome, invites and "page not found". (Log in and sign up use AuthSplit.)
 * The app's name and one line on what it does, then the screen's own content,
 * in one column: 16px gutters on phones, about 400px wide on laptops.
 */
export function AuthFrame({ children }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg px-4 pt-[max(24px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] sm:px-6">
      <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col lg:justify-center">
        <main id="main" className="flex w-full flex-col pt-4 pb-10 sm:py-12">
          <header>
            <Wordmark className="text-[32px]" />
            <p className="mt-3 text-[16px] leading-6 text-ink-2">Split expenses with friends. Settle up with UPI.</p>
          </header>
          {children}
        </main>
      </div>
      <p className="mx-auto w-full max-w-[400px] text-[14px] text-ink-2">Made by Divas Sharma</p>
    </div>
  );
}
