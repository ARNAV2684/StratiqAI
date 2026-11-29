import { inngest } from '../client';
import { engineRunDeps } from '../engine/deps';
import {
  ENGINE_RUN_EVENT,
  recordRunThatCouldNotBeSaved,
  runEngineForCompany,
  triggerOf,
  type EngineRunRequest,
} from '../engine/run';
import { serverDbFromEnv } from '../stripe-data/deps';

/**
 * S8.4.4 · The engine run job. `engine/run.requested` { companyId, trigger, reason } arrives after every
 * successful sync (first load, nightly, "Refresh now") and on demand. The QuickBooks and Stripe syncs of
 * one night usually ask within minutes of each other, so requests are gathered for two minutes per
 * company and one run reads both. One run at a time per company.
 *
 * A run that fails is saved with its reason inside `runEngineForCompany`; only a failure to save at all
 * reaches Inngest, which retries, and after the last retry saves a failed run in its place.
 */
export const engineRun = inngest.createFunction(
  {
    id: 'engine-run',
    name: 'Engine: work out and save one company’s numbers',
    debounce: { key: 'event.data.companyId', period: '2m' },
    concurrency: { key: 'event.data.companyId', limit: 1 },
    retries: 3,
    triggers: [{ event: ENGINE_RUN_EVENT }],
    onFailure: async ({ event, error }) => {
      const request = event.data.event.data as EngineRunRequest;
      await recordRunThatCouldNotBeSaved(
        engineRunDeps(serverDbFromEnv()),
        { companyId: request.companyId, trigger: triggerOf(request) },
        error,
      );
    },
  },
  async ({ event, step }) => {
    const request = event.data as EngineRunRequest;
    return step.run('run-engine', () =>
      runEngineForCompany(engineRunDeps(serverDbFromEnv()), {
        companyId: request.companyId,
        trigger: triggerOf(request),
      }),
    );
  },
);
