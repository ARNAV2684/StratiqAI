'use client';
/**
 * S9 chunk A (part of S9.5.1) · Before a company's first run finishes, every page that shows numbers shows
 * "Still reading your books" instead, with no numbers at all (Arnav, 30 Nov 2026: "A clear 'still reading'
 * screen"). Connections and Settings need no numbers, so they stay open: that's where the founder connects
 * QuickBooks and Stripe.
 *
 * S9 piece F (S9.5.1), Arnav's choices of 1 Dec 2026:
 * - a failed update: the last good numbers stay, with a note on top ("Last good numbers + a note");
 * - partial data: a note on each page that reads a source not connected yet, with a link to connect it;
 * - a run the screens can't read: a friendly box in the page area, the menu and top bar stay ("Friendly
 *   box, menu stays"). The same box is the page-level error (`app/(app)/error.tsx`).
 *
 * The redesign, step 6: the notes and the box are glass, and "still reading" is a dark card with Nova at work.
 */
import type { ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PageHeader, useNova } from '@stratiq/ui/nova';
import { Smoke } from '@/components/look/smoke';
import type { DataSource } from '@/lib/run/data-age';
import { useAppHref, useDataAge, useMaybeRun } from './run-context';
import { useViewHref } from './shell/view-href';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), { ssr: false });

/**
 * The pages that work before there is a run. Ask Nova too (S11.4.1; Arnav, 2 Dec 2026: "Open it, like
 * Connections"): the drawer already answers before the first run, so its saved chats have a page to open on.
 * Nova's answers there say the numbers aren't ready; the page shows no number of its own.
 */
export const OPEN_WITHOUT_RUN = ['/connections', '/settings', '/ask'] as const;

/** Which sources each page's numbers come from, for the partial note. */
export const PAGE_SOURCES: Readonly<Record<string, readonly DataSource[]>> = {
  '/command': ['Stripe', 'QuickBooks'],
  '/forecast': ['QuickBooks'],
  '/health-check': ['Stripe', 'QuickBooks'],
  '/revenue': ['Stripe'],
  '/spending': ['QuickBooks'],
  '/lab': ['QuickBooks'],
  '/report': ['Stripe', 'QuickBooks'],
  '/visuals': ['Stripe', 'QuickBooks'],
  '/rows': ['Stripe', 'QuickBooks'],
};

/** What is missing when a source isn't connected, in the founder's words. */
const MISSING: Record<DataSource, string> = {
  Stripe: 'MRR, subscribers and customers',
  QuickBooks: 'cash, spending and profit and loss',
};

export function RunGate({ children, broken = false }: { children: ReactNode; broken?: boolean }) {
  const run = useMaybeRun();
  const path = usePathname();
  const href = useAppHref();
  const open = OPEN_WITHOUT_RUN.some((p) => path === href(p) || path.startsWith(`${href(p)}/`));
  if (open) return <>{children}</>;
  if (broken) return <CouldNotLoad />;
  if (!run) return <StillReading />;
  const page = Object.keys(PAGE_SOURCES).find((p) => path === href(p) || path.startsWith(`${href(p)}/`));
  return (
    <>
      <RunNotes sources={page ? (PAGE_SOURCES[page] ?? []) : []} />
      {children}
    </>
  );
}

/** The failed-update note and the partial-data notes, above the page. Nothing when all is well. */
export function RunNotes({ sources }: { sources: readonly DataSource[] }) {
  const age = useDataAge();
  const href = useViewHref();
  const missing = (age?.notConnected ?? []).filter((s) => sources.includes(s));
  if (!age?.failedUpdate && missing.length === 0) return null;
  return (
    <div className="page-notes mb-md space-y-xs" data-slot="run-notes">
      {age?.failedUpdate && (
        <p role="status" data-slot="failed-update" className="note bad">
          {age.failedUpdate}{' '}
          <Link href={href('/connections')} className="link font-medium">
            See your connections
          </Link>
        </p>
      )}
      {missing.map((s) => (
        <p key={s} role="note" data-slot="partial-data" className="note">
          {s} isn’t connected yet, so {MISSING[s]} from {s} are missing here.{' '}
          <Link href={href('/connections')} className="link font-medium">
            Connect {s}
          </Link>
        </p>
      ))}
    </div>
  );
}

/** The friendly box when a page can't load its numbers: the menu and top bar stay around it. */
export function CouldNotLoad({ retry }: { retry?: () => void }) {
  const href = useViewHref();
  return (
    <div data-slot="could-not-load">
      <PageHeader
        title="This page couldn’t load"
        sub="Something went wrong on our side while reading your numbers. Your numbers are safe, and nothing was changed."
      />
      <div className="panel card max-w-2xl">
        <p className="text-md text-ink-2">
          Try again in a moment. If it keeps happening, tell us and we’ll look into it.
        </p>
        <div className="mt-md flex flex-wrap gap-sm">
          <button
            type="button"
            className="btn btn-primary"
            onClick={retry ?? (() => window.location.reload())}
          >
            Try again
          </button>
          <Link href={href('/command')} className="btn btn-quiet">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export function StillReading() {
  const age = useDataAge();
  const href = useViewHref();
  const novaOn = useNova((s) => s.novaOn);
  return (
    <div data-slot="still-reading" className="stack">
      <PageHeader
        title="Still reading your books"
        sub="Nova is reading QuickBooks and Stripe and checking every figure. Your numbers appear here as soon as they’re ready, and nothing is shown before then, so nothing you see is a guess."
      />
      {age?.failedUpdate && (
        <p role="status" data-slot="failed-update" className="note bad">
          {age.failedUpdate}
        </p>
      )}
      <section className="panel deep plasma card" style={{ ['--smoke' as string]: 0.4 }}>
        <Smoke />
        <div className="waiting">
          {novaOn && (
            <div className="waiting-orb" aria-hidden="true">
              <NovaOrb mood="thinking" size={220} />
            </div>
          )}
          <div>
            <h2>What happens next</h2>
            <ol className="steps mt-xs">
              {NEXT.map((text, i) => (
                <li key={text}>
                  <span className="num">{i + 1}</span>
                  {text}
                </li>
              ))}
            </ol>
            {age && <p className="sub mt-sm">{age.lastSynced}</p>}
            <Link href={href('/connections')} className="btn mt-md">
              See your connections
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const NEXT = [
  'Nova reads up to 24 months of your books and your Stripe account, read-only.',
  'It checks the figures against each other before showing any of them.',
  'Your runway, cash, burn and MRR appear on every page, ready to click into.',
];
