import 'server-only';
import { getStripeConnection, latestStripeSyncRun } from '@stratiq/db/connectors';
import type { Db } from '@stratiq/db';
import { stripeStatusView, type StripeStatusView } from './status';

/** The Stripe status for one company, read with the signed-in person's own client. */
export async function loadStripeStatus(db: Db, companyId: string): Promise<StripeStatusView> {
  const [connection, run] = await Promise.all([
    getStripeConnection(db, companyId),
    latestStripeSyncRun(db, companyId),
  ]);
  return stripeStatusView(connection, run, Date.now());
}
