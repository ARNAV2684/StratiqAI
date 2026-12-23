import 'server-only';
import {
  listCompanies,
  listConnections,
  listInvites,
  listLeads,
  listOnboardingProgress,
  listSyncRuns,
  type Db,
} from '@stratiq/db';
import { attentionList, type AttentionItem } from './client-health';

/**
 * Three days of syncs answer "how did the newest one go?": an older one leaves the source out of date anyway.
 * shortcut: capped at 1,000 rows, about 100 clients. Past that, read only the newest sync per client in SQL.
 */
export const recentSyncs = (db: Db, nowMs: number) =>
  listSyncRuns(db, { sinceIso: new Date(nowMs - 3 * 24 * 3600_000).toISOString() });

/** Everything the console's first page needs to say who needs help, read as the signed-in staff member. */
export async function loadAttention(db: Db): Promise<AttentionItem[]> {
  const nowMs = Date.now();
  const [companies, connections, runs, invites, progress, leads] = await Promise.all([
    listCompanies(db),
    listConnections(db),
    recentSyncs(db, nowMs),
    listInvites(db),
    listOnboardingProgress(db),
    listLeads(db, { status: 'new' }),
  ]);
  return attentionList({ companies, connections, runs, invites, progress, leads }, nowMs);
}
