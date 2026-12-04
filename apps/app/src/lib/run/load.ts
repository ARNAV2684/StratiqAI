import 'server-only';
/**
 * S9 chunk A · What the signed-in app hands its screens: the company's run (or none yet), its
 * "Data as of … · Last synced …" line, and whether it is a test company.
 *
 * The run is read with the signed-in person's own client, so the database's policies decide what they can
 * read (S8.7.3). The last sync times are read like the Connections page reads them: with the server's key,
 * after the session has been checked, for the session's own company only.
 *
 * S9 piece F (S9.5.1):
 * - a failed update newer than the numbers is read with the same signed-in client (the any-status read);
 * - the sources not connected yet come with the age line, for the partial note;
 * - a saved run the screens can't read (an unknown case, unit or trigger) no longer takes the app down:
 *   the pages that need numbers show a friendly "couldn't load" box inside the shell (Arnav, 1 Dec 2026:
 *   "Friendly box, menu stays"), and the error goes to error monitoring (off without its key).
 */
import { supabaseEngineReadSource, supabaseRunAttempts, supabaseRunPairs } from '@stratiq/db/engine-runs';
import { getQuickBooksConnection, getStripeConnection } from '@stratiq/db/connectors';
import type { SavedRun } from '@stratiq/mock-run';
import type { MemberSession } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { env } from '@/env';
import { createErrorReporter } from '@/lib/monitoring';
import { createClient } from '@/lib/supabase/server';
import { companyRun, isPracticeCompany, type CompanyRun } from './company-run';
import { dataAge, type DataAge, type DataSource } from './data-age';
import { withRealFacts } from './real-facts';

export interface AppRun {
  /** The company's run, or null while its books are still being read. */
  run: SavedRun | null;
  age: DataAge;
  isTestCompany: boolean;
  /** The saved run couldn't be read: pages that need numbers show the "couldn't load" box. */
  broken: boolean;
}

/** A connection counts as connected while it's connected or reporting an error (the failed note covers that). */
const isConnected = (status: string | undefined) => status === 'connected' || status === 'error';

export async function loadAppRun(session: MemberSession): Promise<AppRun> {
  const company = session.membership.company;
  const client = await createClient();
  let found: CompanyRun;
  let broken = false;
  try {
    found = await companyRun(
      supabaseEngineReadSource(client),
      { id: company.id, name: company.name, isTest: company.is_test },
      supabaseRunAttempts(client),
    );
  } catch (error) {
    // A fixed message: the thrown one can name a keyed metric (a customer's or vendor's ID).
    createErrorReporter(env().SENTRY_DSN).capture(new Error('The saved run could not be read'), {
      where: 'loadAppRun',
      kind: error instanceof Error ? error.name : 'unknown',
    });
    found = { state: 'reading' };
    broken = true;
  }
  let synced: (string | null)[] = [];
  const notConnected: DataSource[] = [];
  // The practice company never syncs: its line says "Sample company data".
  if (!isPracticeCompany(company.id)) {
    const db = createAdminClient({ userId: session.user.id });
    const [stripe, quickbooks] = await Promise.all([
      getStripeConnection(db, company.id),
      getQuickBooksConnection(db, company.id),
    ]);
    synced = [stripe?.last_synced_at ?? null, quickbooks?.last_synced_at ?? null];
    if (!isConnected(stripe?.status)) notConnected.push('Stripe');
    if (!isConnected(quickbooks?.status)) notConnected.push('QuickBooks');
  }
  const age = dataAge(found, synced, company.timezone, notConnected);
  // S9 piece G: a real run's trust line, since yesterday, just landed and honest tags.
  let run = found.state === 'ready' ? found.run : null;
  if (run && !run.meta.is_mock) {
    const lastSyncedAt =
      synced
        .filter((t): t is string => !!t)
        .sort()
        .at(-1) ?? '';
    run = await withRealFacts(run, {
      source: supabaseEngineReadSource(client),
      pairs: supabaseRunPairs(client),
      db: client,
      lastSyncedAt,
      now: new Date().toISOString(),
      timeZone: company.timezone,
      onError: (where, error) =>
        createErrorReporter(env().SENTRY_DSN).capture(new Error('A dashboard fact could not be read'), {
          where: `withRealFacts.${where}`,
          kind: error instanceof Error ? error.name : 'unknown',
        }),
    });
  }
  return {
    run,
    // A run that couldn't be read isn't "still reading": the menu's line says what the page says.
    age: broken
      ? {
          ...age,
          dataAsOf: 'Your numbers couldn’t load',
          line: `Your numbers couldn’t load · ${age.lastSynced}`,
        }
      : age,
    isTestCompany: company.is_test,
    broken,
  };
}
