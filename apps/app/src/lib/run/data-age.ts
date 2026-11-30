/**
 * S9.4.3 · "Data as of … · Last synced …", shown on every page of the app.
 *
 * - "Data as of" is the last day the saved run covers (`engine_runs.as_of`).
 * - "Last synced" is the newest finished sync of the company's connections (Stripe, QuickBooks), in the
 *   company's own time zone. The practice company never syncs: its line says "Practice numbers".
 * - A company still being read has no data date yet.
 *
 * Pure: picks and formats dates, never works a number out.
 */
import { dayLong } from '@stratiq/ui/nova';
import { syncedAtLabel } from '@/lib/stripe-data/status';
import type { CompanyRun } from './company-run';

export interface DataAge {
  /** "Data as of Thu, 19 Nov 2026", or "Still reading your books" before the first run. */
  dataAsOf: string;
  /** "Last synced 30 Nov 2026, 7:35 am", "Not synced yet", or "Practice numbers". */
  lastSynced: string;
  line: string;
}

/** The newest of the given ISO times, or null when there is none. */
function newest(times: readonly (string | null)[]): string | null {
  let best: string | null = null;
  for (const t of times) if (t && (best === null || Date.parse(t) > Date.parse(best))) best = t;
  return best;
}

export function dataAge(run: CompanyRun, syncedAt: readonly (string | null)[], timeZone: string): DataAge {
  const dataAsOf =
    run.state === 'ready' ? `Data as of ${dayLong(run.run.company.data_as_of)}` : 'Still reading your books';
  const last = newest(syncedAt);
  const lastSynced =
    run.state === 'ready' && run.run.meta.is_mock
      ? 'Practice numbers'
      : last
        ? `Last synced ${syncedAtLabel(last, timeZone)}`
        : 'Not synced yet';
  return { dataAsOf, lastSynced, line: `${dataAsOf} · ${lastSynced}` };
}
