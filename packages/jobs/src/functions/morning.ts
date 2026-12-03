import { inngest } from '../client';
import { runChecksJob } from '../checks/job';
import { checksJobDeps } from '../checks/store';
import { serverDbFromEnv } from '../stripe-data/deps';
import { ACTION_LIST_CONCURRENCY } from './checks';
import { dueCompanies, sendMorningEmail } from './morning-email';
import { morningDeps } from './morning-supabase';

/** One company's morning email is due. */
export const MORNING_EMAIL_EVENT = 'stratiq/morning-email.due';

/** The start's name: one per company and local day, so Inngest drops a second start of the same email. */
export const morningEventId = (companyId: string, localDate: string) =>
  `morning-email-${companyId}-${localDate}`;

/**
 * S13.3.1 · Every hour: start the morning email of each company where it is now 7 in the morning on its
 * own clock (Arnav, 4 Dec 2026). Each start is named by company and local day.
 */
export const morningEmailHourly = inngest.createFunction(
  {
    id: 'morning-email-hourly',
    name: "Morning email: 7 a.m. in each company's time zone",
    triggers: [{ cron: '0 * * * *' }],
  },
  async ({ step }) => {
    const due = await step.run('due-companies', async () =>
      dueCompanies(await morningDeps(serverDbFromEnv()).companies.list(), new Date()),
    );
    if (due.length > 0)
      await step.sendEvent(
        'start-emails',
        due.map((d) => ({
          id: morningEventId(d.companyId, d.localDate),
          name: MORNING_EMAIL_EVENT,
          data: { companyId: d.companyId, localDate: d.localDate },
        })),
      );
    return { started: due.length };
  },
);

/**
 * S13.3.1, S13.3.4 · One company's morning email. First the two connection rules run, so "no sync for 36
 * hours" is caught even when no sync ran (chunk D); this shares the checks job's key, so two passes never
 * compare against the list at once. Then the email goes out with what is new, or nothing does.
 */
export const morningEmail = inngest.createFunction(
  {
    id: 'morning-email',
    name: 'Morning email: one company',
    concurrency: ACTION_LIST_CONCURRENCY,
    retries: 3,
    triggers: [{ event: MORNING_EMAIL_EVENT }],
  },
  async ({ event, step }) => {
    const { companyId } = event.data as { companyId: string };
    const checks = await step.run('connection-checks', () =>
      runChecksJob(
        checksJobDeps(serverDbFromEnv()),
        { kind: 'sync', syncRunId: null, companyId },
        new Date().toISOString(),
      ),
    );
    const email = await step.run('send', () =>
      sendMorningEmail(morningDeps(serverDbFromEnv()), companyId, new Date()),
    );
    return { checks, email };
  },
);
