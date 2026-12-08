'use client';
/**
 * Paper (light) or Graphite (dark) (S2.2.2). Arnav, 21 Nov 2026: "Both, start light". Light is the
 * default whatever the computer's setting. A choice is remembered in a cookie (`MODE_COOKIE`), which the
 * server reads to set `data-mode` on <html>, so the page never flashes and needs no script.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

import { MODE_COOKIE as KEY, type Mode } from './mode-cookie';

/**
 * For a page with no server to read the cookie: run it before the page paints. It sets `data-mode` on
 * <html> from the remembered choice, or "light". The app doesn't need it (its root layout reads the cookie).
 */
export const MODE_SCRIPT = `document.documentElement.dataset.mode=/(?:^|; )${KEY}=dark/.test(document.cookie)?'dark':'light'`;

const listeners = new Set<() => void>();
const read = (): Mode =>
  typeof document !== 'undefined' && document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light';

export function setMode(mode: Mode) {
  document.documentElement.dataset.mode = mode;
  document.cookie = `${KEY}=${mode}; path=/; max-age=31536000; samesite=lax`;
  listeners.forEach((l) => l());
}

export function useMode(): [Mode, (m: Mode) => void] {
  const mode = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => 'light' as Mode,
  );
  return [mode, useCallback((m: Mode) => setMode(m), [])];
}

/** The one-click switch between the two looks: Paper and Graphite on the website, Glass and Nova in the app. */
export function ModeToggle({
  className = 'icon-btn',
  names = { light: 'Paper', dark: 'Graphite' },
}: {
  className?: string;
  names?: Record<Mode, string>;
}) {
  const [mode, set] = useMode();
  const next = mode === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className={className}
      onClick={() => set(next)}
      aria-label={`Switch to the ${next} look (${names[next]})`}
      title={names[next]}
    >
      {mode === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
