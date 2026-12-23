import 'server-only';
import {
  firstReadSince,
  getQuickBooksConnection,
  getStripeConnection,
  latestQuickBooksSyncRun,
  latestStripeSyncRun,
} from '@stratiq/db/connectors';
import { supabaseEngineReadSource, supabaseRunAttempts } from '@stratiq/db/engine-runs';
import type { Db } from '@stratiq/db';
import type { MemberSession } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { ConnectSource } from './connect-outcome';
import { saveProgress, type ProgressRow } from './progress';
import { readingView, savedStatusOf, type ReadingView, type SourceFacts } from './reading';

const READERS = {
  quickbooks: [getQuickBooksConnection, latestQuickBooksSyncRun],
  stripe: [getStripeConnection, latestStripeSyncRun],
} as const;

/** The later of two saved times; the epoch when neither is set. */
const latest = (...times: (string | null)[]): string =>
  times.reduce<string>((a, t) => (t && Date.parse(t) > Date.parse(a) ? t : a), new Date(0).toISOString());

async function sourceFacts(
  db: Db,
  companyId: string,
  source: ConnectSource,
  askedAt: string,
): Promise<SourceFacts> {
  const [getConnection, latestRun] = READERS[source];
  const [connection, run] = await Promise.all([getConnection(db, companyId), latestRun(db, companyId)]);
  const firstReadAt = connection?.connected_at
    ? await firstReadSince(db, companyId, source, connection.connected_at)
    : null;
  return { connection: connection?.status ?? null, latest: run, firstReadAt, askedAt };
}

/**
 * Where the first load is, for the company's own onboarding, and the saved step brought up to date with
 * it (S4.2.6). Call it only after the person's role is checked.
 *
 * Nothing in the jobs knows about onboarding: the step is settled here, when somebody looks. Someone who
 * closed the page finds it settled the moment they come back.
 */
export async function settleReading(session: MemberSession, progress: ProgressRow): Promise<ReadingView> {
  const companyId = session.membership.company_id;
  const db = createAdminClient({ userId: session.user.id });
  const own = await createClient();
  const started = latest(progress.first_sync_started_at);
  const [quickbooks, stripe, goodRun, newestRun] = await Promise.all([
    sourceFacts(db, companyId, 'quickbooks', latest(started, progress.quickbooks_at)),
    progress.stripe_status === 'connected'
      ? sourceFacts(db, companyId, 'stripe', latest(started, progress.stripe_at))
      : null,
    supabaseEngineReadSource(own).latestRun(companyId),
    supabaseRunAttempts(own).newestRun(companyId),
  ]);
  const view = readingView({
    quickbooks,
    stripe,
    goodRunAt: goodRun?.createdAt ?? null,
    failedRunAt: newestRun?.status === 'failed' ? newestRun.createdAt : null,
    askedAt: started,
    nowMs: Date.now(),
  });
  // Once finished it stays finished: a later sync or run never closes the first look again.
  if (progress.first_sync_status === 'done') return { ...view, state: 'done', problem: null, about: null };

  const status = savedStatusOf(view.state);
  if (view.state === 'reconnect')
    await saveProgress(session, {
      first_sync_status: status,
      ...(view.about === 'stripe' ? { stripe_status: 'failed' } : { quickbooks_status: 'failed' }),
    });
  else if (status !== progress.first_sync_status)
    await saveProgress(session, {
      first_sync_status: status,
      ...(status === 'done' ? { first_sync_finished_at: new Date().toISOString() } : {}),
    });
  return view;
}
