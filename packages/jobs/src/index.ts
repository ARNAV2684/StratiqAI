/** Background jobs: sync, engine runs, checks, emails. */
import { helloJob } from './functions/hello';

export const JOBS_PACKAGE = '@stratiq/jobs' as const;
export { inngest } from './client';
export { helloMessage } from './functions/hello';

/** Every job the app serves at `/api/inngest`. Add new jobs here. */
export const functions = [helloJob];
