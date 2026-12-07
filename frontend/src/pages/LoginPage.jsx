import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import { AuthHeading, AuthSplit, AuthSwitch } from '../components/AuthSplit';
import { Button, IconButton } from '../components/ui/Button';
import { FormError, TextField } from '../components/ui/Field';
import { Icon } from '../components/Icon';

export default function LoginPage() {
  useTitle('Log in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  // Set when "Log in" is pressed with a field left empty. Each message goes once its field has text.
  const [tried, setTried] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  async function submit(e, demo = false) {
    e?.preventDefault();
    setError('');
    if (!demo && (!email || !password)) {
      setTried(true);
      (email ? passwordRef : emailRef).current.focus();
      return;
    }
    setTried(false);
    setBusy(demo ? 'demo' : 'form');
    try {
      await login(demo ? 'divas@hisaab.demo' : email, demo ? 'demo1234' : password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.detail || err.message);
      setBusy(null);
    }
  }

  return (
    <AuthSplit>
      <AuthHeading title="Welcome back">Log in to see your groups and balances.</AuthHeading>
      <form onSubmit={submit} className="mt-6 [&_input]:h-11" noValidate>
        <div className="space-y-4">
          <TextField
            ref={emailRef}
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={tried && !email ? 'Enter your email.' : ''}
            required
          />
          <TextField
            ref={passwordRef}
            label="Password"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={tried && !password ? 'Enter your password.' : ''}
            required
            trailing={
              <IconButton label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((v) => !v)}>
                <Icon name={show ? 'eyeOff' : 'eye'} size={19} />
              </IconButton>
            }
          />
        </div>
        <div className="mt-5 space-y-4">
          <FormError>{error}</FormError>
          <Button type="submit" full loading={busy === 'form'} disabled={!!busy}>
            Log in
          </Button>
        </div>
      </form>
      <div className="my-4 flex items-center gap-3 text-[14px] text-ink-2">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
      <Button variant="subtle" full loading={busy === 'demo'} disabled={!!busy} onClick={() => submit(null, true)} aria-describedby="demo-note">
        Try the demo account
      </Button>
      <p id="demo-note" className="mt-2 text-center text-[14px] leading-5 text-ink-2">
        No sign-up needed. Opens with sample groups.
      </p>
      <AuthSwitch question="New to Hisaab Karo?" to="/signup" state={location.state}>
        Create an account
      </AuthSwitch>
    </AuthSplit>
  );
}
