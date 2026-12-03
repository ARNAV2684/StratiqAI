import { inngest } from '../client';
import { ENGINE_RUN_FUNCTION, readFinished, runChecksJob, SYNC_FUNCTIONS } from '../checks/job';
import { checksJobDeps } from '../checks/store';
import { serverDbFromEnv } from '../stripe-data/deps';

/** Inngest's own event when any function finishes, succeeded or failed. */
export const FUNCTION_FINISHED_EVENT = 'inngest/function.finished';

/** Only the engine run and the two syncs: their full IDs (app ID, then the function's). */
export const CHECKS_TRIGGER_IF = [ENGINE_RUN_FUNCTION, ...SYNC_FUNCTIONS]
  .map((id) => `event.data.function_id == '${id}'`)
  .join(' || ');

/**
 * S13.1.4 · The checks job: keeps the "Action required" list in line after every engine run and every
 * sync (checks/job.ts says what runs when). Engine.ts and the sync jobs are untouched: this follows them
 * through Inngest's `function.finished` event.
 *
 * One pass at a time across companies, so two passes never compare against the same list at once. The
 * list is small and a pass is quick; a per-company key can come with more companies.
 */
export const actionRequiredChecks = inngest.createFunction(
  {
    id: 'action-required-checks',
    name: 'Checks: keep the Action required list',
    concurrency: { limit: 1 },
    retries: 3,
    triggers: [{ event: FUNCTION_FINISHED_EVENT, if: CHECKS_TRIGGER_IF }],
  },
  async ({ event, step }) =>
    step.run('run-checks', () =>
      runChecksJob(checksJobDeps(serverDbFromEnv()), readFinished(event.data), new Date().toISOString()),
    ),
);
