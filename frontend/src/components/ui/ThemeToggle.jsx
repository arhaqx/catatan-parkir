import { useLayoutEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
  const [preference, setPreference] = useState(() => {
    try {
      const saved = window.localStorage.getItem('cp_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      /* Storage can be unavailable in private browsing. */
    }
    return null;
  });
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  const isDark = preference ? preference === 'dark' : systemDark;
  useLayoutEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const update = (e) => setSystemDark(e.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);
  function toggleTheme() {
    const next = isDark ? 'light' : 'dark';
    setPreference(next);
    try {
      window.localStorage.setItem('cp_theme', next);
    } catch {
      /* Keep the choice for this session. */
    }
  }
  const label = isDark ? 'Gunakan tema terang' : 'Gunakan tema gelap';
  return (
    <button
      type="button"
      className="icon-button theme-button"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
    >
      {isDark ? <Sun /> : <Moon />}
    </button>
  );
}
