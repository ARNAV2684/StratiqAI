/**
 * S7.6.1 · What the Connections page says about the company's QuickBooks, worked out from the
 * `connections` row and the latest `sync_runs` row. Pure: the page, the status route and the practice
 * tour all use it, and the tests check every state.
 *
 * Arnav's direction (29 Nov 2026): the same as the Stripe row (a status chip, last synced, "Refresh now",
 * "Disconnect" with a confirm box); before connecting, Intuit's official "Connect to QuickBooks" button;
 * under the row, the lines read and whether they match QuickBooks' own reports, naming any month that
 * doesn't. Intuit's rule (technical requirement 1.1): once connected, the button is hidden and a
 * disconnect link takes its place.
 */

export type QuickBooksState =
  | 'not-connected'
  | 'reading'
  | 'refreshing'
  | 'connected'
  | 'out-of-date'
  | 'needs-reconnect'
  | 'disconnected';

export interface QuickBooksStatusView {
  state: QuickBooksState;
  chip: { label: string; tone: 'gain' | 'warn' | 'arc' | 'mute' };
  /** ISO time of the last finished sync, or null. */
  lastSyncedAt: string | null;
  /** One plain line under the row, or null. */
  note: string | null;
  /** While the first load runs: "Reading QuickBooks… 182 records so far". */
  progress: string | null;
  /** Show Intuit's "Connect to QuickBooks" button (never while connected). */
  canConnect: boolean;
  canRefresh: boolean;
  canDisconnect: boolean;
}

export interface QuickBooksConnectionFacts {
  status: string;
  last_synced_at: string | null;
  disconnected_at: string | null;
  /** When Intuit's sign-in approval lapses if it is never refreshed. */
  refresh_token_expires_at: string | null;
}

export interface QuickBooksSyncFacts {
  kind: string;
  status: string;
  counts: unknown;
  started_at: string;
  finished_at: string | null;
  error: string | null;
}

/** After this long without a finished sync, the numbers may be out of date (a night missed, and more). */
export const STALE_AFTER_MS = 36 * 3600_000;
/** Warn this long before Intuit's approval lapses (S7.1.3). */
export const APPROVAL_WARNING_MS = 14 * 24 * 3600_000;

const number = (n: number) => n.toLocaleString('en-US');

function countsOf(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === 'number') out[k] = v;
  return out;
}

/** "Reading QuickBooks… 182 records so far": every record read so far in the first load. */
export function readingLine(countsValue: unknown): string {
  const counts = countsOf(countsValue);
  const total = Object.entries(counts)
    .filter(([k]) => k !== 'settings' && !k.startsWith('report:'))
    .reduce((n, [, v]) => n + v, 0);
  return total === 0 ? 'Reading QuickBooks…' : `Reading QuickBooks… ${number(total)} records so far`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Sep 2025" from "2025-09" (fixed names: the same on every machine). */
function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const name = m ? MONTHS[m - 1] : undefined;
  return y && name ? `${name} ${y}` : month;
}

/** "10 Mar 2027" (UTC, fixed month names). */
function dayName(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function listWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/** The match check in a few words: every month matches, or which months don't. */
export function matchLine(countsValue: unknown): string | null {
  const counts = countsOf(countsValue);
  if (!counts.tie_out_checks) return null;
  const months = Object.keys(counts)
    .filter((k) => k.startsWith('tie_out_gaps:') && (counts[k] ?? 0) > 0)
    .map((k) => k.slice('tie_out_gaps:'.length))
    .sort();
  if (months.length > 0)
    return `${listWords(months.map(monthName))} ${months.length === 1 ? 'doesn’t' : 'don’t'} match QuickBooks’ own reports. Treat ${months.length === 1 ? 'that month' : 'those months'} as unconfirmed while we look into it.`;
  if ((counts.tie_out_gaps ?? 0) > 0) return 'Some totals don’t match QuickBooks’ own reports.';
  return 'matches QuickBooks’ own reports.';
}

/** What the last finished sync did: lines read, and the match check. */
function resultLine(run: QuickBooksSyncFacts): string | null {
  if (run.status !== 'succeeded') return null;
  const counts = countsOf(run.counts);
  const lead = run.kind === 'first_load' ? 'First load finished' : 'Last sync';
  const lines = counts.ledger_lines;
  const match = matchLine(run.counts);
  const read =
    lines === undefined
      ? null
      : `${number(lines)} ledger ${lines === 1 ? 'line' : 'lines'} read from QuickBooks`;
  if (!read && !match) return `${lead}.`;
  if (!match) return `${lead}: ${read}.`;
  if (match.startsWith('matches')) return read ? `${lead}: ${read} · ${match}` : `${lead}: ${match}`;
  return read ? `${lead}: ${read}. ${match}` : `${lead}. ${match}`;
}

export function quickBooksStatusView(
  connection: QuickBooksConnectionFacts | null,
  latestRun: QuickBooksSyncFacts | null,
  nowMs: number,
): QuickBooksStatusView {
  const base = { lastSyncedAt: connection?.last_synced_at ?? null, progress: null, note: null };
  const off = { canConnect: false, canRefresh: false, canDisconnect: false };

  if (!connection || connection.status === 'pending')
    return {
      ...base,
      ...off,
      state: 'not-connected',
      chip: { label: 'Not connected', tone: 'mute' },
      note: 'Connect QuickBooks to see your books here.',
      canConnect: true,
    };

  if (connection.status === 'disconnected')
    return {
      ...base,
      ...off,
      state: 'disconnected',
      chip: { label: 'Disconnected', tone: 'mute' },
      note: 'Disconnected. The data already read is kept; it no longer updates.',
      canConnect: true,
    };

  // Intuit refused our tokens (the founder disconnected inside QuickBooks, or the approval lapsed).
  if (connection.status === 'error')
    return {
      ...base,
      ...off,
      state: 'needs-reconnect',
      chip: { label: 'Needs reconnecting', tone: 'warn' },
      note: 'QuickBooks stopped letting us read your books. Connect again to pick up where we left off; your numbers use the last good data until then.',
      canConnect: true,
      canDisconnect: true,
    };

  const running = latestRun?.status === 'running';
  if (running && (latestRun.kind === 'first_load' || !connection.last_synced_at))
    return {
      ...base,
      ...off,
      state: 'reading',
      chip: { label: 'Reading', tone: 'arc' },
      progress: readingLine(latestRun.counts),
      canDisconnect: true,
    };
  if (running)
    return {
      ...base,
      ...off,
      state: 'refreshing',
      chip: { label: 'Refreshing', tone: 'arc' },
      note: 'Checking QuickBooks for changes…',
      canDisconnect: true,
    };

  const failed = latestRun?.status === 'failed';
  const lastMs = connection.last_synced_at ? Date.parse(connection.last_synced_at) : null;
  const stale = lastMs === null || nowMs - lastMs > STALE_AFTER_MS;
  if (failed || stale) {
    const why = failed
      ? 'The last sync didn’t finish.'
      : lastMs === null
        ? 'QuickBooks hasn’t been read yet.'
        : 'QuickBooks hasn’t been read for more than a day.';
    return {
      ...base,
      ...off,
      state: 'out-of-date',
      chip: { label: 'May be out of date', tone: 'warn' },
      note: `${why} Your numbers use the last good data. Try Refresh now.`,
      canRefresh: true,
      canDisconnect: true,
    };
  }

  const expiresMs = connection.refresh_token_expires_at
    ? Date.parse(connection.refresh_token_expires_at)
    : null;
  const expiring = expiresMs !== null && expiresMs - nowMs < APPROVAL_WARNING_MS;
  const result = latestRun ? resultLine(latestRun) : null;
  return {
    ...base,
    ...off,
    state: 'connected',
    chip: { label: 'Connected', tone: 'gain' },
    note: expiring
      ? `${result ? `${result} ` : ''}Intuit’s approval to read your books runs out on ${dayName(expiresMs)}. If it does, connect QuickBooks again.`
      : result,
    canRefresh: true,
    canDisconnect: true,
  };
}

/** What came back from Intuit's page (`/connections?quickbooks=<result>`), in plain words. */
export function connectResultLine(result: string | null | undefined): string | null {
  switch (result) {
    case 'connected':
      return 'QuickBooks is connected. Reading your books now.';
    case 'cancelled':
      return 'You cancelled on Intuit’s page. Nothing was connected.';
    case 'invalid-state':
      return 'That connect link expired or was opened in another browser. Try again.';
    case 'wrong-company':
      return 'That connection was started for another company. Try again from here.';
    case 'signed-out':
      return 'Sign in, then connect QuickBooks again.';
    case 'not-allowed':
      return 'Only an owner or admin can connect QuickBooks.';
    case 'not-set-up':
      return 'Connecting QuickBooks isn’t set up on this server yet.';
    case 'production-off':
      return 'Connecting a real QuickBooks company isn’t switched on yet. Only Intuit’s practice companies can connect here.';
    case 'failed':
      return 'QuickBooks didn’t connect. Try again in a moment.';
    default:
      return null;
  }
}
