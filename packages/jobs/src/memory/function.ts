/**
 * S12.2.1 · The capture job: after each answered question of a real company's chat, Nova suggests memories
 * from the founder's own sentences (memory/job.ts says how). The chat store sends the event; the practice
 * company and memory commands never do.
 *
 * One question at a time per chat, so two quick answers never suggest the same sentence twice. It doesn't
 * use the "action-list" key: it never reads or writes action items.
 */
import { createServerDb } from '@stratiq/db/connectors';
import { inngest } from '../client';
import { serverDbFromEnv } from '../stripe-data/deps';
import { readCaptureRequest, runCaptureJob, type MemoryCaptureRequest } from './job';
import { captureJobDeps } from './store';

export const MEMORY_CAPTURE_EVENT = 'memory/question.answered';

/** A server client naming the chat's owner (read from the database by the store, never from the event). */
function actorDbFromEnv(actorId: string, env: NodeJS.ProcessEnv = process.env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set.');
  return createServerDb(url, key, { actorId });
}

export type { MemoryCaptureRequest };

export const memoryCapture = inngest.createFunction(
  {
    id: 'memory-capture',
    name: 'Memory: suggest from a chat question',
    concurrency: { limit: 1, key: 'event.data.conversationId' },
    retries: 2,
    triggers: [{ event: MEMORY_CAPTURE_EVENT }],
  },
  async ({ event, step }) => {
    const request = readCaptureRequest(event.data);
    if (!request) return { status: 'skipped', why: 'not_a_request' } as const;
    return step.run('suggest', () =>
      runCaptureJob(captureJobDeps(serverDbFromEnv(), actorDbFromEnv), request),
    );
  },
);
