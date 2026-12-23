import { serve } from 'inngest/next';
import { inngest, functions } from '@stratiq/jobs';

/** The longest one job step may run, in seconds. Long reads end their steps well before it (`packages/jobs/src/parts.ts`). */
export const maxDuration = 300;

/** The job runner calls this route to discover and run our background jobs. */
export const { GET, POST, PUT } = serve({ client: inngest, functions });
