/**
 * Security sprint SEC3.D and SEC3.E · What a person would try by hand, through the app's own code, on a real
 * Supabase Auth and database: work as usual, five wrong passwords, an idle hour, 12 hours, and a removed CFO.
 * It creates logins, so it runs ONLY in CI, on its throwaway local stack (`localStack`).
 */
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { createClient } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { localStack } from '@/test/local-stack';

const stack = localStack();
const { url, publishable, secret } = stack ?? { url: 'http://127.0.0.1', publishable: 'x', secret: 'x' };
const APP = 'https://app.test';
const MIN = 60_000;

/** One browser: only its cookies. `now` is the one in use. */
type Browser = Map<string, string>;
const at = vi.hoisted(() => ({ now: new Map<string, string>(), agent: '' }));

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'user-agent': at.agent, 'x-forwarded-for': '203.0.113.7' }),
  cookies: async () => ({
    get: (name: string) => (at.now.has(name) ? { name, value: at.now.get(name) } : undefined),
    getAll: () => [...at.now].map(([name, value]) => ({ name, value })),
    set: (first: string | { name: string; value: string; maxAge?: number }, value = '', options = {}) =>
      keep(at.now, typeof first === 'string' ? { name: first, value, ...options } : first),
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.doMock('@/env', () => ({
  env: () => ({
    APP_URL: APP,
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable,
    SUPABASE_SECRET_KEY: secret,
  }),
}));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', url);
vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', publishable);

function keep(browser: Browser, { name, value, maxAge }: { name: string; value: string; maxAge?: number }) {
  if (maxAge === 0 || value === '') browser.delete(name);
  else browser.set(name, value);
}

const { signInAction } = await import('./actions');
const { getSession, requireOnboardedMember } = await import('./session');
const { proxy } = await import('@/proxy');
const { POST: stillHere } = await import('@/app/api/active/route');
const { removeAdvisorAction } = await import('@/app/(app)/settings/team/actions');
const { createClient: serverClient } = await import('@/lib/supabase/server');

/** Where an action or a guard sends them, or 'stays'. */
const sentTo = (run: Promise<unknown>) =>
  run.then(
    () => 'stays',
    (e: Error) => e.message.replace('REDIRECT ', ''),
  );
const signIn = (browser: Browser, email: string, password: string, next = '') => {
  at.now = browser;
  const form = new FormData();
  for (const [name, value] of Object.entries({ email, password, next })) form.set(name, value);
  return signInAction({}, form);
};
/** A click: the proxy first, then the guard every page of the app has. */
async function click(browser: Browser, path: string): Promise<string> {
  at.now = browser;
  const cookie = [...browser].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join('; ');
  const answer = await proxy(new NextRequest(`${APP}${path}`, { headers: { cookie } }));
  for (const change of answer.cookies.getAll()) keep(browser, change);
  const location = answer.headers.get('location');
  return location ? location.replace(APP, '') : sentTo(requireOnboardedMember());
}
const mark = (browser: Browser) => {
  at.now = browser;
  const headers = { 'sec-fetch-site': 'same-origin' };
  return stillHere(new Request(`${APP}/api/active`, { method: 'POST', headers }));
};
const lastActive = (browser: Browser, msAgo: number) => browser.set('sq_active', String(Date.now() - msAgo));

describe.skipIf(!stack)('how long a sign-in lasts, on a real Supabase Auth', () => {
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  // `pg` belongs to the repo's root, which has the database scripts.
  const { Client } = createRequire(new URL('../../../../../package.json', import.meta.url))('pg');
  const db = new Client({
    connectionString:
      process.env.SUPABASE_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  });
  const run = randomUUID();
  const password = `pw-${run}`;
  const olga = { id: '', email: `olga-${run}@example.test` };
  const priya = { id: '', email: `priya-${run}@example.test` };
  let companyId = '';

  const signInsOf = async (id: string): Promise<number> =>
    (await db.query('select count(*)::int as n from auth.sessions where user_id = $1', [id])).rows[0].n;
  /** Makes this person's sign-ins older at Supabase, then takes a new token, as an open browser does. */
  const age = async (browser: Browser, id: string, minutes: number) => {
    const { rowCount } = await db.query(
      `update auth.mfa_amr_claims set created_at = created_at - make_interval(mins => $2),
         updated_at = updated_at - make_interval(mins => $2)
       where session_id in (select s.id from auth.sessions s where s.user_id = $1)`,
      [id, minutes],
    );
    expect(rowCount).toBeGreaterThan(0);
    at.now = browser;
    const supabase = await serverClient();
    expect((await supabase.auth.refreshSession()).error).toBeNull();
    const began = (await supabase.auth.getClaims()).data?.claims.amr as { timestamp: number }[];
    expect(Date.now() / 1000 - began[0]!.timestamp).toBeGreaterThan(minutes * 60 - 5);
  };

  beforeAll(async () => {
    at.agent = `SEC3 ${run}`;
    if (!['127.0.0.1', 'localhost'].includes(db.host))
      throw new Error('Refusing to run: not CI’s local stack.');
    await db.connect();
    for (const person of [olga, priya]) {
      const made = await admin.auth.admin.createUser({ email: person.email, password, email_confirm: true });
      if (made.error) throw made.error;
      person.id = made.data.user.id;
    }
    const company = await admin
      .from('companies')
      .insert({ name: 'SEC3 test co', is_test: true, onboarding_completed_at: new Date().toISOString() })
      .select('id')
      .single();
    if (company.error) throw company.error;
    companyId = company.data.id;
    const joined = await admin.from('memberships').insert([
      { user_id: olga.id, company_id: companyId, role: 'owner' },
      { user_id: priya.id, company_id: companyId, role: 'advisor' },
    ]);
    if (joined.error) throw joined.error;
  });
  afterAll(async () => {
    if (companyId) await admin.from('companies').delete().eq('id', companyId);
    for (const { id } of [olga, priya]) if (id) await admin.auth.admin.deleteUser(id);
    await db.end();
  });

  it('1 · signing in and working feels the same as before', async () => {
    const laptop: Browser = new Map();
    expect(await sentTo(signIn(laptop, olga.email, password, '/revenue'))).toBe('/revenue');
    expect(await click(laptop, '/revenue')).toBe('stays');
    expect((await mark(laptop)).status).toBe(204);
    expect(await click(laptop, '/settings/team')).toBe('stays');
  });

  it('2 · five wrong passwords are five entries, without the email or the password', async () => {
    const laptop: Browser = new Map();
    for (let i = 0; i < 5; i++)
      expect(await signIn(laptop, olga.email, `wrong-${run}`)).toEqual({
        error: expect.stringMatching(/don't match/),
      });
    expect(await sentTo(signIn(laptop, olga.email, password, '/command'))).toBe('/command');

    const { data: log } = await admin
      .from('audit_log')
      .select('*')
      .eq('user_agent', at.agent)
      .eq('action', 'auth.sign_in_failed');
    expect(log).toHaveLength(5);
    expect(new Set(log?.map((row) => row.details.email_hash)).size).toBe(1);
    expect(log?.[0].details).toMatchObject({ area: 'app', reason: 'invalid_credentials' });
    const kept = JSON.stringify(log);
    expect(kept).not.toContain(olga.email);
    expect(kept).not.toContain(`wrong-${run}`);
  });

  it('3 · an hour without activity signs this browser out, and signing in goes back to the page', async () => {
    const phone: Browser = new Map();
    const laptop: Browser = new Map();
    await sentTo(signIn(phone, olga.email, password));
    await sentTo(signIn(laptop, olga.email, password));
    await age(laptop, olga.id, 3 * 60);

    lastActive(laptop, 30 * MIN);
    expect(await click(laptop, '/revenue')).toBe('stays');

    lastActive(laptop, 62 * MIN);
    const before = await signInsOf(olga.id);
    expect((await mark(laptop)).status).toBe(401);
    expect(await click(laptop, '/revenue')).toBe('/sign-in?next=%2Frevenue&ended=1');
    expect(await signInsOf(olga.id)).toBe(before - 1);
    expect(await getSession()).toBeNull();
    expect([...laptop.keys()].filter((name) => name.includes('auth-token'))).toEqual([]);

    expect(await sentTo(signIn(laptop, olga.email, password, '/revenue'))).toBe('/revenue');
    expect(await click(laptop, '/revenue')).toBe('stays');
  });

  it('3b · after 12 hours it ends, however active they are', async () => {
    const laptop: Browser = new Map();
    await sentTo(signIn(laptop, olga.email, password));
    await age(laptop, olga.id, 12 * 60 + 5);
    lastActive(laptop, 0);
    expect(await click(laptop, '/revenue')).toBe('/sign-in?next=%2Frevenue&ended=1');
  });

  it('4 · removing a CFO signs them out at their next click, and only them', async () => {
    const owner: Browser = new Map();
    const cfo: Browser = new Map();
    await sentTo(signIn(owner, olga.email, password));
    await sentTo(signIn(cfo, priya.email, password));
    expect(await click(cfo, '/revenue')).toBe('stays');

    at.now = owner;
    const form = new FormData();
    form.set('user_id', priya.id);
    await removeAdvisorAction(form);

    expect(await signInsOf(priya.id)).toBe(0);
    expect(await click(cfo, '/revenue')).toMatch(/^\/sign-in/);
    expect(await click(owner, '/settings/team')).toBe('stays');
  });
});
