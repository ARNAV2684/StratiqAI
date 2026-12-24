import 'server-only';
import type { Db } from '@stratiq/db';
import {
  getQuickBooksConnection,
  getStripeConnection,
  recentQuickBooksSyncs,
  recentStripeSyncs,
} from '@stratiq/db/connectors';
import {
  inngest,
  QUICKBOOKS_SYNC_EVENT,
  STRIPE_SYNC_EVENT,
  type QuickBooksSyncRequest,
  type StripeSyncRequest,
} from '@stratiq/jobs';
import { requestQuickBooksRefresh } from '@/lib/quickbooks/refresh';
import { requestStripeRefresh } from '@/lib/stripe-data/refresh';

/**
 * "Refresh now" for one company, after the caller's access is checked: the client's own button and our
 * team's in the admin console. `db` is their own client: the database lets a company's members and our staff
 * read its connection and syncs. Both share the company's limit (every 5 minutes, 12 a day).
 */
export function refreshNow(db: Db, companyId: string, source: 'quickbooks' | 'stripe') {
  const nowMs = Date.now();
  if (source === 'quickbooks')
    return requestQuickBooksRefresh({
      nowMs,
      connected: async () => (await getQuickBooksConnection(db, companyId))?.status === 'connected',
      recent: (sinceIso) => recentQuickBooksSyncs(db, companyId, sinceIso),
      start: async () => {
        const data: QuickBooksSyncRequest = { companyId, kind: 'refresh' };
        await inngest.send({ name: QUICKBOOKS_SYNC_EVENT, data });
      },
    });
  return requestStripeRefresh({
    nowMs,
    connected: async () => (await getStripeConnection(db, companyId))?.status === 'connected',
    recent: (sinceIso) => recentStripeSyncs(db, companyId, sinceIso),
    start: async () => {
      const data: StripeSyncRequest = { companyId, kind: 'refresh' };
      await inngest.send({ name: STRIPE_SYNC_EVENT, data });
    },
  });
}
