/**
 * Security sprint SEC4.B · The hand test for "one check before the server's own key", done by code: a real owner,
 * CFO, member and viewer sign in and use the app's own pages, routes and actions on a real Supabase database, and
 * a new client goes from "Add client" to an open company. It creates logins, so it runs ONLY in CI, on its
 * throwaway local stack (`localStack`).
 *
 * Nothing leaves that machine: Intuit is played by `fetch` below, jobs are only noted, and Nova is the free
 * stand-in. Any other address fails the test.
 */
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServerDb } from '@stratiq/db/connectors';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { localStack } from '@/test/local-stack';
import { engineRunDeps } from '../../../../../packages/jobs/src/engine/deps';
import { runEngineForCompany } from '../../../../../packages/jobs/src/engine/run';

const stack = localStack();
const { url, publishable, secret } = stack ?? { url: 'http://127.0.0.1', publishable: 'x', secret: 'x' };
const APP = 'https://app.test';
const MAIL = 'http://127.0.0.1:54324';
const LONG = 120_000;

/** One browser: only its cookies. `now` is the one in use; `jobs` is what was asked of the job runner. */
type Browser = Map<string, string>;
const at = vi.hoisted(() => ({
  now: new Map<string, string>(),
  agent: '',
  jobs: [] as { name: string; data: { companyId: string; kind?: string } }[],
}));

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'user-agent': at.agent, 'x-forwarded-for': '203.0.113.8' }),
  cookies: async () => ({
    get: (name: string) => (at.now.has(name) ? { name, value: at.now.get(name) } : undefined),
    getAll: () => [...at.now].map(([name, value]) => ({ name, value })),
    set: (first: string | { name: string; value: string; maxAge?: number }, value = '', options = {}) =>
      keep(at.now, typeof first === 'string' ? { name: first, value, ...options } : first),
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock('@stratiq/jobs', async (original) => ({
  ...(await original<object>()),
  inngest: { send: async (event: (typeof at.jobs)[number]) => void at.jobs.push(event) },
}));
vi.doMock('@/env', () => ({
  env: () => ({
    APP_URL: APP,
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable,
    SUPABASE_SECRET_KEY: secret,
    MAILPIT_URL: MAIL,
    EMAIL_FROM: 'StratiqAI <hello@stratiq.test>',
    TEAM_INBOX: 'team@stratiq.test',
  }),
}));
for (const [name, value] of Object.entries({
  APP_URL: APP,
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable,
  SUPABASE_SECRET_KEY: secret,
  INTUIT_CLIENT_ID: 'made-up-id',
  INTUIT_CLIENT_SECRET: 'made-up-secret',
  INTUIT_ENVIRONMENT: 'sandbox',
  INTUIT_ALLOW_PRODUCTION: '',
}))
  vi.stubEnv(name, value);

const realFetch = globalThis.fetch;
vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
  const { hostname } = new URL(input instanceof Request ? input.url : String(input));
  if (hostname.endsWith('.intuit.com'))
    return Response.json({
      access_token: 'made-up-access',
      refresh_token: 'made-up-refresh',
      expires_in: 3600,
      x_refresh_token_expires_in: 8_640_000,
    });
  if (!['127.0.0.1', 'localhost'].includes(hostname)) throw new Error(`Refused: a call to ${hostname}`);
  return realFetch(input, init);
});

function keep(browser: Browser, { name, value, maxAge }: { name: string; value: string; maxAge?: number }) {
  if (maxAge === 0 || value === '') browser.delete(name);
  else browser.set(name, value);
}

const { signInAction, confirmLinkAction, setPasswordAction } = await import('./actions');
const { requireOnboardedMember } = await import('./session');
const { inviteTeammateAction } = await import('@/app/(app)/settings/team/actions');
const { default: ConnectionsPage } = await import('@/app/(app)/connections/page');
const { loadAppRun } = await import('@/lib/run/load');
const { GET: connectionStatus } = await import('@/app/api/connections/quickbooks/status/route');
const { POST: refresh } = await import('@/app/api/connections/quickbooks/refresh/route');
const { POST: disconnect } = await import('@/app/api/connections/quickbooks/disconnect/route');
const { GET: connectStart } = await import('@/app/api/connect/quickbooks/start/route');
const { GET: connectReturn } = await import('@/app/api/connect/quickbooks/callback/route');
const { POST: askNova } = await import('@/app/api/nova/ask/route');
const { POST: thumb } = await import('@/app/api/nova/feedback/route');
const { GET: listChats } = await import('@/app/api/nova/chats/route');
const { GET: openChat, DELETE: deleteChat } = await import('@/app/api/nova/chats/[id]/route');
const { POST: saveWhatIf } = await import('@/app/api/what-if/save/route');
const { GET: listMemories, POST: addMemory } = await import('@/app/api/memory/route');
const { POST: changeMemory } = await import('@/app/api/memory/[id]/route');
const { addClientAction, refreshClientAction, setClientStatusAction } =
  await import('@/app/admin/(console)/actions');
const onboarding = await import('@/app/(onboarding)/onboarding/actions');

const formOf = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
};
/** Does something as the person whose browser this is. */
const as = <T>(browser: Browser, run: () => Promise<T>): Promise<T> => {
  at.now = browser;
  return run();
};
/** Where an action sends them, or 'stays'. */
const sentTo = (run: Promise<unknown>) =>
  run.then(
    () => 'stays',
    (e: Error) => {
      if (!e.message.startsWith('REDIRECT ')) throw e;
      return e.message.replace('REDIRECT ', '');
    },
  );
const send = (path: string, body: unknown, method = 'POST') =>
  new Request(`${APP}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  });
const idOf = (id: string) => ({ params: Promise.resolve({ id }) });
const count = (events: typeof at.jobs, companyId: string, kind: string) =>
  events.filter((e) => e.data.companyId === companyId && e.data.kind === kind).length;

describe.skipIf(!stack)('every role, signed in for real, on a real database', () => {
  const db = createServerDb(url, secret);
  const run = randomUUID().slice(0, 8);
  const password = `Pw-${randomUUID()}`;
  const people = {
    owner: `owner-${run}@example.test`,
    cfo: `cfo-${run}@example.test`,
    member: `member-${run}@example.test`,
    staff: `staff-${run}@example.test`,
    viewer: `viewer-${run}@example.test`,
    newOwner: `new-owner-${run}@example.test`,
  };
  type Person = keyof typeof people;
  const browsers = Object.fromEntries(Object.keys(people).map((p) => [p, new Map()])) as Record<
    Person,
    Browser
  >;
  const ids: Partial<Record<Person, string>> = {};
  let companyId = '';
  let newCompanyId = '';
  /** The viewer's chat with Nova. */
  let chatId = '';

  const ok = <T extends { error: unknown }>(answer: T): T => {
    expect(answer.error).toBeNull();
    return answer;
  };
  const login = async (person: Person) => {
    const made = ok(await db.auth.admin.createUser({ email: people[person], password, email_confirm: true }));
    ids[person] = made.data.user!.id;
  };
  const signIn = (person: Person, area = '') =>
    as(browsers[person], () => sentTo(signInAction({}, formOf({ email: people[person], password, area }))));
  /** The practice company's books and one engine run, as the first sync and the nightly job would leave them. */
  const giveNumbers = async (id: string) => {
    execFileSync('node', ['scripts/fixtures/load-practice-company.mjs', '--company', id], {
      cwd: fileURLToPath(new URL('../../../../../', import.meta.url)),
      stdio: 'pipe',
      env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret },
    });
    const first = await runEngineForCompany(engineRunDeps(db), { companyId: id, trigger: 'manual' });
    expect(first.status).toBe('succeeded');
  };
  /** Opens the invite that arrived by email and chooses a password, as the page's two buttons do. */
  const acceptInvite = async (person: Person) => {
    const found = await realFetch(
      `${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${people[person]}`)}`,
    );
    const { messages } = (await found.json()) as { messages: { ID: string; Subject: string }[] };
    expect(messages.map((m) => m.Subject)).toEqual(["You're invited to StratiqAI"]);
    const mail = (await (await realFetch(`${MAIL}/api/v1/message/${messages[0]!.ID}`)).json()) as {
      HTML: string;
    };
    const token_hash = /token_hash=([^&"]+)/.exec(mail.HTML)?.[1] ?? '';
    const opened = as(browsers[person], () =>
      sentTo(confirmLinkAction(formOf({ type: 'invite', token_hash }))),
    );
    expect(await opened).toBe('/set-password');
    const to = await as(browsers[person], () =>
      sentTo(setPasswordAction({}, formOf({ password, confirm: password }))),
    );
    const { data } = ok(await db.from('profiles').select('id').eq('email', people[person]).single());
    ids[person] = data!.id;
    return to;
  };
  /** "Connect to QuickBooks", Intuit's page (played here), and the way back. Answers where they land. */
  const connectQuickBooks = async (person: Person) => {
    const browser = browsers[person];
    const left = await as(browser, () =>
      connectStart(new NextRequest(`${APP}/api/connect/quickbooks/start`)),
    );
    const to = new URL(left.headers.get('location')!);
    if (to.origin === APP) return to.pathname + to.search;
    const nonce = left.cookies.getAll().map((c) => `${c.name}=${c.value}`);
    const back = new URL(`${APP}/api/connect/quickbooks/callback`);
    back.search = String(
      new URLSearchParams({
        code: 'made-up',
        realmId: '9341452000000000',
        state: to.searchParams.get('state')!,
      }),
    );
    const returned = await as(browser, () =>
      connectReturn(new NextRequest(back, { headers: { cookie: nonce.join('; ') } })),
    );
    return returned.headers.get('location')!.replace(APP, '');
  };
  /** Who the audit log says changed this table for this company. */
  const actors = async (company: string, table: string) => {
    const { data } = ok(
      await db.from('audit_log').select('actor_id').eq('company_id', company).eq('table_name', table),
    );
    return [...new Set(data!.map((row) => row.actor_id))];
  };

  beforeAll(async () => {
    at.agent = `SEC4 ${run}`;
    for (const person of ['owner', 'cfo', 'member', 'staff'] as const) await login(person);
    const company = ok(
      await db
        .from('companies')
        .insert({
          name: `SEC4 test co ${run}`,
          is_test: true,
          status: 'active',
          onboarding_completed_at: new Date().toISOString(),
        })
        .select('id')
        .single(),
    );
    companyId = company.data!.id;
    ok(
      await db.from('memberships').insert([
        { user_id: ids.owner!, company_id: companyId, role: 'owner' },
        { user_id: ids.cfo!, company_id: companyId, role: 'advisor' },
        { user_id: ids.member!, company_id: companyId, role: 'member' },
      ]),
    );
    ok(await db.from('staff').insert({ user_id: ids.staff!, role: 'admin' }));
    await giveNumbers(companyId);
    for (const person of ['owner', 'cfo', 'member'] as const)
      expect(await signIn(person)).not.toMatch(/sign-in|no-access/);
    expect(await signIn('staff', 'admin')).toMatch(/^\/admin/);
  }, LONG);
  afterAll(async () => {
    await db.from('leads').delete().eq('work_email', people.newOwner);
    for (const id of [companyId, newCompanyId]) if (id) await db.from('companies').delete().eq('id', id);
    for (const id of Object.values(ids)) await db.auth.admin.deleteUser(id);
  }, LONG);

  it(
    '1 · the owner invites a viewer: the email arrives, and its link brings them into this company only',
    async () => {
      const sent = await as(browsers.owner, () =>
        inviteTeammateAction({}, formOf({ email: people.viewer, role: 'viewer' })),
      );
      expect(sent).toEqual({ notice: expect.stringContaining('Invite sent') });
      expect(await acceptInvite('viewer')).not.toMatch(/sign-in|no-access|link=expired/);
      const { data } = ok(await db.from('memberships').select('company_id, role').eq('user_id', ids.viewer!));
      expect(data).toEqual([{ company_id: companyId, role: 'viewer' }]);
    },
    LONG,
  );

  it('1b · a member and a viewer cannot invite anyone', async () => {
    for (const person of ['member', 'viewer'] as const)
      expect(
        await as(browsers[person], () =>
          inviteTeammateAction({}, formOf({ email: `x-${run}@example.test`, role: 'viewer' })),
        ),
      ).toEqual({ error: expect.stringMatching(/Only an owner or admin/) });
  });

  it('2 · the owner connects QuickBooks; a member and a viewer are refused', async () => {
    for (const person of ['member', 'viewer'] as const)
      expect(await connectQuickBooks(person)).toBe('/connections?quickbooks=not-allowed');
    expect(await connectQuickBooks('owner')).toBe('/connections?quickbooks=connected');
    expect(count(at.jobs, companyId, 'first_load')).toBe(1);
    const { data } = ok(
      await db.from('connections').select('source, status, connected_by').eq('company_id', companyId),
    );
    expect(data).toEqual([{ source: 'quickbooks', status: 'connected', connected_by: ids.owner }]);
    expect(await actors(companyId, 'connections')).toEqual([ids.owner]);
  });

  it.each(['owner', 'cfo', 'member', 'viewer'] as const)(
    '3 · the %s sees the numbers and the connections, and can refresh',
    async (person) => {
      const manages = person === 'owner' || person === 'cfo';
      const page = await as(browsers[person], () => ConnectionsPage({ searchParams: Promise.resolve({}) }));
      expect(page.props.quickbooks).toMatchObject({
        canManage: manages,
        view: { canConnect: false, canDisconnect: true },
      });
      const status = await as(browsers[person], connectionStatus);
      expect(status.status).toBe(200);
      expect(await status.json()).toMatchObject({ canConnect: false, canRefresh: true });

      const numbers = await as(browsers[person], async () => loadAppRun(await requireOnboardedMember()));
      expect(numbers.broken).toBe(false);
      expect(numbers.run).not.toBeNull();

      const before = count(at.jobs, companyId, 'refresh');
      expect((await as(browsers[person], refresh)).status).toBe(202);
      expect(count(at.jobs, companyId, 'refresh')).toBe(before + 1);
    },
    LONG,
  );

  it('3b · straight after a refresh, everyone is told when the next one can start', async () => {
    const now = new Date().toISOString();
    ok(
      await db.from('sync_runs').insert({
        company_id: companyId,
        source: 'quickbooks',
        kind: 'refresh',
        status: 'succeeded',
        started_at: now,
        finished_at: now,
      }),
    );
    for (const person of ['owner', 'viewer'] as const) {
      const answer = await as(browsers[person], refresh);
      expect(answer.status).toBe(429);
      expect((await answer.json()).retryAfterSeconds).toBeGreaterThan(0);
    }
    // Our team's button on the client's page counts towards the same limit.
    const staff = await as(browsers.staff, () =>
      refreshClientAction({}, formOf({ company_id: companyId, source: 'quickbooks' })),
    );
    expect(staff.error).toBeTruthy();
    expect(staff.error).not.toMatch(/no longer exists|didn't start/);
  });

  it(
    '4 · a viewer asks Nova, presses the thumb, and finds the chat again',
    async () => {
      const answer = await as(browsers.viewer, () =>
        askNova(send('/api/nova/ask', { question: 'How many months of runway do we have?' })),
      );
      expect(answer.status).toBe(200);
      const events = (await answer.text())
        .split('\n')
        .filter((line) => line.startsWith('data: '))
        .map((line) => JSON.parse(line.slice(6)));
      expect(events.filter((e) => e.type === 'error')).toEqual([]);
      const last = events.at(-1);
      expect(last).toMatchObject({ type: 'answer', messageId: expect.any(String) });
      chatId = last.conversationId;

      const pressed = await as(browsers.viewer, () =>
        thumb(send('/api/nova/feedback', { messageId: last.messageId, rating: 'up' })),
      );
      expect(pressed.status).toBe(200);
      const opened = await as(browsers.viewer, () => openChat(send('/', null, 'GET'), idOf(chatId)));
      const { messages } = await opened.json();
      expect(messages).toHaveLength(2);
      expect(messages[1]).toMatchObject({ id: last.messageId, rating: 'up' });
    },
    LONG,
  );

  it('4b · nobody else can rate or delete the viewer’s chat; the viewer can', async () => {
    const { data } = ok(
      await db
        .from('conversation_messages')
        .select('id')
        .eq('conversation_id', chatId)
        .eq('role', 'assistant'),
    );
    for (const person of ['owner', 'cfo', 'member'] as const) {
      const rated = await as(browsers[person], () =>
        thumb(send('/api/nova/feedback', { messageId: data![0]!.id, rating: 'down' })),
      );
      expect(rated.status).toBe(404);
      const gone = await as(browsers[person], () => deleteChat(send('/', null, 'DELETE'), idOf(chatId)));
      expect(gone.status).toBe(404);
    }
    const mine = async () => (await (await as(browsers.viewer, listChats)).json()).chats;
    expect(await mine()).toHaveLength(1);
    const gone = await as(browsers.viewer, () => deleteChat(send('/', null, 'DELETE'), idOf(chatId)));
    expect(gone.status).toBe(200);
    expect(await mine()).toEqual([]);
  });

  it(
    '5 · the CFO saves a what-if under their own name; a member and a viewer are refused in words',
    async () => {
      const whatIf = { revenueGrowthPpm: 20_000, hires: [] };
      const save = (person: Person) =>
        as(browsers[person], () =>
          saveWhatIf(send('/api/what-if/save', { whatIf, reason: 'A made-up reason for this test' })),
        );
      const saved = async () =>
        ok(await db.from('assumption_sets').select('version, created_by').eq('company_id', companyId)).data;

      for (const person of ['member', 'viewer'] as const) {
        const refused = await save(person);
        expect(refused.status).toBe(422);
        expect((await refused.json()).problems).toHaveLength(1);
      }
      expect(await saved()).toEqual([]);

      const answer = await save('cfo');
      expect(await answer.json()).toMatchObject({ ok: true, savedAfterVersion: null });
      expect(await saved()).toEqual([{ version: expect.any(Number), created_by: ids.cfo }]);
    },
    LONG,
  );

  it('6 · the owner, the CFO and a member add, edit and forget a memory; a viewer only reads', async () => {
    const list = async (person: Person) =>
      (await as(browsers[person], () => listMemories(send('/api/memory', null, 'GET')))).json();
    for (const person of ['owner', 'cfo', 'member'] as const) {
      const words = `We renew the office lease in May (${person})`;
      const added = await as(browsers[person], () => addMemory(send('/api/memory', { body: words })));
      expect(added.status).toBe(200);
      const { memory } = await added.json();
      const change = (who: Person, body: object) =>
        as(browsers[who], () => changeMemory(send(`/api/memory/${memory.id}`, body), idOf(memory.id)));

      expect((await change('viewer', { action: 'forget' })).status).toBe(403);
      const seen = await list('viewer');
      expect(seen.canEdit).toBe(false);
      expect(JSON.stringify(seen.memories)).toContain(words);

      const edited = await change(person, { action: 'edit', body: `${words}, not June` });
      expect(edited.status).toBe(200);
      expect(JSON.stringify(await edited.json())).toContain('not June');
      expect((await change(person, { action: 'forget' })).status).toBe(200);
      expect(JSON.stringify((await list(person)).memories)).not.toContain(words);
    }
    const refused = await as(browsers.viewer, () => addMemory(send('/api/memory', { body: 'A viewer' })));
    expect(refused.status).toBe(403);
  });

  it('6b · a member and a viewer cannot disconnect QuickBooks; the CFO can', async () => {
    const status = async () =>
      ok(await db.from('connections').select('status').eq('company_id', companyId).single()).data!.status;
    for (const person of ['member', 'viewer'] as const)
      expect((await as(browsers[person], disconnect)).status).toBe(403);
    expect(await status()).toBe('connected');
    expect((await as(browsers.cfo, disconnect)).status).toBe(200);
    expect(await status()).toBe('disconnected');
  });

  it('7 · our team adds a client, and the owner’s invite email opens onboarding', async () => {
    const opened = await as(browsers.staff, () =>
      sentTo(
        addClientAction(
          {},
          formOf({
            company: `SEC4 new co ${run}`,
            name: 'New Owner',
            email: people.newOwner,
            stage: 'seed',
            plan: 'design-partner',
          }),
        ),
      ),
    );
    expect(opened).toMatch(/^\/admin\/clients\/[0-9a-f-]{36}\?invited=1$/);
    newCompanyId = opened.split('/')[3]!.split('?')[0]!;
    // The practice books load only into a test company.
    ok(await db.from('companies').update({ is_test: true }).eq('id', newCompanyId));
    expect(await acceptInvite('newOwner')).toBe('/onboarding');
  });

  it(
    '7b · the new owner goes through onboarding, and the company opens',
    async () => {
      const step = (action: () => Promise<unknown>) => as(browsers.newOwner, () => sentTo(action()));
      expect(await step(onboarding.continueWelcomeAction)).toBe('/onboarding/company');
      const details = formOf({
        name: `SEC4 renamed co ${run}`,
        stage: 'seed',
        team_size: '9',
        fiscal_year_start_month: '4',
        timezone: 'America/New_York',
      });
      expect(await step(() => onboarding.saveCompanyAction({}, details))).toBe('/onboarding/quickbooks');
      expect(await connectQuickBooks('newOwner')).toBe('/onboarding/quickbooks?quickbooks=connected');
      expect(await step(onboarding.skipStripeAction)).toBe('/onboarding/reading');
      expect((await as(browsers.newOwner, onboarding.readingStatusAction)).state).toBe('reading');

      // The first sync and the first numbers, as the jobs would save them.
      const now = new Date().toISOString();
      ok(
        await db.from('sync_runs').insert({
          company_id: newCompanyId,
          source: 'quickbooks',
          kind: 'first_load',
          status: 'succeeded',
          started_at: now,
          finished_at: now,
        }),
      );
      await giveNumbers(newCompanyId);
      expect((await as(browsers.newOwner, onboarding.readingStatusAction)).state).toBe('done');
      expect(await step(onboarding.finishOnboardingAction)).not.toMatch(/onboarding|sign-in/);

      const { data } = ok(
        await db
          .from('companies')
          .select('name, team_size, fiscal_year_start_month, status, onboarding_completed_at')
          .eq('id', newCompanyId)
          .single(),
      );
      expect(data).toEqual({
        name: `SEC4 renamed co ${run}`,
        team_size: 9,
        fiscal_year_start_month: 4,
        status: 'active',
        onboarding_completed_at: expect.any(String),
      });
      expect(await actors(newCompanyId, 'onboarding_progress')).toContain(ids.newOwner);
      const numbers = await as(browsers.newOwner, async () => loadAppRun(await requireOnboardedMember()));
      expect(numbers.run).not.toBeNull();
    },
    LONG,
  );

  it('7c · finishing onboarding never reopens a client our team paused', async () => {
    const paused = await as(browsers.staff, () =>
      setClientStatusAction({}, formOf({ company_id: newCompanyId, to: 'paused' })),
    );
    expect(paused).toEqual({ notice: 'Paused.' });
    await as(browsers.newOwner, () => sentTo(onboarding.finishOnboardingAction()));
    const { data } = ok(await db.from('companies').select('status').eq('id', newCompanyId).single());
    expect(data!.status).toBe('paused');
  });

  it('8 · the new client’s owner sees nothing of the first company', async () => {
    const list = await as(browsers.newOwner, () => listMemories(send('/api/memory', null, 'GET')));
    expect((await list.json()).memories).toEqual([]);
    const chat = await as(browsers.newOwner, () => openChat(send('/', null, 'GET'), idOf(chatId)));
    expect(chat.status).toBe(404);
  });
});
