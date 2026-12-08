import { AuthShell } from './AuthLayout';

/**
 * One-column pages around log in: forgot password, new password, welcome, invites and "page not found".
 * Same name at the top and credit at the bottom as log in, so moving between them feels like one place.
 * The column is about 420px wide, and sits in the middle of the screen on laptops.
 */
export function AuthFrame({ children }) {
  return (
    <AuthShell>
      <main id="main" className="flex w-full flex-col pb-6 lg:mx-auto lg:max-w-[420px] lg:flex-1 lg:justify-center lg:pb-16">
        {children}
      </main>
    </AuthShell>
  );
}
