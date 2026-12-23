/**
 * Security sprint SEC5.E · Each alert fires once, for real: a real database, the app's own records, and an email
 * that arrives in the mail catcher. It creates logins, so it runs ONLY in CI, on its throwaway local stack.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServerDb } from '@stratiq/db/connectors';
import { signInMark } from '@stratiq/db/sign-in-mark';
import { beforeAll, describe, expect, it } from 'vitest';
import { sendDueAlerts } from './send';
import { alertDeps } from './supabase';

/** CI's local stack from `.env.local`. Null unless asked for; refuses any address that isn't this machine's. */
function localStack(): NodeJS.ProcessEnv | null {
  if (process.env.STRATIQ_ALERTS_DB !== '1') return null;
  const file = fileURLToPath(new URL('../../../../.env.local', import.meta.url));
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/) : [];
  const read = (name: string) => {
    const value = process.env[name] ?? lines.find((l) => l.startsWith(`${name}=`))?.slice(name.length + 1);
    if (!value) throw new Error(`STRATIQ_ALERTS_DB=1 needs ${name}`);
    const plain = value.replace(/^["']|["']$/g, '');
    if (name.endsWith('URL') && !['127.0.0.1', 'localhost'].includes(new URL(plain).hostname))
      throw new Error('Refusing to run: these tests run only on CI’s local stack.');
    return plain;
  };
  const names = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'MAILPIT_URL'] as const;
  return Object.fromEntries(names.map((n) => [n, read(n)])) as NodeJS.ProcessEnv;
}

const stack = localStack();

describe.skipIf(!stack)('the security alerts, on a real database and mail catcher', () => {
  const run = randomUUID().slice(0, 8);
  const company = `Alerts ${run}`;
  const inbox = `alerts-${run}@stratiq.test`;
  const olga = `olga-${run}@acme.test`;
  const env = { ...stack, SECURITY_ALERTS_TO: inbox, APP_URL: 'https://app.test' } as NodeJS.ProcessEnv;
  const db = stack ? createServerDb(stack.NEXT_PUBLIC_SUPABASE_URL!, stack.SUPABASE_SECRET_KEY!) : null!;
  const look = () => sendDueAlerts(alertDeps(db, env), Date.now());
  const ok = <T extends { error: unknown }>(answer: T): T => {
    expect(answer.error).toBeNull();
    return answer;
  };
  const login = async (email: string) => {
    const made = ok(await db.auth.admin.createUser({ email, email_confirm: true }));
    return made.data.user!.id;
  };
  const subjects = async () => {
    const answer = await fetch(
      `${stack!.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${inbox}`)}`,
    );
    const { messages } = (await answer.json()) as { messages: { Subject: string; ID: string }[] };
    return messages.map((m) => m.Subject).sort();
  };
  let companyId = '';
  let olgaId = '';
  let samId = '';

  beforeAll(async () => {
    // Whatever earlier test steps left behind is told first, to another inbox.
    await sendDueAlerts(alertDeps(db, { ...env, SECURITY_ALERTS_TO: 'before@stratiq.test' }), Date.now());
    companyId = ok(await db.from('companies').insert({ name: company }).select('id').single()).data!.id;
    olgaId = await login(olga);
    samId = await login(`sam-${run}@staff.test`);
    ok(await db.from('memberships').insert({ user_id: olgaId, company_id: companyId, role: 'owner' }));
    ok(await db.from('staff').insert({ user_id: samId, role: 'support' }));
  });

  it('nothing happened: no email', async () => {
    expect(await look()).toEqual({ sent: 0 });
  });

  it('wrong phone codes, a failed sync and support access each arrive once, and never again', async () => {
    // The server's key acting for Olga, as the app writes a person's events.
    const asOlga = createServerDb(stack!.NEXT_PUBLIC_SUPABASE_URL!, stack!.SUPABASE_SECRET_KEY!, {
      actorId: olgaId,
    });
    for (let i = 0; i < 5; i += 1) ok(await asOlga.rpc('audit_event', { p_action: 'auth.two_step_failed' }));
    ok(
      await db.from('sync_runs').insert({
        company_id: companyId,
        source: 'quickbooks',
        kind: 'nightly',
        status: 'failed',
        finished_at: new Date(Date.now() + 1000).toISOString(),
        error: 'The sync stopped: a made-up reason',
      }),
    );
    ok(
      await db.rpc('open_break_glass', {
        p_staff_user_id: samId,
        p_company_id: companyId,
        p_reason: 'A made-up support ticket for this test',
      }),
    );
    expect(await look()).toEqual({ sent: 3 });
    expect(await subjects()).toEqual(
      [
        'StratiqAI alert: 5 wrong phone codes for one login',
        `StratiqAI alert: the QuickBooks sync failed for ${company}`,
        `StratiqAI alert: sam-${run}@staff.test opened ${company}’s numbers`,
      ].sort(),
    );
    expect(await look()).toEqual({ sent: 0 });
  });

  it('ten failed sign-ins arrive once, and the email names the company of the login, not its address', async () => {
    const mark = signInMark(olga, stack!.SUPABASE_SECRET_KEY!);
    for (let i = 0; i < 10; i += 1)
      ok(
        await db.rpc('audit_event', {
          p_action: 'auth.sign_in_failed',
          p_details: { email_hash: mark, area: 'app', reason: 'invalid_credentials' },
        }),
      );
    const facts = await alertDeps(db, env).facts(Date.now());
    expect(facts.failures.filter((f) => f.login === mark)).toHaveLength(10);
    expect(await alertDeps(db, env).loginFor(mark)).toEqual({ userId: olgaId, place: company });
    // An earlier step of this CI run may have sent a sign-in alert within the hour, so look an hour on.
    const later = Date.now() + 61 * 60_000;
    expect(await sendDueAlerts(alertDeps(db, env), later)).toEqual({ sent: 1 });
    expect((await subjects()).filter((s) => s.includes('failed sign-ins'))).toHaveLength(1);
    expect(await sendDueAlerts(alertDeps(db, env), later)).toEqual({ sent: 0 });
  });

  it('a client’s own admins can’t see that we were told', async () => {
    const marks = ok(await db.from('audit_log').select('company_id').eq('action', 'alert.sent')).data!;
    expect(marks.length).toBeGreaterThanOrEqual(4);
    expect(marks.every((m) => m.company_id === null)).toBe(true);
  });
});
