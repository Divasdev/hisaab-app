import { useState } from 'react';
import { Icon } from './Icon';
import { IconButton } from './ui/Button';
import { TextField } from './ui/Field';

/**
 * A password box with a show / hide button, and a note while Caps Lock is on
 * (a common reason for "wrong password" when the password is right).
 * Pass autoComplete="current-password" to log in, "new-password" to choose one.
 */
export function PasswordField({ ref, hint, onBlur, ...rest }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const readCaps = (e) => setCaps(!!e.getModifierState?.('CapsLock'));
  return (
    <TextField
      ref={ref}
      type={show ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      onKeyDown={readCaps}
      onKeyUp={readCaps}
      onBlur={(e) => {
        setCaps(false);
        onBlur?.(e);
      }}
      hint={caps ? 'Caps Lock is on.' : hint}
      trailing={
        <IconButton label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((v) => !v)}>
          <Icon name={show ? 'eyeOff' : 'eye'} size={19} />
        </IconButton>
      }
      {...rest}
    />
  );
}
