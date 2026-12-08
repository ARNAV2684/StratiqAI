'use client';
/** Under every page's title (the redesign, step 3): when the numbers were last read, and from where. */
import Link from 'next/link';
import { useDataAge, useMaybeRun } from '../run-context';
import { useViewHref } from './view-href';

const SOURCES = [
  { name: 'QuickBooks', short: 'QB' },
  { name: 'Stripe', short: 'ST' },
] as const;

export function FreshLine() {
  const age = useDataAge();
  const run = useMaybeRun();
  const href = useViewHref();
  if (!age && !run) return null;
  const synced = age?.lastSynced ?? 'Sample company data';
  return (
    <p className="fresh no-print" data-slot="fresh">
      <span className="live" aria-hidden="true" />
      {/* On a phone or tablet the menu is folded away, so "Data as of" sits here too (S9.5.2). */}
      {age && (
        <span data-slot="data-age-row" className="min-w-0 flex-[1_1_calc(100%-40px)] lg:hidden">
          {age.line}
        </span>
      )}
      <span className={age ? 'hidden lg:inline' : undefined}>{synced}</span>
      {SOURCES.filter((s) => !age?.notConnected.includes(s.name)).map((s) => (
        <Link key={s.name} href={href('/connections')} className="src-chip">
          <i aria-hidden="true">{s.short}</i>
          {s.name}
        </Link>
      ))}
    </p>
  );
}
