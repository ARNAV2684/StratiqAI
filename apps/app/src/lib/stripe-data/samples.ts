import { stripeStatusView, type StripeState, type StripeStatusView } from './status';

/**
 * Made-up facts for each state of the Stripe row, for the practice tour
 * (`/design/app/connections?stripe=<state>`): Arnav reviews every state without a real connection.
 * They go through the same `stripeStatusView` as live data. Nothing here is anyone's data.
 */
const NOW = Date.parse('2026-11-27T10:00:00Z');
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();

export const STRIPE_SAMPLE_STATES: readonly StripeState[] = [
  'connected',
  'reading',
  'refreshing',
  'out-of-date',
  'disconnected',
  'not-connected',
];

export function stripeSampleView(state: StripeState): StripeStatusView {
  const connected = { status: 'connected', last_synced_at: hoursAgo(8), disconnected_at: null };
  const run = (over: Partial<Parameters<typeof stripeStatusView>[1] & object>) => ({
    kind: 'nightly',
    status: 'succeeded',
    counts: { events: 3 },
    started_at: hoursAgo(8),
    finished_at: hoursAgo(8),
    error: null,
    ...over,
  });
  switch (state) {
    case 'connected':
      return stripeStatusView(connected, run({}), NOW);
    case 'reading':
      return stripeStatusView(
        { status: 'connected', last_synced_at: null, disconnected_at: null },
        run({
          kind: 'first_load',
          status: 'running',
          counts: { customer: 212, product: 4, price: 9, coupon: 2, subscription: 240, invoice: 773 },
          finished_at: null,
        }),
        NOW,
      );
    case 'refreshing':
      return stripeStatusView(connected, run({ kind: 'refresh', status: 'running', finished_at: null }), NOW);
    case 'out-of-date':
      return stripeStatusView(
        connected,
        run({ status: 'failed', error: 'The sync stopped: Stripe could not be reached' }),
        NOW,
      );
    case 'disconnected':
      return stripeStatusView(
        { status: 'disconnected', last_synced_at: hoursAgo(30), disconnected_at: hoursAgo(2) },
        null,
        NOW,
      );
    default:
      return stripeStatusView(null, null, NOW);
  }
}
