import { inngest } from '../client';

/** What the hello job returns. Pure, so it can be unit-tested without Inngest. */
export function helloMessage(now: Date): { message: string; at: string } {
  return { message: 'hello from the StratiqAI job runner', at: now.toISOString() };
}

/**
 * S1.3.2 · A scheduled hello-world job. Runs every minute on the local dev server and proves
 * that schedules, steps and the `/api/inngest` route are wired. Also runs on the event `system/hello`.
 */
export const helloJob = inngest.createFunction(
  { id: 'system-hello', triggers: [{ cron: '* * * * *' }, { event: 'system/hello' }] },
  async ({ step }) => {
    return step.run('say-hello', () => helloMessage(new Date()));
  },
);
