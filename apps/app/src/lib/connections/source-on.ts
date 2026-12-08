import type { QuickBooksState } from '@/lib/quickbooks/status';
import type { StripeState } from '@/lib/stripe-data/status';

type SourceState = QuickBooksState | StripeState;

/** Whether a source is connected, in the picture on Connections. */
export const sourceOn = (state: SourceState): boolean =>
  state !== 'not-connected' && state !== 'disconnected' && state !== 'needs-reconnect';

/** Whether a source is being read right now. */
export const sourceMoving = (state: SourceState): boolean => state === 'reading' || state === 'refreshing';
