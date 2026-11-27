/** Background jobs: sync, engine runs, checks, emails. */
import { helloJob } from './functions/hello';
import { stripeDataChanged, stripeDataNightly, stripeDataSync } from './functions/stripe-data';

export const JOBS_PACKAGE = '@stratiq/jobs' as const;
export { inngest } from './client';
export { helloMessage } from './functions/hello';

/** Every job the app serves at `/api/inngest`. Add new jobs here. */
export const functions = [helloJob, stripeDataSync, stripeDataChanged, stripeDataNightly];

export {
  ENGINE_RUN_EVENT,
  localHour,
  NIGHTLY_LOCAL_HOUR,
  STRIPE_CHANGED_EVENT,
  STRIPE_SYNC_EVENT,
} from './functions/stripe-data';
export type { StripeSyncRequest } from './functions/stripe-data';
export type { StripeSyncKind } from './stripe-data/sync';
