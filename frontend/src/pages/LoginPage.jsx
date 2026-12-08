import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import { AuthHeading, AuthLayout, OrRule, TextLink } from '../components/AuthLayout';
import { InviteNote, inviteTokenFrom } from '../components/InviteNote';
import { PasswordField } from '../components/PasswordField';
import { Button } from '../components/ui/Button';
import { FormError, TextField } from '../components/ui/Field';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEMO = { email: 'divas@hisaab.demo', password: 'demo1234' };

/**
 * The "Log in" button always works. Pressing it with a field empty or wrong shows the problem under that
 * field and puts the cursor there; each message goes away as soon as its field is right.
 */
export default function LoginPage() {
  useTitle('Log in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(null); // 'form' | 'demo'
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const emailError = !email.trim() ? 'Enter your email.' : !EMAIL.test(email.trim()) ? 'Enter an email like name@example.com.' : '';
  const passwordError = password ? '' : 'Enter your password.';
  // Pages linked from here keep the invite (if any) and whatever email was typed.
  const carry = { from, email: email.trim() };

  async function enter(creds, which) {
    setError('');
    setBusy(which);
    try {
      await login(creds.email, creds.password);
      navigate(from || '/', { replace: true });
    } catch (err) {
      setError(err.detail || err.message);
      setBusy(null);
      if (which === 'form' && err.status === 401) passwordRef.current?.select();
    }
  }

  function submit(e) {
    e.preventDefault();
    if (emailError || passwordError) {
      setTried(true);
      setError('');
      (emailError ? emailRef : passwordRef).current.focus();
      return;
    }
    enter({ email, password }, 'form');
  }

  return (
    <AuthLayout>
      <InviteNote token={inviteTokenFrom(from)} action="login" />
      <AuthHeading title="Log in">
        New to Hisaab Karo?{' '}
        <TextLink to="/signup" state={carry}>
          Create an account
        </TextLink>
      </AuthHeading>

      <form onSubmit={submit} noValidate>
        <div className="space-y-5">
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
          <div>
            <PasswordField
              ref={passwordRef}
              label="Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={tried ? passwordError : ''}
            />
            <p className="mt-2.5 text-right text-[15px]">
              <TextLink to="/forgot" state={carry} className="font-medium">
                Forgot password?
              </TextLink>
            </p>
          </div>
        </div>
        <div className="mt-6 space-y-4">
          <FormError>{error}</FormError>
          <Button type="submit" full loading={busy === 'form'} disabled={!!busy}>
            Log in
          </Button>
        </div>
      </form>

      <OrRule />
      <Button variant="secondary" full loading={busy === 'demo'} disabled={!!busy} onClick={() => enter(DEMO, 'demo')} aria-describedby="demo-note">
        Try the demo account
      </Button>
      <p id="demo-note" className="mt-2.5 text-center text-[14px] leading-5 text-ink-2">
        No sign-up. Opens with sample groups you can change.
      </p>
    </AuthLayout>
  );
}
