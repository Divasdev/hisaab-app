import { createContext, useContext, useEffect, useState } from 'react';

import { useMediaQuery } from '../hooks/useMediaQuery';

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);
const KEY = 'hisaab.theme';

function read() {
  try {
    return localStorage.getItem(KEY) || 'system';
  } catch {
    return 'system';
  }
}

/** theme: "system" | "light" | "dark". "system" follows the phone's setting live. */
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(read);

  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const dark = theme === 'dark' || (theme === 'system' && systemDark);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1a1c18' : '#f8f5ed');
  }, [dark]);

  return <ThemeContext.Provider value={{ theme, setTheme, dark }}>{children}</ThemeContext.Provider>;
}
