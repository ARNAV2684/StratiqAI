'use client';
/**
 * Paper (light) or Graphite (dark) (S2.2.2). Arnav, 21 Nov 2026: "Both, start light". Light is the
 * default whatever the computer's setting; a choice is remembered in this browser only.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

export type Mode = 'light' | 'dark';
const KEY = 'stratiq-mode';

/**
 * Runs before the page paints (put it in a <script> in <head>), so a dark choice never flashes light.
 * It sets `data-mode` on <html> from the remembered choice, or "light".
 */
export const MODE_SCRIPT = `try{var m=localStorage.getItem('${KEY}');document.documentElement.dataset.mode=m==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.mode='light'}`;

const listeners = new Set<() => void>();
const read = (): Mode =>
  typeof document !== 'undefined' && document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light';

export function setMode(mode: Mode) {
  document.documentElement.dataset.mode = mode;
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    /* a private window: the choice lasts for this visit */
  }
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

/** The one-click switch between Paper and Graphite. */
export function ModeToggle({ className = 'icon-btn' }: { className?: string }) {
  const [mode, set] = useMode();
  const next = mode === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className={className}
      onClick={() => set(next)}
      aria-label={mode === 'dark' ? 'Switch to the light look (Paper)' : 'Switch to the dark look (Graphite)'}
      title={mode === 'dark' ? 'Paper' : 'Graphite'}
    >
      {mode === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
