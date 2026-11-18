import { serve } from 'inngest/next';
import { inngest, functions } from '@stratiq/jobs';

/** The job runner calls this route to discover and run our background jobs. */
export const { GET, POST, PUT } = serve({ client: inngest, functions });
