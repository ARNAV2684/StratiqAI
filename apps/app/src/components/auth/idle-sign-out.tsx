'use client';

import { useEffect, useRef } from 'react';
import { activityWatch } from '@/lib/auth/session-limits';

const KEY = 'sq_active_at';
const CHECK_EVERY_MS = 30_000;
const SIGNS_OF_LIFE = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;

/** The last activity in any tab of this browser. Private windows may refuse storage: then each tab counts alone. */
const store = {
  read() {
    try {
      return Number(localStorage.getItem(KEY)) || null;
    } catch {
      return null;
    }
  },
  write(at: number) {
    try {
      localStorage.setItem(KEY, String(at));
    } catch {
      // This tab still counts for itself.
    }
  },
};

/**
 * Signs this browser out after an hour without activity (security sprint SEC3.D), and tells the server while
 * the person is active. Background refreshes are not activity. In every layout that shows signed-in pages.
 */
export function IdleSignOut({ to = 'app' }: { to?: 'app' | 'admin' }) {
  const form = useRef<HTMLFormElement>(null);
  const next = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const leave = () => {
      if (next.current) next.current.value = location.pathname + location.search;
      form.current?.requestSubmit();
    };
    const mark = () =>
      void fetch('/api/active', { method: 'POST' }).then(
        (answer) => answer.status === 401 && leave(),
        () => {}, // Offline: the next minute tries again.
      );
    const watch = activityWatch({ store, mark, leave });
    const active = () => watch.active(Date.now());
    const check = () => watch.check(Date.now());

    watch.opened(Date.now());
    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', check);
    for (const sign of SIGNS_OF_LIFE) window.addEventListener(sign, active, { passive: true });
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      for (const sign of SIGNS_OF_LIFE) window.removeEventListener(sign, active);
    };
  }, []);

  return (
    <form ref={form} action="/auth/sign-out" method="post" hidden>
      <input type="hidden" name="to" value={to} />
      <input type="hidden" name="ended" value="1" />
      <input ref={next} type="hidden" name="next" />
    </form>
  );
}
