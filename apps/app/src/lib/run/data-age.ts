/**
 * S9.4.3 · "Data as of … · Last synced …", shown on every page of the app.
 *
 * - "Data as of" is the last day the saved run covers (`engine_runs.as_of`).
 * - "Last synced" is the newest finished sync of the company's connections (Stripe, QuickBooks), in the
 *   company's own time zone. The practice company never syncs: its line says "Sample company data"
 *   (Anshuman's review, item 2, agreed 2 Dec 2026).
 * - A company still being read has no data date yet.
 * - S9 piece F (S9.5.1): when a newer update than the numbers shown failed, a note says so (Arnav, 1 Dec
 *   2026: "Last good numbers + a note"); and the sources that aren't connected yet, for the partial note.
 *
 * Pure: picks and formats dates, never works a number out.
 */
import { dayLong } from '@stratiq/ui/nova';
import { syncedAtLabel } from '@/lib/stripe-data/status';
import type { CompanyRun } from './company-run';

/** A source the numbers come from. */
export type DataSource = 'Stripe' | 'QuickBooks';

export interface DataAge {
  /** "Data as of Thu, 19 Nov 2026", or "Still reading your books" before the first run. */
  dataAsOf: string;
  /** "Last synced 30 Nov 2026, 7:35 am", "Not synced yet", or "Sample company data". */
  lastSynced: string;
  line: string;
  /** "Your latest update didn’t finish (1 Dec). These numbers are from 29 Nov.", or null. */
  failedUpdate: string | null;
  /** The sources not connected yet (Stripe first), so the numbers from them are missing. */
  notConnected: DataSource[];
}

/** '1 Dec' for an ISO time, in the company's time zone. */
function shortDay(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone }).format(new Date(iso));
}

/** The newest of the given ISO times, or null when there is none. */
function newest(times: readonly (string | null)[]): string | null {
  let best: string | null = null;
  for (const t of times) if (t && (best === null || Date.parse(t) > Date.parse(best))) best = t;
  return best;
}

export function dataAge(
  run: CompanyRun,
  syncedAt: readonly (string | null)[],
  timeZone: string,
  notConnected: readonly DataSource[] = [],
): DataAge {
  const dataAsOf =
    run.state === 'ready' ? `Data as of ${dayLong(run.run.company.data_as_of)}` : 'Still reading your books';
  const last = newest(syncedAt);
  const lastSynced =
    run.state === 'ready' && run.run.meta.is_mock
      ? 'Sample company data'
      : last
        ? `Last synced ${syncedAtLabel(last, timeZone)}`
        : 'Not synced yet';
  const failedUpdate = !run.failedAt
    ? null
    : run.state === 'ready'
      ? `Your latest update didn’t finish (${shortDay(run.failedAt, timeZone)}). These numbers are from ${shortDay(`${run.run.company.data_as_of}T12:00:00Z`, 'UTC')}.`
      : `Your first update didn’t finish (${shortDay(run.failedAt, timeZone)}). Nova tries again at the next sync.`;
  const missing = (['Stripe', 'QuickBooks'] as const).filter((s) => notConnected.includes(s));
  return { dataAsOf, lastSynced, line: `${dataAsOf} · ${lastSynced}`, failedUpdate, notConnected: missing };
}
