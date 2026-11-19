import { inngest } from '../client';

/** What the hello job returns. Pure, so it can be unit-tested without Inngest. */
export function helloMessage(now: Date): { message: string; at: string } {
  return { message: 'hello from the StratiqAI job runner', at: now.toISOString() };
}

/**
 * S1.3.2 · A hello-world job that proves steps and the `/api/inngest` route are wired.
 * It runs only when the event `system/hello` is sent (for example from the Inngest dev UI).
 * Until ST1 it also ran every minute on a schedule, which would have run in production too.
 */
export const helloJob = inngest.createFunction(
  { id: 'system-hello', triggers: [{ event: 'system/hello' }] },
  async ({ step }) => {
    return step.run('say-hello', () => helloMessage(new Date()));
  },
);
