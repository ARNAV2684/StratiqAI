/**
 * What a return from Intuit's or Stripe's page means for onboarding (S4.2.4, S4.2.5). Pure.
 *
 * Only the person's own outcome moves a step: it connected, they cancelled, or the provider refused.
 * An expired link, another company's link or a server that isn't set up saves nothing; the page says it.
 */
import type { Row, Update } from '@stratiq/db';

export type ConnectSource = 'quickbooks' | 'stripe';

type Saved = Pick<Row<'onboarding_progress'>, 'quickbooks_status' | 'stripe_status' | 'first_sync_status'>;

export function connectOutcome(
  saved: Saved,
  source: ConnectSource,
  result: string,
  at: string,
): Update<'onboarding_progress'> | null {
  if (result !== 'connected' && result !== 'cancelled' && result !== 'failed') return null;
  // Trying again and stopping halfway doesn't undo a connection that works.
  if (result !== 'connected' && saved[`${source}_status`] === 'connected') return null;
  const step: Update<'onboarding_progress'> =
    source === 'quickbooks'
      ? { quickbooks_status: result, quickbooks_at: at }
      : { stripe_status: result, stripe_at: at };
  if (result !== 'connected' || saved.first_sync_status === 'done') return step;
  // The first load is asked for as soon as a source connects.
  return {
    ...step,
    first_sync_status: 'running',
    first_sync_started_at: at,
    first_sync_finished_at: null,
  };
}

/** The page a connect returns to: its onboarding step until onboarding is finished, then Connections. */
export const connectPage = (source: ConnectSource, onboarded: boolean): string =>
  onboarded ? '/connections' : `/onboarding/${source}`;
