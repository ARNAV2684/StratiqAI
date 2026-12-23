/** Background jobs: sync, engine runs, checks, emails. */
import { engineRun } from './functions/engine';
import { helloJob } from './functions/hello';
import { quickBooksChanged, quickBooksNightly, quickBooksSync } from './functions/quickbooks';
import { stripeDataChanged, stripeDataNightly, stripeDataSync } from './functions/stripe-data';
import { actionRequiredChecks } from './functions/checks';
import { morningEmail, morningEmailHourly } from './functions/morning';
import { booksReadyEmail } from './functions/books-ready';
import { securityAlerts } from './functions/security-alerts';
import { memoryCapture } from './memory/function';

export const JOBS_PACKAGE = '@stratiq/jobs' as const;
export { inngest } from './client';
export { helloMessage } from './functions/hello';

/** Every job the app serves at `/api/inngest`. Add new jobs here. */
export const functions = [
  helloJob,
  stripeDataSync,
  stripeDataChanged,
  stripeDataNightly,
  quickBooksSync,
  quickBooksChanged,
  quickBooksNightly,
  engineRun,
  actionRequiredChecks,
  morningEmailHourly,
  morningEmail,
  booksReadyEmail,
  memoryCapture,
  securityAlerts,
];

export {
  ENGINE_RUN_EVENT,
  localHour,
  NIGHTLY_LOCAL_HOUR,
  STRIPE_CHANGED_EVENT,
  STRIPE_SYNC_EVENT,
} from './functions/stripe-data';
export type { StripeSyncRequest } from './functions/stripe-data';
export type { StripeSyncKind } from './stripe-data/sync';
export { STRIPE_APP_CALLBACK_PATH, stripeAppAccess, stripeAppConfig } from './stripe-data/deps';

export { QUICKBOOKS_CHANGED_EVENT, QUICKBOOKS_SYNC_EVENT } from './functions/quickbooks';

// S8.4.4 · The engine run job.
export type { EngineRunRequest, EngineRunTrigger } from './engine/run';
export type { QuickBooksSyncRequest } from './functions/quickbooks';
export {
  oauthStateSecret,
  QUICKBOOKS_CALLBACK_PATH,
  quickBooksEnvironmentOf,
  quickBooksOAuthConfig,
  quickBooksOAuthSettings,
} from './quickbooks/deps';
export { saveWhatIf, type SaveWhatIfOutcome } from './engine/save-what-if';
export { saveWhatIfDeps } from './engine/deps';
// S12.2.1 · Nova suggests memories from a chat's questions.
export { MEMORY_CAPTURE_EVENT, type MemoryCaptureRequest } from './memory/function';
export { captureKindFor, captureOverlap } from './memory/capture';
