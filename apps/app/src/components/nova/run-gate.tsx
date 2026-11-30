'use client';
/**
 * S9 chunk A (part of S9.5.1) · Before a company's first run finishes, every page that shows numbers shows
 * "Still reading your books" instead, with no numbers at all (Arnav, 30 Nov 2026: "A clear 'still reading'
 * screen"). Connections and Settings need no numbers, so they stay open: that's where the founder connects
 * QuickBooks and Stripe.
 */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PageHeader } from '@stratiq/ui/nova';
import { useAppHref, useDataAge, useMaybeRun } from './run-context';
import { useViewHref } from './shell/view-href';

/** The pages that work before there is a run. */
export const OPEN_WITHOUT_RUN = ['/connections', '/settings'] as const;

export function RunGate({ children }: { children: ReactNode }) {
  const run = useMaybeRun();
  const path = usePathname();
  const href = useAppHref();
  const open = OPEN_WITHOUT_RUN.some((p) => path === href(p) || path.startsWith(`${href(p)}/`));
  if (run || open) return <>{children}</>;
  return <StillReading />;
}

export function StillReading() {
  const age = useDataAge();
  const href = useViewHref();
  return (
    <div data-slot="still-reading">
      <PageHeader
        title="Still reading your books"
        sub="Nova is reading QuickBooks and Stripe and checking every figure. Your numbers appear here as soon as they’re ready, and nothing is shown before then, so nothing you see is a guess."
      />
      <div className="panel max-w-2xl p-lg">
        <h2 className="text-lg">What happens next</h2>
        <ol className="mt-sm list-decimal space-y-2xs pl-md text-sm text-ink-2">
          <li>Nova reads up to 24 months of your books and your Stripe account, read-only.</li>
          <li>It checks the figures against each other before showing any of them.</li>
          <li>Your runway, cash, burn and MRR appear on every page, ready to click into.</li>
        </ol>
        {age && <p className="mt-md text-xs text-muted">{age.lastSynced}</p>}
        <Link href={href('/connections')} className="btn mt-md">
          See your connections
        </Link>
      </div>
    </div>
  );
}
