/**
 * S6.5.1, S6.5.2 · What the Connections page says about the company's Stripe, worked out from the
 * `connections` row and the latest `sync_runs` row. Pure: the page, the status route and the design
 * gallery all use it, and the tests check every state.
 *
 * Arnav's direction (27 Nov 2026): the status lives in the Stripe row of the "Connected" table; while
 * the first load runs, a short line says what is read so far; Disconnect asks first.
 */

export type StripeState =
  'not-connected' | 'reading' | 'refreshing' | 'connected' | 'out-of-date' | 'disconnected';

export interface StripeStatusView {
  state: StripeState;
  /** The chip's words and colour. */
  chip: { label: string; tone: 'gain' | 'warn' | 'arc' | 'mute' };
  /** ISO time of the last finished sync, or null. */
  lastSyncedAt: string | null;
  /** One plain line under the row, or null. */
  note: string | null;
  /** While reading: "Reading invoices… 1,240 so far". */
  progress: string | null;
  /** Show "Refresh now". */
  canRefresh: boolean;
  /** Show "Connect Stripe" (or "Reconnect"): one-click through the StratiqAI Stripe App. */
  canConnect: boolean;
  /** Show "Disconnect". */
  canDisconnect: boolean;
}

/** The parts of the `connections` row the page needs. */
export interface StripeConnectionFacts {
  status: string;
  last_synced_at: string | null;
  disconnected_at: string | null;
}

/** The parts of the latest `sync_runs` row the page needs. */
export interface StripeSyncFacts {
  kind: string;
  status: string;
  counts: unknown;
  started_at: string;
  finished_at: string | null;
  error: string | null;
}

/** After this long without a finished sync, the numbers may be out of date (a night missed, and more). */
export const STALE_AFTER_MS = 36 * 3600_000;

/** The order the first load reads in, and the words for each. */
const READ_ORDER: readonly [string, string][] = [
  ['customer', 'customers'],
  ['product', 'products'],
  ['price', 'prices'],
  ['coupon', 'coupons'],
  ['subscription', 'subscriptions'],
  ['invoice', 'invoices'],
  ['charge', 'charges'],
  ['refund', 'refunds'],
  ['payout', 'payouts'],
  ['balance_transaction', 'balance transactions'],
  ['dispute', 'disputes'],
  ['credit_note', 'credit notes'],
];

const number = (n: number) => n.toLocaleString('en-US');

function countsOf(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === 'number') out[k] = v;
  return out;
}

/** "Reading invoices… 1,240 so far": the latest kind of record reached, and everything read so far. */
export function readingLine(countsValue: unknown): string {
  const counts = countsOf(countsValue);
  let current = READ_ORDER[0]?.[1] ?? 'your records';
  let total = 0;
  for (const [type, words] of READ_ORDER) {
    if (counts[type] === undefined) continue;
    current = words;
    total += counts[type];
  }
  return total === 0 ? `Reading ${current}…` : `Reading ${current}… ${number(total)} so far`;
}

/** What the last finished sync did, in a few words. */
function resultLine(run: StripeSyncFacts): string | null {
  if (run.status !== 'succeeded') return null;
  const counts = countsOf(run.counts);
  if (run.kind === 'first_load') {
    const read = READ_ORDER.reduce((sum, [type]) => sum + (counts[type] ?? 0), 0);
    return `First load finished: ${number(read)} records read.`;
  }
  const events = counts.events ?? 0;
  return events === 0
    ? 'Last sync: no changes in Stripe.'
    : `Last sync: ${number(events)} ${events === 1 ? 'change' : 'changes'} from Stripe since the sync before.`;
}

export function stripeStatusView(
  connection: StripeConnectionFacts | null,
  latestRun: StripeSyncFacts | null,
  nowMs: number,
): StripeStatusView {
  const base = { lastSyncedAt: connection?.last_synced_at ?? null, progress: null, note: null };

  if (!connection || connection.status === 'pending')
    return {
      ...base,
      state: 'not-connected',
      chip: { label: 'Not connected', tone: 'mute' },
      note: 'Connect Stripe to see your revenue here.',
      canRefresh: false,
      canConnect: true,
      canDisconnect: false,
    };

  if (connection.status === 'disconnected')
    return {
      ...base,
      state: 'disconnected',
      chip: { label: 'Disconnected', tone: 'mute' },
      note: 'Disconnected. The data already read is kept; it no longer updates.',
      canRefresh: false,
      canConnect: true,
      canDisconnect: false,
    };

  const running = latestRun?.status === 'running';
  if (running && (latestRun.kind === 'first_load' || !connection.last_synced_at))
    return {
      ...base,
      state: 'reading',
      chip: { label: 'Reading', tone: 'arc' },
      progress: readingLine(latestRun.counts),
      canRefresh: false,
      canConnect: false,
      canDisconnect: true,
    };
  if (running)
    return {
      ...base,
      state: 'refreshing',
      chip: { label: 'Refreshing', tone: 'arc' },
      note: 'Checking Stripe for changes…',
      canRefresh: false,
      canConnect: false,
      canDisconnect: true,
    };

  const failed = latestRun?.status === 'failed';
  const lastMs = connection.last_synced_at ? Date.parse(connection.last_synced_at) : null;
  const stale = lastMs === null || nowMs - lastMs > STALE_AFTER_MS;
  if (connection.status === 'error' || failed || stale) {
    // `error`: Stripe stopped letting us read (the app was uninstalled, or its approval ran out).
    if (connection.status === 'error')
      return {
        ...base,
        state: 'out-of-date',
        chip: { label: 'May be out of date', tone: 'warn' },
        note: 'Stripe stopped letting StratiqAI read it. Your numbers use the last good data. Reconnect Stripe to bring them up to date.',
        canRefresh: false,
        canConnect: true,
        canDisconnect: true,
      };
    const why = failed
      ? 'The last sync didn’t finish.'
      : lastMs === null
        ? 'Stripe hasn’t been read yet.'
        : 'Stripe hasn’t been read for more than a day.';
    return {
      ...base,
      state: 'out-of-date',
      chip: { label: 'May be out of date', tone: 'warn' },
      note: `${why} Your numbers use the last good data. Try Refresh now.`,
      canRefresh: true,
      canConnect: false,
      canDisconnect: true,
    };
  }

  return {
    ...base,
    state: 'connected',
    chip: { label: 'Connected', tone: 'gain' },
    note: latestRun ? resultLine(latestRun) : null,
    canRefresh: true,
    canConnect: false,
    canDisconnect: true,
  };
}

/** What came back from Stripe's page (`?stripe=<result>`), in plain words. */
export function stripeConnectResultLine(result: string | null | undefined): string | null {
  switch (result) {
    case 'connected':
      return 'Stripe is connected. Reading your revenue now.';
    case 'cancelled':
      return 'You cancelled on Stripe’s page. Nothing was connected.';
    case 'invalid-state':
      return 'That connect link expired or was opened in another browser. Try again.';
    case 'wrong-company':
      return 'That connection was started for another company. Try again from here.';
    case 'signed-out':
      return 'Sign in, then connect Stripe again.';
    case 'not-allowed':
      return 'Only an owner or admin can connect Stripe.';
    case 'not-set-up':
      return 'Connecting Stripe isn’t set up on this server yet.';
    case 'failed':
      return 'Stripe didn’t connect. Try again in a moment.';
    default:
      return null;
  }
}

/** "27 Nov 2026, 1:45 AM" in the company's own timezone. */
export function syncedAtLabel(iso: string | null, timeZone: string): string {
  if (!iso) return 'Not yet';
  try {
    const when = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    }).format(new Date(iso));
    // Review fix 18 (6 Dec 2026): the company's time zone is named ("PST"), so a sync late on 4 Dec in
    // California isn't read as a stale 4 Dec from India, where it was already 5 Dec.
    const zone = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
      .formatToParts(new Date(iso))
      .find((p) => p.type === 'timeZoneName')?.value;
    return zone ? `${when} ${zone}` : when;
  } catch {
    return new Date(iso).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }
}
