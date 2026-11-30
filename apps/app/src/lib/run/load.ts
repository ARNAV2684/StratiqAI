import 'server-only';
/**
 * S9 chunk A · What the signed-in app hands its screens: the company's run (or none yet), its
 * "Data as of … · Last synced …" line, and whether it is a test company.
 *
 * The run is read with the signed-in person's own client, so the database's policies decide what they can
 * read (S8.7.3). The last sync times are read like the Connections page reads them: with the server's key,
 * after the session has been checked, for the session's own company only.
 */
import { supabaseEngineReadSource } from '@stratiq/db/engine-runs';
import { getQuickBooksConnection, getStripeConnection } from '@stratiq/db/connectors';
import type { SavedRun } from '@stratiq/mock-run';
import type { MemberSession } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { companyRun, isPracticeCompany } from './company-run';
import { dataAge, type DataAge } from './data-age';

export interface AppRun {
  /** The company's run, or null while its books are still being read. */
  run: SavedRun | null;
  age: DataAge;
  isTestCompany: boolean;
}

export async function loadAppRun(session: MemberSession): Promise<AppRun> {
  const company = session.membership.company;
  const found = await companyRun(supabaseEngineReadSource(await createClient()), {
    id: company.id,
    name: company.name,
    isTest: company.is_test,
  });
  let synced: (string | null)[] = [];
  // The practice company never syncs: its line says "Practice numbers".
  if (!isPracticeCompany(company.id)) {
    const db = createAdminClient({ userId: session.user.id });
    const [stripe, quickbooks] = await Promise.all([
      getStripeConnection(db, company.id),
      getQuickBooksConnection(db, company.id),
    ]);
    synced = [stripe?.last_synced_at ?? null, quickbooks?.last_synced_at ?? null];
  }
  return {
    run: found.state === 'ready' ? found.run : null,
    age: dataAge(found, synced, company.timezone),
    isTestCompany: company.is_test,
  };
}
