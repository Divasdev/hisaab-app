import { useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { api } from '../api';
import { useTitle } from '../hooks/useTitle';
import { AuthFrame } from '../components/AuthFrame';
import { AuthHeading, TextLink } from '../components/AuthLayout';
import { Button } from '../components/ui/Button';
import { FormError, TextField } from '../components/ui/Field';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Ask for a link to set a new password. The answer is the same whether or not the email has an account,
 * so this page cannot be used to find out who uses Hisaab Karo.
 */
export default function ForgotPasswordPage() {
  useTitle('Forgot password');
  const location = useLocation();
  const from = location.state?.from;
  const [email, setEmail] = useState(location.state?.email || '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null); // { email, demoLink }
  const emailRef = useRef(null);
  const emailError = !email.trim() ? 'Enter your email.' : !EMAIL.test(email.trim()) ? 'Enter an email like name@example.com.' : '';

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (emailError) {
      setTried(true);
      emailRef.current.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await api.forgotPassword({ email });
      setSent({ email: email.trim(), demoLink: res?.demo_link || null });
    } catch (err) {
      setError(err.detail || err.message);
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <p className="mt-8 text-[15px]">
      <TextLink to="/login" state={{ from, email: email.trim() }}>
        Back to log in
      </TextLink>
    </p>
  );

  if (sent) {
    return (
      <AuthFrame>
        <AuthHeading title="Check your email" className="mt-10">
          If <span className="font-semibold text-ink">{sent.email}</span> has an account, we have sent it a link to set a new
          password. The link works for 30 minutes.
        </AuthHeading>
        {sent.demoLink && (
          <div className="rounded-xl border border-line px-4 py-4">
            <p className="text-[15px] leading-6 text-ink-2">
              This demo cannot send email. The email would have this link in it:
            </p>
            <Button variant="secondary" full to={sent.demoLink} className="mt-3">
              Open the reset link
            </Button>
          </div>
        )}
        <p className="mt-6 text-[15px] leading-6 text-ink-2">
          Nothing arrived? Look in spam, or{' '}
          <button type="button" onClick={() => setSent(null)} className="-my-2 py-2 font-semibold text-accent-text underline decoration-[1.5px] underline-offset-4 hover:decoration-[2.5px]">
            try another email
          </button>
          .
        </p>
        {back}
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <AuthHeading title="Forgot your password?" className="mt-10">
        Type the email you signed up with. We will send you a link to set a new one.
      </AuthHeading>
      <form onSubmit={submit} noValidate>
        <TextField
          ref={emailRef}
          label="Email"
          type="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={tried ? emailError : ''}
        />
        <div className="mt-6 space-y-4">
          <FormError>{error}</FormError>
          <Button type="submit" full loading={busy}>
            Send reset link
          </Button>
        </div>
      </form>
      {back}
    </AuthFrame>
  );
}
