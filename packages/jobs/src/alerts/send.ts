/**
 * Security sprint SEC5.E · Writes each due alert in words and sends it to the one named person. An alert never
 * holds an amount, a password or a client's email address. It is marked as sent only once it has gone, so one
 * that fails goes again at the next look.
 */
import { renderEmail, type EmailSender, type SecurityAlertProps } from '@stratiq/email';
import { BURST_WINDOW_MS, dueAlerts, type AlertFacts, type DueAlert } from './rules';

export interface AlertDeps {
  facts(now: number): Promise<AlertFacts>;
  /** Whose login a failed sign-in was for. Null when no login here has that address. */
  loginFor(mark: string): Promise<{ userId: string; place: string } | null>;
  /** Where a login belongs, in words: "Acme", "our own team". Never their email. */
  loginPlace(userId: string): Promise<string>;
  companyName(companyId: string): Promise<string>;
  /** One of our own team, by name. */
  staffName(userId: string): Promise<string>;
  /** Marks an alert as sent. */
  record(alert: DueAlert): Promise<void>;
  sender: EmailSender;
  /** The person who gets the alerts. Empty when nobody is named. */
  to: string;
  appUrl: string;
}

export const ALERTS_RUNBOOK = 'https://github.com/ARNAV2684/StratiqAI/blob/main/docs/runbooks/alerts.md';

const SOURCES = { quickbooks: 'QuickBooks', stripe: 'Stripe' } as const;
const DAY = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' });
const clock = (at: number) => `${new Date(at).toISOString().slice(11, 16)} UTC`;
const dayAndClock = (at: number) => `${DAY.format(at)}, ${clock(at)}`;
const MINUTES = BURST_WINDOW_MS / 60_000;

async function inWords(deps: AlertDeps, alert: DueAlert): Promise<SecurityAlertProps> {
  switch (alert.kind) {
    case 'sign-ins': {
      const login = await deps.loginFor(alert.most.login);
      return {
        title: `${alert.count} failed sign-ins in ${MINUTES} minutes`,
        what: 'Someone may be guessing a password. It may also be one person who forgot theirs.',
        facts: [
          { label: 'Started', value: dayAndClock(alert.since) },
          { label: 'Different logins tried', value: String(alert.logins) },
          {
            label: 'Tried most',
            value: `${login ? `${login.place} (user id ${login.userId})` : 'No login here has that address'}: ${alert.most.count} times`,
          },
          { label: 'On our team’s sign-in page', value: String(alert.staffPage) },
        ],
        todo: 'Ask the person, by phone, whether it was them. If it wasn’t, lock the login.',
        button: 'What to do',
        url: `${ALERTS_RUNBOOK}#failed-sign-ins`,
      };
    }
    case 'codes':
      return {
        title: `${alert.count} wrong phone codes for one login`,
        what: 'The password was right each time and the code from the phone was wrong. If it isn’t the person themselves, someone has their password.',
        facts: [
          { label: 'Login', value: `${await deps.loginPlace(alert.userId)} (user id ${alert.userId})` },
          { label: 'Started', value: dayAndClock(alert.since) },
        ],
        todo: 'Call the person now. If it wasn’t them, lock the login and have them choose a new password.',
        button: 'What to do',
        url: `${ALERTS_RUNBOOK}#wrong-phone-codes`,
      };
    case 'sync': {
      const company = await deps.companyName(alert.companyId);
      const source = SOURCES[alert.source];
      return {
        title: `the ${source} sync failed for ${company}`,
        what: `We couldn’t read ${source} for ${company}, even after trying again. They are looking at old numbers.`,
        facts: [
          { label: 'Failed', value: dayAndClock(alert.failedAt) },
          { label: 'Company id', value: alert.companyId },
        ],
        todo: 'Find the reason. If the client’s approval has ended, they have to reconnect.',
        button: 'What to do',
        url: `${ALERTS_RUNBOOK}#a-sync-failed`,
      };
    }
    case 'break-glass': {
      const [who, company] = await Promise.all([
        deps.staffName(alert.staffUserId),
        deps.companyName(alert.companyId),
      ]);
      return {
        title: `${who} opened ${company}’s numbers`,
        what: `${who}, on our team, opened support access to ${company}’s numbers.`,
        facts: [
          { label: 'Opened', value: dayAndClock(alert.openedAt) },
          { label: 'Ends by itself', value: dayAndClock(alert.expiresAt) },
        ],
        todo: `Read the reason they gave. If you didn’t expect it, call ${who}. If it wasn’t them, lock their login.`,
        button: 'Read the reason',
        url: `${deps.appUrl}/admin/clients/${alert.companyId}`,
      };
    }
  }
}

/** One look: sends what is due. Throws when any couldn't go, after trying them all, so the job shows as failed. */
export async function sendDueAlerts(
  deps: AlertDeps,
  now: number,
): Promise<{ sent: number; printed?: number }> {
  const due = dueAlerts(await deps.facts(now), now);
  if (due.length === 0) return { sent: 0 };
  if (!deps.to)
    throw new Error(
      `${due.length} alerts are waiting and nobody is named to receive them: set SECURITY_ALERTS_TO.`,
    );
  let printed = 0;
  const problems: string[] = [];
  for (const alert of due) {
    try {
      const email = await renderEmail('security-alert', await inWords(deps, alert));
      const result = await deps.sender.send({ to: deps.to, ...email, tag: 'security-alert' });
      if (!result.ok) throw new Error(result.error ?? result.adapter);
      // Only printed (no email key): nobody has read it, so it isn't marked and another server may still send it.
      if (result.adapter === 'log') printed += 1;
      else await deps.record(alert);
    } catch (e) {
      problems.push(`${alert.kind}: ${(e as Error).message}`);
    }
  }
  if (problems.length > 0)
    throw new Error(`${problems.length} of ${due.length} alerts didn't go (${problems.join('; ')}).`);
  return printed > 0 ? { sent: due.length - printed, printed } : { sent: due.length };
}
