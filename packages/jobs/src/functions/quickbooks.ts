import { getCompany, readsByItself } from '@stratiq/db';
import {
  failRunningQuickBooksSyncs,
  finishQuickBooksSyncRun,
  getQuickBooksConnection,
  listConnectedQuickBooksCompanies,
  refreshDataCoverage,
  startQuickBooksSyncRun,
} from '@stratiq/db/connectors';
import { inngest } from '../client';
import { matchPayoutsToDeposits } from '../links';
import type { RunStep } from '../parts';
import { quickBooksConfigFor } from '@stratiq/connectors/quickbooks';
import { quickBooksEnvironmentOf, quickBooksOAuthSettings, quickBooksSyncDeps } from '../quickbooks/deps';
import { checkQuickBooksRealm } from '../quickbooks/realm';
import {
  cleanQuickBooksCompany,
  planQuickBooksSync,
  QUICKBOOKS_SYNC_EVENT,
  quickBooksSyncAfterChange,
  readQuickBooksInParts,
  readsRecentMonths,
  type QuickBooksSyncRequest,
} from '../quickbooks/sync';
import { serverDbFromEnv } from '../stripe-data/deps';
import { engineRunAfterSync } from '../engine/run';
import { localHour, NIGHTLY_LOCAL_HOUR } from './stripe-data';

/**
 * S7 chunk D · The QuickBooks jobs (S7.2, S7.3). They read QuickBooks and write only to our database.
 *
 * Events:
 * - `quickbooks/sync.requested` { companyId, kind }: the first load, or the change feed (once a month
 *   the full re-check), then the cleaned rows. Sent by the connect callback, the nightly schedule and
 *   "Refresh now".
 * - `quickbooks/changed` { companyId }: Intuit's webhook said something changed; a change-feed sync
 *   runs, at most once every two minutes per company, and the engine run after it is labelled
 *   `webhook` (Arnav, 30 Nov 2026: "Its own label").
 * - `engine/run.requested` { companyId, trigger, reason } after every successful sync: the first load,
 *   the nightly sync and "Refresh now" (Arnav, 29 Nov 2026: "Yes, straight away"). The engine run job
 *   (S8.4.4) listens.
 */

export { QUICKBOOKS_SYNC_EVENT, type QuickBooksSyncRequest };
export const QUICKBOOKS_CHANGED_EVENT = 'quickbooks/changed';

const nowIso = () => new Date().toISOString();

/** `{ "tie_out_gaps:2025-09": 2 }`: how many totals differ from QuickBooks, per month. */
export function gapsByMonth(gaps: readonly { month: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of gaps) out[`tie_out_gaps:${g.month}`] = (out[`tie_out_gaps:${g.month}`] ?? 0) + 1;
  return out;
}

async function syncOnce(
  step: Parameters<Parameters<typeof inngest.createFunction>[1]>[0]['step'],
  request: QuickBooksSyncRequest,
) {
  const db = serverDbFromEnv();
  const connection = await step.run('connection', async () => {
    const row = await getQuickBooksConnection(db, request.companyId);
    return row && row.status === 'connected'
      ? {
          id: row.id,
          environment: quickBooksEnvironmentOf(row),
          realmHash: row.external_account_hash,
        }
      : null;
  });
  if (!connection) return { status: 'skipped', reason: 'no working QuickBooks connection' };
  // The connection's own key pair (ADR-0108): a sandbox company keeps the development keys after real
  // companies are turned on, and a real one is read only while INTUIT_ALLOW_PRODUCTION=true.
  const settings = quickBooksConfigFor(quickBooksOAuthSettings(), connection.environment);
  if (!settings.enabled) return { status: 'skipped', reason: settings.reason };
  const deps = quickBooksSyncDeps(db, settings.config);
  const connectionId = connection.id;

  const syncRunId = await step.run('start-run', () =>
    startQuickBooksSyncRun(db, {
      companyId: request.companyId,
      connectionId,
      kind: request.kind,
      startedAt: nowIso(),
    }),
  );
  const target = { companyId: request.companyId, syncRunId };
  // QB-B: a different QuickBooks company than the stored data came from → retire the old one's data
  // and clear the cursors, so the plan below is a full first load.
  const realm = await step.run('realm', async () =>
    connection.realmHash
      ? checkQuickBooksRealm(
          { ...deps, retireClean: deps.sink.retireClean },
          { companyId: request.companyId, realmHash: connection.realmHash, syncRunId },
        )
      : { switched: false as const, firstSeen: false },
  );
  const plan = await step.run('plan', () => planQuickBooksSync(deps, request.companyId));
  // A long first load or re-check is several steps, each going on where the last one stopped.
  const run = ((id, work) => step.run(id, work)) as RunStep;
  const read = await readQuickBooksInParts(run, deps, target, plan, readsRecentMonths(request));
  const cleaned = await step.run('clean', () => cleanQuickBooksCompany(deps, target));
  // S7.4.5: Stripe payouts matched to the bank deposits they became.
  const matched = await step.run('match-payouts-to-deposits', () =>
    matchPayoutsToDeposits(db, request.companyId, nowIso()),
  );
  await step.run('finish-run', () =>
    finishQuickBooksSyncRun(db, {
      syncRunId,
      companyId: request.companyId,
      status: 'succeeded',
      finishedAt: nowIso(),
      startedByChange: request.cause === 'change',
      counts: {
        ...read.counts,
        ...(realm.switched ? { realm_switched: 1, raw_copies_retired: realm.copiesRetired } : {}),
        months_written: read.monthsTouched.length,
        cleaning_problems: cleaned.problems.length,
        quantity_only_lines: cleaned.quantityOnlyLines,
        no_account_zero_lines: cleaned.noAccountZeroLines,
        ledger_lines: cleaned.ledgerLines,
        tie_out_checks: cleaned.tieOut.checks.length,
        tie_out_gaps: cleaned.tieOut.gaps.length,
        // One count per month that doesn't match, so the Connections page can name it (S7.6.1).
        ...gapsByMonth(cleaned.tieOut.gaps),
        ...matched,
      },
    }),
  );
  // The period the stored data covers, before the engine is asked to run on it (lesson E82).
  await step.run('data-coverage', () => refreshDataCoverage(db, request.companyId));
  await step.sendEvent('queue-engine-run', engineRunAfterSync('quickbooks', request));
  return {
    status: 'succeeded',
    plan: read.plan,
    syncRunId,
    written: cleaned.written,
    problems: cleaned.problems,
  };
}

export const quickBooksSync = inngest.createFunction(
  {
    id: 'quickbooks-sync',
    name: 'QuickBooks: sync one company',
    concurrency: { key: 'event.data.companyId', limit: 1 },
    retries: 4,
    triggers: [{ event: QUICKBOOKS_SYNC_EVENT }],
    onFailure: async ({ event, error }) => {
      const request = event.data.event.data as QuickBooksSyncRequest;
      await failRunningQuickBooksSyncs(serverDbFromEnv(), {
        companyId: request.companyId,
        finishedAt: nowIso(),
        error: `The sync stopped: ${error.message}`.slice(0, 500),
      });
    },
  },
  async ({ event, step }) => syncOnce(step, event.data as QuickBooksSyncRequest),
);

/** Intuit said something changed: a change-feed sync, at most once every two minutes per company. */
export const quickBooksChanged = inngest.createFunction(
  {
    id: 'quickbooks-changed',
    name: 'QuickBooks: sync after a change notification',
    debounce: { key: 'event.data.companyId', period: '120s' },
    triggers: [{ event: QUICKBOOKS_CHANGED_EVENT }],
  },
  async ({ event, step }) => {
    const { companyId } = event.data as { companyId: string };
    const open = await step.run('client-open', async () =>
      readsByItself((await getCompany(serverDbFromEnv(), companyId))?.status),
    );
    if (!open) return { status: 'skipped', reason: 'the client is paused or closed' };
    await step.sendEvent('request-sync', quickBooksSyncAfterChange(companyId));
    return { requested: true };
  },
);

/** Every hour: start the nightly sync of each connected company where it is now 2 a.m. (S7.3.1). */
export const quickBooksNightly = inngest.createFunction(
  {
    id: 'quickbooks-nightly',
    name: "QuickBooks: nightly sync, 2 a.m. in each company's timezone",
    triggers: [{ cron: '0 * * * *' }],
  },
  async ({ step }) => {
    const due = await step.run('due-companies', async () => {
      const now = Date.now();
      return (await listConnectedQuickBooksCompanies(serverDbFromEnv()))
        .filter((c) => readsByItself(c.status) && localHour(now, c.timezone) === NIGHTLY_LOCAL_HOUR)
        .map((c) => c.companyId);
    });
    if (due.length > 0)
      await step.sendEvent(
        'request-syncs',
        due.map((companyId) => ({ name: QUICKBOOKS_SYNC_EVENT, data: { companyId, kind: 'nightly' } })),
      );
    return { started: due.length };
  },
);
