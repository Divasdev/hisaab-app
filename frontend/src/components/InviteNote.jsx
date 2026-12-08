import { useEffect, useState } from 'react';
import { api } from '../api';
import { Avatar } from './ui/Avatar';

/** The invite token, if the page we came from was an invite link (/join/<token>). */
export const inviteTokenFrom = (from) => (typeof from === 'string' ? from.match(/^\/join\/([^/?#]+)/)?.[1] : undefined) || null;

/**
 * Someone opened a friend's invite link before having an account, and was sent here.
 * Says who invited them and to which group, so the page makes sense ("why am I signing up?").
 * Shows nothing if the link does not work; the join page explains that after they are in.
 */
export function InviteNote({ token, action }) {
  const [state, setState] = useState(token ? 'loading' : 'none');
  const [invite, setInvite] = useState(null);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    api.previewInvite(token).then(
      (inv) => {
        if (!alive) return;
        setInvite(inv);
        setState('ready');
      },
      () => alive && setState('none'),
    );
    return () => {
      alive = false;
    };
  }, [token]);

  if (state === 'none') return null;
  // Same height as the note, so the form does not jump when it arrives.
  if (state === 'loading') return <div aria-hidden="true" className="mb-8 h-[92px] rounded-xl bg-surface-2" />;

  const inviter = invite.invited_by.name;
  const group = invite.group.name;
  return (
    <div className="mb-8 flex min-h-[92px] gap-3.5 rounded-xl bg-accent-soft px-4 py-4">
      <Avatar user={{ name: inviter }} size="sm" className="mt-0.5" />
      <p className="text-[15px] leading-6 text-ink">
        <span className="font-semibold">
          {inviter} invited you to {group}.
        </span>{' '}
        {invite.status === 'expired'
          ? `The link has expired. ${action === 'login' ? 'Log in' : 'Create your account'}, then ask ${inviter} for a new one.`
          : `${action === 'login' ? 'Log in' : 'Create your account'} and you will go straight to the group.`}
      </p>
    </div>
  );
}
