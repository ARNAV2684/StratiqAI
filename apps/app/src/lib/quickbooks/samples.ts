import { quickBooksStatusView, type QuickBooksState, type QuickBooksStatusView } from './status';

/**
 * Made-up facts for each state of the QuickBooks row, for the practice tour
 * (`/design/app/connections?quickbooks=<state>`): Arnav reviews every state without a real connection.
 * They go through the same `quickBooksStatusView` as live data. Nothing here is anyone's data.
 */
const NOW = Date.parse('2026-11-27T10:00:00Z');
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const daysAhead = (d: number) => new Date(NOW + d * 24 * 3600_000).toISOString();

export const QUICKBOOKS_SAMPLE_STATES: readonly QuickBooksState[] = [
  'connected',
  'reading',
  'refreshing',
  'out-of-date',
  'needs-reconnect',
  'disconnected',
  'not-connected',
];

/** Extra sample: a month that doesn't match QuickBooks' own reports. */
export const QUICKBOOKS_SAMPLE_EXTRAS = ['mismatch'] as const;

export function quickBooksSampleView(state: QuickBooksState | 'mismatch'): QuickBooksStatusView {
  const connected = {
    status: 'connected',
    last_synced_at: hoursAgo(8),
    disconnected_at: null,
    refresh_token_expires_at: daysAhead(90),
  };
  const run = (over: Partial<Parameters<typeof quickBooksStatusView>[1] & object>) => ({
    kind: 'nightly',
    status: 'succeeded',
    counts: { ledger_lines: 933, tie_out_checks: 175, tie_out_gaps: 0 } as Record<string, number>,
    started_at: hoursAgo(8),
    finished_at: hoursAgo(8),
    error: null,
    ...over,
  });
  switch (state) {
    case 'connected':
      return quickBooksStatusView(connected, run({}), NOW);
    case 'mismatch':
      return quickBooksStatusView(
        connected,
        run({
          counts: { ledger_lines: 933, tie_out_checks: 175, tie_out_gaps: 2, 'tie_out_gaps:2025-09': 2 },
        }),
        NOW,
      );
    case 'reading':
      return quickBooksStatusView(
        { ...connected, last_synced_at: null },
        run({
          kind: 'first_load',
          status: 'running',
          counts: { settings: 2, Account: 90, Customer: 29, Vendor: 26, Invoice: 9 },
          finished_at: null,
        }),
        NOW,
      );
    case 'refreshing':
      return quickBooksStatusView(
        connected,
        run({ kind: 'refresh', status: 'running', finished_at: null }),
        NOW,
      );
    case 'out-of-date':
      return quickBooksStatusView(
        connected,
        run({ status: 'failed', error: 'The sync stopped: QuickBooks could not be reached' }),
        NOW,
      );
    case 'needs-reconnect':
      return quickBooksStatusView({ ...connected, status: 'error' }, run({}), NOW);
    case 'disconnected':
      return quickBooksStatusView(
        {
          status: 'disconnected',
          last_synced_at: hoursAgo(30),
          disconnected_at: hoursAgo(2),
          refresh_token_expires_at: null,
        },
        null,
        NOW,
      );
    default:
      return quickBooksStatusView(null, null, NOW);
  }
}
