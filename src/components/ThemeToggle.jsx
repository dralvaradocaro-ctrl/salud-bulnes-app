import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { isNightWindow, getWindowKey } from '@/lib/themeSchedule';

const OVERRIDE_KEY = 'salud-bulnes-theme-override';
const THEME_KEY = 'salud-bulnes-theme';

function resolveAutoTheme(now = new Date()) {
  const key = getWindowKey(now);
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.window === key && typeof parsed.dark === 'boolean') {
        return parsed.dark;
      }
    }
  } catch {
    // Ignore invalid storage values and fall back to schedule.
  }
  return isNightWindow(now);
}

export function useThemeToggle(enabled = true) {
  const [dark, setDark] = useState(() => resolveAutoTheme());

  useEffect(() => {
    const syncWithSchedule = () => setDark(resolveAutoTheme());
    const interval = window.setInterval(syncWithSchedule, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncWithSchedule();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', enabled && dark);
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      /* Use session preference. */
    }
  }, [dark, enabled]);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    try {
      localStorage.setItem(OVERRIDE_KEY, JSON.stringify({ window: getWindowKey(), dark: next }));
    } catch {
      /* Use session preference. */
    }
  };

  return { dark, toggle };
}

export default function ThemeToggle({ dark, toggle, mobile = false }) {
  return (
    <button
      type="button"
      className={`flex shrink-0 items-center justify-center text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${mobile ? 'min-w-0 flex-1 flex-col gap-0.5 rounded-2xl px-2 py-1.5' : 'h-10 w-10 rounded-full'}`}
      onClick={toggle}
      aria-label={dark ? 'Activar modo claro' : 'Activar modo oscuro'}
      aria-pressed={dark}
      title={dark ? 'Modo claro' : 'Modo oscuro'}
    >
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      {mobile && <span className="text-[11px] font-medium leading-tight">{dark ? 'Claro' : 'Oscuro'}</span>}
    </button>
  );
}
