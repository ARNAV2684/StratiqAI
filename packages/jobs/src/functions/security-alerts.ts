import { sendDueAlerts } from '../alerts/send';
import { alertDeps } from '../alerts/supabase';
import { inngest } from '../client';
import { serverDbFromEnv } from '../stripe-data/deps';

/**
 * Security sprint SEC5.E · Every five minutes: tell the named person about a burst of failed sign-ins, a failed
 * sync, or our team opening a client's numbers (docs/runbooks/alerts.md). No retries: the next look is the retry,
 * and a failed one shows in Inngest.
 */
export const securityAlerts = inngest.createFunction(
  {
    id: 'security-alerts',
    name: 'Security alerts: every five minutes',
    concurrency: { limit: 1 },
    retries: 0,
    triggers: [{ cron: '*/5 * * * *' }],
  },
  async ({ step }) =>
    step.run('look-and-send', () => sendDueAlerts(alertDeps(serverDbFromEnv()), Date.now())),
);
