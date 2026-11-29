import 'server-only';
import { getQuickBooksConnection, latestQuickBooksSyncRun } from '@stratiq/db/connectors';
import type { Db } from '@stratiq/db';
import { quickBooksStatusView, type QuickBooksStatusView } from './status';

/** The QuickBooks status for one company, read with the server's key after the caller's access is checked. */
export async function loadQuickBooksStatus(db: Db, companyId: string): Promise<QuickBooksStatusView> {
  const [connection, run] = await Promise.all([
    getQuickBooksConnection(db, companyId),
    latestQuickBooksSyncRun(db, companyId),
  ]);
  return quickBooksStatusView(connection, run, Date.now());
}
