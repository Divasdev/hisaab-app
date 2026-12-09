import { useTheme } from '../../context/ThemeContext';
import { cn } from '../../lib/cn';

export function ThemeSwitch({ compact = false, className }) {
  const { dark, setTheme } = useTheme();
  return (
    <button
      type="button"
      role="switch"
      aria-label="Dark mode"
      aria-checked={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className={cn('theme-switch', className)}
    >
      <span className="theme-printer" aria-hidden="true">
        <span className="theme-slip" key={dark ? 'night' : 'day'}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
            {dark
              ? <path d="M18.8 14.7A7.6 7.6 0 0 1 9.3 5.2a7.4 7.4 0 1 0 9.5 9.5Z" />
              : <><circle cx="12" cy="12" r="4" /><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>}
          </svg>
        </span>
      </span>
      {!compact && <span aria-hidden="true">{dark ? 'Lights off' : 'Lights on'}</span>}
    </button>
  );
}
