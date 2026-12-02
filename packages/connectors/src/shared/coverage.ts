import type { Source } from './types';

/**
 * What period a company's data covers: the `data_coverage` note (S5.2's table) the engine's loader
 * needs before it will run. Found missing on 3 Dec 2026 (lesson E82): no live sync wrote it, so no
 * live company ever got a run; until then only the fixture scripts did.
 *
 * Worked out after every sync from what is actually stored, never typed in (Arnav, 3 Dec 2026):
 * - **Books start** (`covered_from`) is the first day with a stored QuickBooks ledger entry, not the
 *   start of the window we read: "First day with an entry". A company whose books begin in June never
 *   gets empty months counted as months of zero.
 * - **Up to date as of** (`data_as_of`) is the day before the older of the connected sources' last
 *   successful syncs, in the company's own timezone: "Day before the older sync". Both sources have
 *   then read the whole of that day, so a month never looks finished while one source is behind.
 *
 * Nothing here touches the database: the facts are read and the note saved in `@stratiq/db/connectors`.
 */

export interface CoverageFacts {
  /** The first day (`YYYY-MM-DD`) with a stored, not-deleted QuickBooks ledger line, or null. */
  firstBooksDay: string | null;
  /** Each source with a working connection, and when its latest successful sync started (or null). */
  connected: readonly { source: Source; lastGoodSyncStartedAt: string | null }[];
  /** The company's timezone (IANA). An unknown one counts as UTC. */
  timezone: string;
}

export interface DataCoverage {
  coveredFrom: string;
  dataAsOf: string;
}

/** Why there is no note to write. The existing note, if any, is left as it is. */
export type NoCoverage =
  | 'no books stored yet'
  | 'QuickBooks is not connected'
  | 'a connected source has not finished a sync yet'
  | 'no whole day is covered yet';

/** The calendar day (`YYYY-MM-DD`) an instant falls on in a timezone. An unknown timezone counts as UTC. */
export function localDay(instant: string, timezone: string): string {
  const at = new Date(instant);
  if (Number.isNaN(at.getTime())) throw new Error(`coverage: not a time: ${instant}`);
  let zone = timezone;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: zone });
  } catch {
    zone = 'UTC';
  }
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

/** The day before a `YYYY-MM-DD` day. */
export function dayBefore(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** The note to write, or the reason there is none. */
export function dataCoverage(facts: CoverageFacts): DataCoverage | NoCoverage {
  if (facts.firstBooksDay === null) return 'no books stored yet';
  if (!facts.connected.some((c) => c.source === 'quickbooks')) return 'QuickBooks is not connected';
  let dataAsOf: string | null = null;
  for (const c of facts.connected) {
    if (c.lastGoodSyncStartedAt === null) return 'a connected source has not finished a sync yet';
    const through = dayBefore(localDay(c.lastGoodSyncStartedAt, facts.timezone));
    if (dataAsOf === null || through < dataAsOf) dataAsOf = through;
  }
  if (dataAsOf === null || dataAsOf < facts.firstBooksDay) return 'no whole day is covered yet';
  return { coveredFrom: facts.firstBooksDay, dataAsOf };
}
