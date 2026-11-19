'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { CONSENT_KEY, readConsent, track, type Consent } from '@/lib/analytics';

/**
 * Shown only when analytics is switched on (the layout does not render it otherwise).
 * Nothing is recorded before "Accept". The choice is kept in this browser's local storage.
 */
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const serverSnapshot = (): Consent | 'server' => 'server';

function choose(value: Exclude<Consent, 'unset'>) {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Storage is blocked: the notice will simply ask again next time.
  }
  listeners.forEach((listener) => listener());
}

export function CookieNotice() {
  const consent = useSyncExternalStore(subscribe, readConsent, serverSnapshot);
  const pathname = usePathname();

  useEffect(() => {
    if (consent === 'accepted') track('page_viewed', pathname);
  }, [consent, pathname]);

  if (consent !== 'unset') return null;

  return (
    <section
      aria-label="Cookies and analytics"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl rounded-card border border-line bg-surface p-4 shadow-lg"
    >
      <p className="text-[0.9375rem]">
        We would like to count page visits and form sends so we can improve this site. Nothing you type is
        ever recorded. See our{' '}
        <Link href="/legal/cookies" className="link">
          cookie policy
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={() => choose('accepted')}>
          Accept
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => choose('declined')}>
          No thanks
        </button>
      </div>
    </section>
  );
}
