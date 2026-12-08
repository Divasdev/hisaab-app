import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTitle } from '../hooks/useTitle';
import { AuthFrame } from '../components/AuthFrame';
import { AuthHeading, TextLink } from '../components/AuthLayout';
import { PasswordField } from '../components/PasswordField';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/Field';

const MIN = 8;

/** Opened from the emailed link: /reset/<token>. Works once, for 30 minutes. Logs you in when it is done. */
export default function ResetPasswordPage() {
  useTitle('Set a new password');
  const { token } = useParams();
  const { resetPassword } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dead, setDead] = useState(''); // the link is unknown, used or expired
  const passwordRef = useRef(null);

  const left = MIN - password.length;
  const passwordError = !password ? `Choose a password of at least ${MIN} characters.` : left > 0 ? `Add ${left} more ${left === 1 ? 'character' : 'characters'}.` : '';
  const hint = password && left > 0 ? `${left} more ${left === 1 ? 'character' : 'characters'} needed.` : `At least ${MIN} characters.`;

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (passwordError) {
      setTried(true);
      passwordRef.current.focus();
      return;
    }
    setBusy(true);
    try {
      await resetPassword(token, password);
      toast('Password changed. You are logged in.', { icon: 'check' });
      navigate('/', { replace: true });
    } catch (err) {
      if (err.status === 404 || err.status === 410) setDead(err.detail);
      else setError(err.detail || err.message);
      setBusy(false);
    }
  }

  if (dead) {
    return (
      <AuthFrame>
        <AuthHeading title="This link has stopped working" className="mt-10">
          {dead} Reset links work once, for 30 minutes.
        </AuthHeading>
        <Button to="/forgot" full>
          Get a new link
        </Button>
        <p className="mt-8 text-[15px]">
          <TextLink to="/login">Back to log in</TextLink>
        </p>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <AuthHeading title="Set a new password" className="mt-10">
        You will be logged in straight after.
      </AuthHeading>
      <form onSubmit={submit} noValidate>
        <PasswordField
          ref={passwordRef}
          label="New password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={hint}
          error={tried ? passwordError : ''}
        />
        <div className="mt-6 space-y-4">
          <FormError>{error}</FormError>
          <Button type="submit" full loading={busy}>
            Save and log in
          </Button>
        </div>
      </form>
    </AuthFrame>
  );
}
