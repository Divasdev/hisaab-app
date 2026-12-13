import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { useTitle } from '../hooks/useTitle';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { SPENDING } from '../lib/features';
import { UPI_ID_PATTERN } from '../lib/upi';
import { Icon } from '../components/Icon';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { List, Row, SectionHeader } from '../components/ui/Card';
import { FormError, TextField } from '../components/ui/Field';
import { Content, LargeTitle, Page, TopBar } from '../components/ui/Page';
import { Segmented } from '../components/ui/Segmented';
import { ConfirmSheet } from '../components/ui/Sheet';

function ProfileForm({ onClose }) {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const upiRef = useRef(null);
  const [name, setName] = useState(user.name);
  const [upi, setUpi] = useState(user.upi_id || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const changes = {};
  if (name.trim() !== user.name) changes.name = name.trim();
  if (upi.trim() !== (user.upi_id || '')) changes.upi_id = upi.trim() || null;
  const upiWrong = upi.trim() && !UPI_ID_PATTERN.test(upi.trim());
  const canSave = Object.keys(changes).length > 0 && !!name.trim() && !upiWrong;

  async function save(e) {
    e.preventDefault();
    if (!canSave || busy) return;
    setBusy(true);
    setError('');
    try {
      await updateProfile(changes);
      onClose();
      toast('Profile saved');
    } catch (err) {
      setError(err.detail || err.message);
      setBusy(false);
    }
  }

  return (
    <form className="mt-4 space-y-4" onSubmit={save} onChange={() => setError('')} noValidate>
      <TextField
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        autoComplete="name"
        autoFocus
        disabled={busy}
        error={!name.trim() ? 'Enter your name.' : ''}
      />
      <div>
        <TextField
          ref={upiRef}
          label="UPI ID"
          placeholder="yourname@okaxis"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={upi}
          onChange={(e) => setUpi(e.target.value)}
          disabled={busy}
          error={upiWrong ? 'It should look like name@bank.' : ''}
          hint={changes.upi_id === null
            ? 'Saving will remove your UPI ID.'
            : 'People in your groups see this, so they can pay you in one tap.'}
        />
        {upi && (
          <Button
            variant="quiet"
            size="sm"
            className="-ml-3.5"
            disabled={busy}
            onClick={() => {
              setUpi('');
              setError('');
              upiRef.current.focus();
            }}
          >
            Clear UPI ID
          </Button>
        )}
      </div>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" className="flex-1 whitespace-nowrap" loading={busy} disabled={!canSave}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

export default function AccountPage() {
  useTitle('Account');
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  return (
    <Page>
      <TopBar back="/" backLabel="Groups" title="Account" />
      <Content>
        <div className="flex items-center gap-4 pt-2">
          <Avatar user={user} size="lg" me />
          <LargeTitle className="min-w-0 flex-1 break-words">{user.name}</LargeTitle>
        </div>

        <SectionHeader
          title="Profile"
          action={!editing && (
            <Button variant="secondary" size="sm" icon={<Icon name="pencil" size={16} />} onClick={() => setEditing(true)}>
              Edit profile
            </Button>
          )}
        />
        <div className="paper-form">
          <p className="text-[15px] font-semibold text-ink">Email</p>
          <p className="mt-1 break-words text-[16px] text-ink-2">{user.email}</p>
          {editing ? (
            <ProfileForm onClose={() => setEditing(false)} />
          ) : (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-[15px] font-semibold text-ink">UPI ID</p>
              <p className="mt-1 break-words text-[16px] text-ink-2">{user.upi_id || 'Not set'}</p>
            </div>
          )}
        </div>

        {SPENDING && (
          <>
            <SectionHeader title="My spending" />
            <List>
              <Row to="/spending/sources" chevron title="Messages, Gmail and your data" subtitle="Connect, disconnect, or delete what was imported" />
            </List>
          </>
        )}

        <SectionHeader title="Appearance" />
        <Segmented
          label="Theme"
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
            { value: 'system', label: 'Auto' },
          ]}
        />
        <p className="mt-2.5 text-[14px] text-ink-2">Auto follows your phone or laptop setting.</p>

        <SectionHeader title="Demo data" />
        <p className="text-[15px] leading-relaxed text-ink-2">
          This version runs on sample data saved in this browser. Reset it to get the original groups and expenses back.
        </p>
        <Button variant="secondary" full className="mt-4" icon={<Icon name="refresh" size={18} />} onClick={() => setResetOpen(true)}>
          Reset demo data
        </Button>

        <Button
          variant="danger"
          size="lg"
          full
          className="mt-16"
          icon={<Icon name="logOut" size={19} />}
          onClick={() => {
            logout();
            navigate('/login', { replace: true });
          }}
        >
          Log out
        </Button>
        <p className="mt-8 text-[14px] text-ink-2">Made by Divas Sharma</p>
      </Content>

      <ConfirmSheet
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demo data?"
        confirmLabel="Reset"
        onConfirm={() => {
          api.resetDemo();
          setResetOpen(false);
          toast('Demo data is back to the start');
          navigate('/', { replace: true });
        }}
      >
        All groups, expenses, payments and spending go back to the sample data. Anything you added is removed.
      </ConfirmSheet>
    </Page>
  );
}
