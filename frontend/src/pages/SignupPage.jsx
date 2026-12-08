import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import { AuthHeading, AuthLayout, TextLink } from '../components/AuthLayout';
import { InviteNote, inviteTokenFrom } from '../components/InviteNote';
import { PasswordField } from '../components/PasswordField';
import { Button } from '../components/ui/Button';
import { FormError, TextField } from '../components/ui/Field';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN = 8;

/**
 * Three fields, no "confirm password" (the eye button shows what was typed instead).
 * "Create account" always works: problems show under their fields when it is pressed.
 */
export default function SignupPage() {
  useTitle('Create account');
  const { signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const [form, setForm] = useState({ name: '', email: location.state?.email || '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [taken, setTaken] = useState(false); // the email already has an account
  const [tried, setTried] = useState(false);
  const refs = { name: useRef(null), email: useRef(null), password: useRef(null) };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const left = MIN - form.password.length;
  const errors = {
    name: form.name.trim() ? '' : 'Enter your name.',
    email: !form.email.trim() ? 'Enter your email.' : !EMAIL.test(form.email.trim()) ? 'Enter an email like name@example.com.' : '',
    password: !form.password ? `Choose a password of at least ${MIN} characters.` : left > 0 ? `Add ${left} more ${left === 1 ? 'character' : 'characters'}.` : '',
  };
  const passwordHint = form.password && left > 0 ? `${left} more ${left === 1 ? 'character' : 'characters'} needed.` : `At least ${MIN} characters.`;

  async function submit(e) {
    e.preventDefault();
    setError('');
    setTaken(false);
    const first = Object.keys(errors).find((k) => errors[k]);
    if (first) {
      setTried(true);
      refs[first].current.focus();
      return;
    }
    setBusy(true);
    try {
      await signup(form);
      navigate('/welcome', { replace: true, state: { from } });
    } catch (err) {
      if (err.status === 409) setTaken(true);
      else setError(err.detail || err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <InviteNote token={inviteTokenFrom(from)} action="signup" />
      <AuthHeading title="Create your account">
        Already have one?{' '}
        <TextLink to="/login" state={{ from, email: form.email.trim() }}>
          Log in
        </TextLink>
      </AuthHeading>

      <form onSubmit={submit} noValidate>
        <div className="space-y-5">
          <TextField
            ref={refs.name}
            label="Your name"
            autoComplete="name"
            autoCapitalize="words"
            maxLength={40}
            value={form.name}
            onChange={set('name')}
            hint="Your friends see this name in groups."
            error={tried ? errors.name : ''}
          />
          <TextField
            ref={refs.email}
            label="Email"
            type="email"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={form.email}
            onChange={set('email')}
            error={tried ? errors.email : ''}
          />
          <PasswordField
            ref={refs.password}
            label="Password"
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
            hint={passwordHint}
            error={tried ? errors.password : ''}
          />
        </div>
        <div className="mt-7 space-y-4">
          {taken ? (
            <FormError>
              An account with this email already exists.{' '}
              <TextLink to="/login" state={{ from, email: form.email.trim() }} className="text-owe">
                Log in instead
              </TextLink>
            </FormError>
          ) : (
            <FormError>{error}</FormError>
          )}
          <Button type="submit" full loading={busy}>
            Create account
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
