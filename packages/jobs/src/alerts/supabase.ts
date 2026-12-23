/** Security sprint SEC5.E · The alerts' reads and their "sent" marks on Supabase, with the server's own key. */
import type { Db } from '@stratiq/db';
import { signInMark } from '@stratiq/db/sign-in-mark';
import { createEmailSender } from '@stratiq/email';
import { EVENTS_BACK_MS, FAILURES_BACK_MS, type SyncSource } from './rules';
import type { AlertDeps } from './send';

/** The audit entry that says an alert has gone. */
export const ALERT_SENT_ACTION = 'alert.sent';
const PASSWORD_FAILED = 'auth.sign_in_failed';
const CODE_FAILED = 'auth.two_step_failed';
const OUR_TEAM = 'our own team';
/** The most rows the database gives at once. */
const PAGE = 1000;

const detail = (details: unknown, key: string): string => {
  const value = (details as Record<string, unknown> | null)?.[key];
  return typeof value === 'string' ? value : '';
};

/** The first of the names that is set; `||` on purpose, as an empty setting is the same as none. */
export const alertsTo = (env: NodeJS.ProcessEnv): string => env.SECURITY_ALERTS_TO || env.TEAM_INBOX || '';

export function alertDeps(db: Db, env: NodeJS.ProcessEnv = process.env): AlertDeps {
  const read = <T>(what: string, answer: { data: T | null; error: { code?: string } | null }): T => {
    if (answer.error || answer.data === null)
      throw new Error(`The alerts could not read ${what} (${answer.error?.code ?? 'no code'}).`);
    return answer.data;
  };
  const back = (now: number, ms: number) => new Date(now - ms).toISOString();

  async function syncs(since: string) {
    const failed = read(
      'the failed syncs',
      await db
        .from('sync_runs')
        .select('company_id, source, finished_at')
        .eq('status', 'failed')
        .in('source', ['quickbooks', 'stripe'])
        .gte('finished_at', since)
        .order('finished_at', { ascending: false }),
    );
    if (failed.length === 0) return [];
    // Only the companies with a failure, so a night of good syncs never crowds one out.
    const succeeded = read(
      'the later syncs',
      await db
        .from('sync_runs')
        .select('company_id, source, finished_at')
        .eq('status', 'succeeded')
        .in('company_id', [...new Set(failed.map((r) => r.company_id))])
        .gte('finished_at', since)
        .order('finished_at', { ascending: false }),
    );
    const row = (status: 'failed' | 'succeeded') => (r: (typeof failed)[number]) => ({
      companyId: r.company_id,
      source: r.source as SyncSource,
      status,
      finishedAt: Date.parse(r.finished_at!),
    });
    return [...failed.map(row('failed')), ...succeeded.map(row('succeeded'))];
  }

  async function loginPlace(userId: string): Promise<string> {
    const [staff, memberships] = await Promise.all([
      db.from('staff').select('user_id').eq('user_id', userId),
      db.from('memberships').select('companies(name)').eq('user_id', userId),
    ]);
    const names = read('the companies', memberships).flatMap((m) => (m.companies ? [m.companies.name] : []));
    if (read('our team', staff).length > 0) names.unshift(OUR_TEAM);
    return names.join(', ') || 'a login with no company';
  }

  return {
    async facts(now) {
      const [failures, accesses, sent, runs] = await Promise.all([
        db
          .from('audit_log')
          .select('occurred_at, action, actor_id, details')
          .in('action', [PASSWORD_FAILED, CODE_FAILED])
          .gte('occurred_at', back(now, FAILURES_BACK_MS))
          .order('occurred_at', { ascending: false }),
        db
          .from('break_glass_access')
          .select('id, staff_user_id, company_id, opened_at, expires_at')
          .gte('opened_at', back(now, EVENTS_BACK_MS))
          .order('opened_at', { ascending: false }),
        db
          .from('audit_log')
          .select('occurred_at, details')
          .eq('action', ALERT_SENT_ACTION)
          .gte('occurred_at', back(now, EVENTS_BACK_MS))
          .order('occurred_at', { ascending: false }),
        syncs(back(now, EVENTS_BACK_MS)),
      ]);
      return {
        failures: read('the failed sign-ins', failures).map((f) => {
          const kind = f.action === CODE_FAILED ? ('code' as const) : ('password' as const);
          return {
            at: Date.parse(f.occurred_at),
            kind,
            login: (kind === 'code' ? f.actor_id : detail(f.details, 'email_hash')) ?? '',
            staffPage: detail(f.details, 'area') === 'admin',
          };
        }),
        syncs: runs,
        accesses: read('the support accesses', accesses).map((a) => ({
          id: a.id,
          staffUserId: a.staff_user_id,
          companyId: a.company_id,
          openedAt: Date.parse(a.opened_at),
          expiresAt: Date.parse(a.expires_at),
        })),
        sent: read('the alerts already sent', sent).map((s) => ({
          key: detail(s.details, 'key'),
          at: Date.parse(s.occurred_at),
        })),
      };
    },
    async loginFor(mark) {
      for (let from = 0; ; from += PAGE) {
        const page = db.from('profiles').select('id, email').order('id');
        const people = read('the logins', await page.range(from, from + PAGE - 1));
        const person = people.find((p) => signInMark(p.email, env.SUPABASE_SECRET_KEY ?? '') === mark);
        if (person) return { userId: person.id, place: await loginPlace(person.id) };
        if (people.length < PAGE) return null;
      }
    },
    loginPlace,
    async companyName(companyId) {
      const rows = read('the company', await db.from('companies').select('name').eq('id', companyId));
      return rows[0]?.name ?? 'a company that is gone';
    },
    async staffName(userId) {
      const rows = read('our team', await db.from('profiles').select('full_name, email').eq('id', userId));
      return rows[0]?.full_name || rows[0]?.email || 'Someone';
    },
    async record(alert) {
      const { error } = await db.rpc('audit_event', {
        // No company on it: a client's admins can read their own company's entries, and this isn't theirs.
        p_action: ALERT_SENT_ACTION,
        p_details: { key: alert.key },
      });
      if (error) throw new Error(`sent, but not marked as sent (${error.code ?? 'no code'})`);
    },
    sender: createEmailSender({
      resendApiKey: env.RESEND_API_KEY || undefined,
      mailpitUrl: env.MAILPIT_URL || undefined,
      defaultFrom: env.EMAIL_FROM || 'StratiqAI <hello@stratiqai.local>',
    }),
    to: alertsTo(env),
    appUrl: (env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  };
}
