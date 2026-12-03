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
 * One pass over a company's list at a time, shared by every job that compares against it: this one and
 * the morning email's connection rules (functions/morning.ts). The list is small and a pass is quick; a
 * per-company key can come with more companies.
 */
export const ACTION_LIST_CONCURRENCY = { limit: 1, key: '"action-list"', scope: 'env' } as const;

/**
 * S13.1.4 · The checks job: keeps the "Action required" list in line after every engine run and every
 * sync (checks/job.ts says what runs when). Engine.ts and the sync jobs are untouched: this follows them
 * through Inngest's `function.finished` event.
 */
export const actionRequiredChecks = inngest.createFunction(
  {
    id: 'action-required-checks',
    name: 'Checks: keep the Action required list',
    concurrency: ACTION_LIST_CONCURRENCY,
    retries: 3,
    triggers: [{ event: FUNCTION_FINISHED_EVENT, if: CHECKS_TRIGGER_IF }],
  },
  async ({ event, step }) =>
    step.run('run-checks', () =>
      runChecksJob(checksJobDeps(serverDbFromEnv()), readFinished(event.data), new Date().toISOString()),
    ),
);
