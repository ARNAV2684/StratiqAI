import { getCompany, readsByItself } from '@stratiq/db';
import {
  failRunningStripeSyncs,
  finishStripeSyncRun,
  getStripeConnection,
  listConnectedStripeCompanies,
  markStripeConnection,
  refreshDataCoverage,
  startStripeSyncRun,
} from '@stratiq/db/connectors';
import { inngest } from '../client';
import { ENGINE_RUN_EVENT, engineRunAfterChange, engineRunRequested } from '../engine/run';
import { matchPayoutsToDeposits } from '../links';
import type { RunStep } from '../parts';
import { serverDbFromEnv, stripeSyncDeps } from '../stripe-data/deps';
import {
  catchUpStripe,
  cleanStripeCompany,
  linkStripePayouts,
  loadStripeObjectTypeInParts,
  readStripeTestClocks,
  planStripeSync,
  type StripeSyncKind,
  type StripeSyncTarget,
} from '../stripe-data/sync';

/**
 * S6 chunk D · The Stripe data jobs (S6.2, S6.3). Read only: they send GET requests to Stripe and
 * write only to our database.
 *
 * Events:
 * - `stripe-data/sync.requested` { companyId, kind }: a full sync (first load or catch-up, then
 *   payouts, then the cleaned rows). Sent by the nightly schedule, "Refresh now", and the sandbox script.
 * - `stripe-data/changed` { companyId }: a webhook stored something; the cleaned rows are rebuilt,
 *   at most once a minute per company, then an engine run is asked for, labelled `webhook`.
 * - `engine/run.requested` { companyId, trigger, reason }: sent after every successful sync: the first
 *   load, the nightly sync and "Refresh now" (Arnav, 29 Nov 2026: "Yes, straight away"). The engine
 *   run job (S8.4.4) listens.
 */

export const STRIPE_SYNC_EVENT = 'stripe-data/sync.requested';
export const STRIPE_CHANGED_EVENT = 'stripe-data/changed';
export { ENGINE_RUN_EVENT };

export interface StripeSyncRequest {
  companyId: string;
  kind: StripeSyncKind;
}

const nowIso = () => new Date().toISOString();

export const stripeDataSync = inngest.createFunction(
  {
    id: 'stripe-data-sync',
    name: 'Stripe data: sync one company',
    // One sync per company at a time; others wait their turn.
    concurrency: { key: 'event.data.companyId', limit: 1 },
    retries: 4,
    triggers: [{ event: STRIPE_SYNC_EVENT }],
    onFailure: async ({ event, error }) => {
      const request = event.data.event.data as StripeSyncRequest;
      await failRunningStripeSyncs(serverDbFromEnv(), {
        companyId: request.companyId,
        finishedAt: nowIso(),
        // In words only: the error's message, never a payload.
        error: `The sync stopped: ${error.message}`.slice(0, 500),
      });
    },
  },
  async ({ event, step }) => {
    const request = event.data as StripeSyncRequest;
    const db = serverDbFromEnv();
    const deps = stripeSyncDeps(db);

    const connection = await step.run('connection', async () => {
      const row = await getStripeConnection(db, request.companyId);
      return row && row.status === 'connected' ? { id: row.id, livemode: row.livemode ?? false } : null;
    });
    if (!connection) return { status: 'skipped', reason: 'no working Stripe connection' };

    const syncRunId = await step.run('start-run', () =>
      startStripeSyncRun(db, {
        companyId: request.companyId,
        connectionId: connection.id,
        kind: request.kind,
        startedAt: nowIso(),
      }),
    );
    const target: StripeSyncTarget = {
      companyId: request.companyId,
      syncRunId,
      livemode: connection.livemode,
    };
    const counts: Record<string, number> = {};

    // Read Stripe into the raw store: the first load (one step per object type, each resumable), or
    // the catch-up from Stripe's events. A catch-up after too long a gap turns into a first load.
    let plan = await step.run('plan', () => planStripeSync(deps, request.companyId));
    if (plan.mode === 'catch-up') {
      const caughtUp = await step.run('catch-up', () => catchUpStripe(deps, target));
      if (caughtUp.status === 'deauthorized') {
        await step.run('deauthorized', async () => {
          await markStripeConnection(db, request.companyId, { status: 'disconnected', atIso: nowIso() });
          await finishStripeSyncRun(db, {
            syncRunId,
            companyId: request.companyId,
            status: 'failed',
            finishedAt: nowIso(),
            counts,
            error: 'Stripe access was removed by the company. The data we have stays, marked disconnected.',
          });
        });
        return { status: 'disconnected' };
      }
      if (caughtUp.status === 'ok') counts.events = caughtUp.eventsRead;
      if (caughtUp.status === 'reloading')
        plan = await step.run('plan-again', () => planStripeSync(deps, request.companyId));
    }
    // An account with many of one kind is several steps, each going on where the last one stopped.
    const run = ((id, work) => step.run(id, work)) as RunStep;
    if (plan.mode === 'first-load')
      for (const type of plan.steps) {
        const loaded = await loadStripeObjectTypeInParts(run, deps, target, type, counts);
        counts[type] = loaded.count;
      }

    // Sandboxes only: simulated history on Stripe test clocks, which the plain lists leave out.
    const clocks = await step.run('test-clocks', () => readStripeTestClocks(deps, target));
    if (clocks.clocks > 0) counts.test_clocks = clocks.clocks;

    const payouts = await step.run('link-payouts', () => linkStripePayouts(deps, target));
    const cleaned = await step.run('clean', () => cleanStripeCompany(deps, target));
    // S7.4.5: Stripe payouts matched to the bank deposits they became in QuickBooks.
    const matched = await step.run('match-payouts-to-deposits', () =>
      matchPayoutsToDeposits(db, request.companyId, nowIso()),
    );

    await step.run('finish-run', () =>
      finishStripeSyncRun(db, {
        syncRunId,
        companyId: request.companyId,
        status: 'succeeded',
        finishedAt: nowIso(),
        counts: {
          ...counts,
          payouts_linked: payouts.read,
          cleaning_problems: cleaned.problems.length,
          ...matched,
        },
      }),
    );
    // The period the stored data covers, before the engine is asked to run on it (lesson E82).
    await step.run('data-coverage', () => refreshDataCoverage(db, request.companyId));
    await step.sendEvent('queue-engine-run', engineRunRequested('stripe', request.companyId, request.kind));
    return { status: 'succeeded', syncRunId, counts, written: cleaned.written, problems: cleaned.problems };
  },
);

/**
 * A webhook stored a change: rebuild the cleaned rows, at most once a minute per company, then ask for an
 * engine run labelled `webhook` (Arnav, 30 Nov 2026: "Yes, with the 2-minute wait", "Its own label").
 */
export const stripeDataChanged = inngest.createFunction(
  {
    id: 'stripe-data-changed',
    name: 'Stripe data: rebuild the cleaned rows after a webhook',
    debounce: { key: 'event.data.companyId', period: '60s' },
    concurrency: { key: 'event.data.companyId', limit: 1 },
    triggers: [{ event: STRIPE_CHANGED_EVENT }],
  },
  async ({ event, step }) => {
    const { companyId } = event.data as { companyId: string };
    const db = serverDbFromEnv();
    const deps = stripeSyncDeps(db);
    const connection = await step.run('connection', async () => {
      if (!readsByItself((await getCompany(db, companyId))?.status)) return null;
      const row = await getStripeConnection(db, companyId);
      return row && row.status === 'connected' ? { livemode: row.livemode ?? false } : null;
    });
    if (!connection) return { status: 'skipped' };
    const target: StripeSyncTarget = { companyId, syncRunId: 'webhook', livemode: connection.livemode };
    await step.run('link-payouts', () => linkStripePayouts(deps, target));
    const cleaned = await step.run('clean', () => cleanStripeCompany(deps, target));
    await step.sendEvent('queue-engine-run', engineRunAfterChange('stripe', companyId));
    return { status: 'cleaned', written: cleaned.written, problems: cleaned.problems.length };
  },
);

/** The hour, 0–23, in a timezone. An unknown timezone counts as UTC. */
export function localHour(nowMs: number, timezone: string): number {
  try {
    const hour = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(nowMs);
    return Number(hour);
  } catch {
    return new Date(nowMs).getUTCHours();
  }
}

/** The nightly run starts at 2 a.m. in the company's own timezone (S6.3.4). */
export const NIGHTLY_LOCAL_HOUR = 2;

/** Every hour: start the nightly sync of each connected company where it is now 2 a.m. */
export const stripeDataNightly = inngest.createFunction(
  {
    id: 'stripe-data-nightly',
    name: "Stripe data: nightly sync, 2 a.m. in each company's timezone",
    triggers: [{ cron: '0 * * * *' }],
  },
  async ({ step }) => {
    const due = await step.run('due-companies', async () => {
      const now = Date.now();
      return (await listConnectedStripeCompanies(serverDbFromEnv()))
        .filter((c) => readsByItself(c.status) && localHour(now, c.timezone) === NIGHTLY_LOCAL_HOUR)
        .map((c) => c.companyId);
    });
    if (due.length > 0)
      await step.sendEvent(
        'request-syncs',
        due.map((companyId) => ({ name: STRIPE_SYNC_EVENT, data: { companyId, kind: 'nightly' } })),
      );
    return { started: due.length };
  },
);
