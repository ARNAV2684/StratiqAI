/**
 * S4.2.6 · When a source was first read in full since it was connected: onboarding's first look waits
 * for it. Server key only, like the rest of this folder.
 */
import { unwrap } from '../queries/accounts';
import type { Db } from '../types';

/** When the first sync that worked finished, counting from `sinceIso`; null while there is none. */
export async function firstReadSince(
  db: Db,
  companyId: string,
  source: 'quickbooks' | 'stripe',
  sinceIso: string,
): Promise<string | null> {
  const row = unwrap(
    'connectors.firstRead',
    await db
      .from('sync_runs')
      .select('finished_at')
      .eq('company_id', companyId)
      .eq('source', source)
      .eq('status', 'succeeded')
      .gte('finished_at', sinceIso)
      .order('finished_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
  );
  return row?.finished_at ?? null;
}
