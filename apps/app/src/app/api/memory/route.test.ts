// S12.4.1, S12.4.2, S12.4.3, S12.2.2 · The memory doors: reads as the signed-in person, for their own company
// only; every act goes through @stratiq/db/memories acting for the person (x-sq-actor), whatever the request
// body claims; viewers, the practice tour and other sites change nothing; a refusal echoes no words.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Memory } from '@stratiq/db/memories';

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';
const OTHER = 'c0000000-0000-4000-8000-00000000000b';
const M1 = 'b0000000-0000-4000-8000-000000000001';
const M2 = 'b0000000-0000-4000-8000-000000000002';
const userDb = { pretend: 'the person’s own client' };
const serverDb = { pretend: 'the server client acting for the person' };

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  createAdminClient: vi.fn(),
  reads: { list: vi.fn(), byIds: vi.fn() },
  writes: { remember: vi.fn(), keep: vi.fn(), edit: vi.fn(), forget: vi.fn(), turnDown: vi.fn() },
  decisionEvents: vi.fn(),
  readsOn: vi.fn(),
  writesOn: vi.fn(),
  pause: { read: vi.fn(), set: vi.fn() },
  pauseOn: vi.fn(),
  members: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ getSession: mocks.getSession }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => userDb }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({ ip: 'x' }) }));
vi.mock('@stratiq/db/memories', async (original) => ({
  ...(await original<typeof import('@stratiq/db/memories')>()),
  memoryReads: (db: unknown) => {
    mocks.readsOn(db);
    return mocks.reads;
  },
  memoryWrites: (db: unknown) => {
    mocks.writesOn(db);
    return mocks.writes;
  },
  memoryPause: (db: unknown) => ({
    read: (companyId: string) => {
      mocks.pauseOn('read', db);
      return mocks.pause.read(companyId);
    },
    set: (input: unknown) => {
      mocks.pauseOn('set', db);
      return mocks.pause.set(input);
    },
  }),
}));
vi.mock('@stratiq/db', async (original) => ({
  ...(await original<typeof import('@stratiq/db')>()),
  listCompanyMembers: mocks.members,
}));
vi.mock('@stratiq/db/decisions', async (original) => ({
  ...(await original<typeof import('@stratiq/db/decisions')>()),
  decisionReads: () => ({ decisionEvents: mocks.decisionEvents }),
}));

const { PRACTICE_CO_ID: PRACTICE } = await import('@/lib/run/company-run');
const { GET, POST: ADD } = await import('./route');
const { DbError } = await import('@stratiq/db');
const { MEMORY_PAUSED } = await import('@stratiq/db/memories');
const { POST } = await import('./[id]/route');
const { POST: PAUSE } = await import('./pause/route');

function memory(over: Partial<Memory> = {}): Memory {
  return {
    id: M1,
    kind: 'plan',
    status: 'confirmed',
    body: 'Hire two engineers in Q1',
    topic: 'hiring plan',
    stated: null,
    source: {
      kind: 'chat',
      conversationId: 'conv-1',
      messageId: 'msg-1',
      quote: 'We are hiring two engineers in Q1',
      eventId: null,
    },
    author: { kind: 'member', userId: ME },
    chatUserId: null,
    confidence: null,
    validFrom: null,
    validTo: null,
    replacedById: null,
    createdAt: '2026-11-12T10:00:00Z',
    confirmedAt: '2026-11-12T10:00:00Z',
    editedAt: null,
    forgottenAt: null,
    ...over,
  };
}

const get = (q = '') => GET(new Request(`http://localhost/api/memory${q}`));
const post = (id: string, body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request(`http://localhost/api/memory/${id}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost', ...headers },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );

const pausePost = (body: unknown, headers: Record<string, string> = {}) =>
  PAUSE(
    new Request('http://localhost/api/memory/pause', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost', ...headers },
      body: JSON.stringify(body),
    }),
  );

const asMember = (role = 'member', companyId = OWN) =>
  mocks.getSession.mockResolvedValue({
    user: { id: ME },
    membership: { role, company_id: companyId, company: { id: companyId } },
  });

beforeEach(() => {
  vi.clearAllMocks();
  asMember();
  mocks.createAdminClient.mockReturnValue(serverDb);
  mocks.reads.list.mockResolvedValue([memory()]);
  mocks.reads.byIds.mockResolvedValue([memory()]);
  mocks.decisionEvents.mockResolvedValue({ events: [], next: null });
  mocks.pause.read.mockResolvedValue({ paused: false, changedAt: null, changedBy: null });
  mocks.members.mockResolvedValue([{ user_id: ME, email: 'ab@example.com', full_name: 'A. B.' }]);
});

describe('GET /api/memory', () => {
  it('refuses a signed-out visitor before reading anything', async () => {
    mocks.getSession.mockResolvedValue(null);
    const res = await get();
    expect(res.status).toBe(401);
    expect(mocks.reads.list).not.toHaveBeenCalled();
  });

  it('reads the kept memories as the person, for their own company only', async () => {
    const res = await get('?companyId=' + OTHER);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(mocks.readsOn).toHaveBeenCalledWith(userDb);
    expect(mocks.reads.list).toHaveBeenCalledExactlyOnceWith({ companyId: OWN, show: 'kept' });
    expect(body).toMatchObject({ ok: true, practice: false, canEdit: true });
    expect(body.memories[0]).toMatchObject({
      id: M1,
      kind: 'plan',
      body: 'Hire two engineers in Q1',
      quote: 'We are hiring two engineers in Q1',
      origin: 'you_told_me',
      on: '2026-11-12',
    });
  });

  it('a viewer reads but may not change (canEdit false)', async () => {
    asMember('viewer');
    expect(await (await get()).json()).toMatchObject({ ok: true, canEdit: false });
  });

  it('suggestions: only proposed ones, never a kept one', async () => {
    mocks.reads.list.mockResolvedValue([
      memory({ id: M1, status: 'proposed', author: { kind: 'nova', userId: null }, chatUserId: ME }),
      memory({ id: M2 }),
    ]);
    const body = await (await get('?show=suggestions')).json();
    expect(mocks.reads.list).toHaveBeenCalledWith({ companyId: OWN, show: 'suggestions' });
    expect(body.memories.map((m: { id: string }) => m.id)).toEqual([M1]);
    expect(body.memories[0].origin).toBe('nova_found');
  });

  it('a forgotten memory never shows (it has no words)', async () => {
    mocks.reads.list.mockResolvedValue([
      memory({ id: M2, status: 'forgotten', body: null, topic: null }),
      memory(),
    ]);
    const body = await (await get()).json();
    expect(body.memories.map((m: { id: string }) => m.id)).toEqual([M1]);
  });

  it('by id, for the chips; ids that are not ids are refused', async () => {
    await get(`?ids=${M1},${M2}`);
    expect(mocks.reads.byIds).toHaveBeenCalledWith({ companyId: OWN, ids: [M1, M2] });
    expect((await get('?ids=nope')).status).toBe(400);
    expect((await get('?show=everything')).status).toBe(400);
  });

  it('the practice tour and the practice company have no memories and read nothing', async () => {
    const tour = await (await get('?practice=1')).json();
    expect(tour).toEqual({
      ok: true,
      practice: true,
      canEdit: false,
      paused: false,
      pause: null,
      memories: [],
    });
    asMember('owner', PRACTICE);
    expect((await (await get()).json()).memories).toEqual([]);
    expect(mocks.reads.list).not.toHaveBeenCalled();
    expect(mocks.pause.read).not.toHaveBeenCalled();
  });

  it('memory never switched: on, with no who or when, and no team read', async () => {
    const body = await (await get()).json();
    expect(mocks.pauseOn).toHaveBeenCalledWith('read', userDb);
    expect(mocks.pause.read).toHaveBeenCalledWith(OWN);
    expect(body).toMatchObject({ paused: false, pause: null });
    expect(mocks.members).not.toHaveBeenCalled();
  });

  it('paused: says so, with who paused it and the day ("you" for the reader)', async () => {
    mocks.pause.read.mockResolvedValue({
      paused: true,
      changedAt: '2026-12-04T09:30:00Z',
      changedBy: ME,
    });
    const body = await (await get()).json();
    expect(body).toMatchObject({ paused: true, pause: { paused: true, by: 'you', on: '2026-12-04' } });
  });

  it('a teammate shows by name, and one with no name never by email (review fix 15)', async () => {
    const MATE = 'a0000000-0000-4000-8000-000000000002';
    const NAMELESS = 'a0000000-0000-4000-8000-000000000003';
    mocks.members.mockResolvedValue([
      { user_id: ME, email: 'ab@example.com', full_name: 'A. B.' },
      { user_id: MATE, email: 'cd@example.com', full_name: 'C. D.' },
      { user_id: NAMELESS, email: 'ef@example.com', full_name: null },
    ]);
    const at = { paused: false, changedAt: '2026-12-04T09:30:00Z' };
    mocks.pause.read.mockResolvedValue({ ...at, changedBy: MATE });
    expect((await (await get()).json()).pause.by).toBe('C. D.');
    mocks.pause.read.mockResolvedValue({ ...at, changedBy: NAMELESS });
    const by = (await (await get()).json()).pause.by;
    expect(by).toBe('A teammate');
    expect(by).not.toContain('@');
  });

  it('someone no longer on the team shows as a former teammate', async () => {
    mocks.pause.read.mockResolvedValue({
      paused: true,
      changedAt: '2026-12-04T09:30:00Z',
      changedBy: 'a0000000-0000-4000-8000-0000000000ff',
    });
    expect((await (await get()).json()).pause.by).toBe('A former teammate');
  });

  it('a decision memory carries what changed and the saved prediction', async () => {
    mocks.reads.list.mockResolvedValue([
      memory({
        kind: 'decision',
        topic: 'Changed hires',
        body: 'The beta needs support',
        source: { kind: 'decision', conversationId: null, messageId: null, quote: null, eventId: 'e-1' },
        author: { kind: 'system', userId: null },
      }),
    ]);
    const prediction = { custom: { kind: 'lasts', months: 9 }, base: null };
    mocks.decisionEvents.mockResolvedValue({
      events: [{ id: 'e-1', changes: ['hires'], prediction }],
      next: null,
    });
    const body = await (await get()).json();
    expect(mocks.decisionEvents).toHaveBeenCalledWith(OWN, { kinds: ['assumptions_saved'], limit: 100 });
    expect(body.memories[0]).toMatchObject({
      origin: 'you_told_me',
      decision: { changed: 'hires', prediction },
    });
  });
});

describe('POST /api/memory (Save to memory, 8 Dec 2026)', () => {
  const CHAT = 'd0000000-0000-4000-8000-000000000001';
  const add = (body: unknown, headers: Record<string, string> = {}) =>
    ADD(
      new Request('http://localhost/api/memory', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost', ...headers },
        body: JSON.stringify(body),
      }),
    );
  beforeEach(() => {
    mocks.reads.list.mockResolvedValue([]);
    mocks.writes.remember.mockResolvedValue(M1);
  });

  it('keeps the person’s words, acting for them in their own company, whatever the body claims', async () => {
    const res = await add({ body: '  We plan to hire in March ', companyId: OTHER, userId: 'someone-else' });
    expect(res.status).toBe(200);
    expect(mocks.createAdminClient).toHaveBeenCalledWith({ userId: ME, context: { ip: 'x' } });
    expect(mocks.writesOn).toHaveBeenCalledWith(serverDb);
    expect(mocks.writes.remember).toHaveBeenCalledExactlyOnceWith({
      companyId: OWN,
      userId: ME,
      memory: { kind: 'plan', body: 'We plan to hire in March' },
      from: { kind: 'memory_page' },
    });
    expect(await res.json()).toMatchObject({ ok: true, alreadyKept: false, memory: { id: M1 } });
  });

  it('from an open chat, it belongs to that chat', async () => {
    await add({ body: 'Our year ends in June', conversationId: CHAT });
    expect(mocks.writes.remember).toHaveBeenCalledWith(
      expect.objectContaining({
        memory: { kind: 'context', body: 'Our year ends in June' },
        from: { kind: 'chat', conversationId: CHAT, quote: 'Our year ends in June' },
      }),
    );
  });

  it('words already kept are not saved twice; one no longer true can be said again', async () => {
    mocks.reads.list.mockResolvedValue([memory()]);
    const res = await add({ body: 'hire two engineers in q1' });
    expect(await res.json()).toMatchObject({ ok: true, alreadyKept: true, memory: { id: M1 } });
    expect(mocks.writes.remember).not.toHaveBeenCalled();
    mocks.reads.list.mockResolvedValue([memory({ validTo: '2026-11-20' })]);
    await add({ body: 'Hire two engineers in Q1' });
    expect(mocks.writes.remember).toHaveBeenCalledOnce();
  });

  it('no words, too many, or a chat that isn’t an id are refused before anything is read', async () => {
    for (const bad of [
      {},
      null,
      { body: '   ' },
      { body: 'x'.repeat(1001) },
      { body: 'ok', conversationId: 'nope' },
    ])
      expect((await add(bad)).status).toBe(400);
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.writes.remember).not.toHaveBeenCalled();
  });

  it('signed out, a viewer, the practice company, another site or a form post save nothing', async () => {
    const words = { body: 'We sell annual plans only' };
    mocks.getSession.mockResolvedValue(null);
    expect((await add(words)).status).toBe(401);
    asMember('viewer');
    expect((await add(words)).status).toBe(403);
    asMember('owner', PRACTICE);
    expect((await add(words)).status).toBe(403);
    asMember();
    expect((await add(words, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await add(words, { 'content-type': 'application/x-www-form-urlencoded' })).status).toBe(415);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.writes.remember).not.toHaveBeenCalled();
  });

  it('while memory is paused it says so; any other refusal echoes no words', async () => {
    mocks.writes.remember.mockRejectedValue(new DbError('rememberMemory', MEMORY_PAUSED, 'memory is paused'));
    const paused = await add({ body: 'A secret plan' });
    expect(paused.status).toBe(409);
    expect((await paused.json()).message).toContain('paused');
    mocks.writes.remember.mockRejectedValue(new Error('refused: A secret plan'));
    const res = await add({ body: 'A secret plan' });
    expect(res.status).toBe(409);
    expect(JSON.stringify(await res.json())).not.toContain('secret');
  });
});

describe('POST /api/memory/:id', () => {
  it('keeps a suggestion acting for the person, in their own company, whatever the body says', async () => {
    mocks.writes.keep.mockResolvedValue(true);
    const res = await post(M1, { action: 'keep', companyId: OTHER, userId: 'someone-else' });
    expect(res.status).toBe(200);
    expect(mocks.createAdminClient).toHaveBeenCalledWith({ userId: ME, context: { ip: 'x' } });
    expect(mocks.writesOn).toHaveBeenCalledWith(serverDb);
    expect(mocks.writes.keep).toHaveBeenCalledExactlyOnceWith({ companyId: OWN, memoryId: M1 });
    expect((await res.json()).memory).toMatchObject({ id: M1 });
  });

  it('edits with the new words; empty or too long words are refused before any write', async () => {
    mocks.writes.edit.mockResolvedValue(true);
    expect((await post(M1, { action: 'edit', body: '  Hire three engineers in Q2 ' })).status).toBe(200);
    expect(mocks.writes.edit).toHaveBeenCalledWith({
      companyId: OWN,
      memoryId: M1,
      changes: { body: 'Hire three engineers in Q2' },
    });
    mocks.writes.edit.mockClear();
    expect((await post(M1, { action: 'edit', body: '   ' })).status).toBe(400);
    expect((await post(M1, { action: 'edit', body: 'x'.repeat(1001) })).status).toBe(400);
    expect(mocks.writes.edit).not.toHaveBeenCalled();
  });

  it('forget is for good: the answer carries no memory', async () => {
    mocks.writes.forget.mockResolvedValue(true);
    const res = await post(M1, { action: 'forget' });
    expect(await res.json()).toEqual({ ok: true, memory: null });
    expect(mocks.writes.forget).toHaveBeenCalledWith({ companyId: OWN, memoryId: M1 });
    expect(mocks.reads.byIds).not.toHaveBeenCalled();
  });

  it('turning a suggestion down', async () => {
    mocks.writes.turnDown.mockResolvedValue(true);
    expect(await (await post(M1, { action: 'turn_down' })).json()).toEqual({ ok: true, memory: null });
  });

  it('a viewer is refused before any client is made', async () => {
    asMember('viewer');
    const res = await post(M1, { action: 'forget' });
    expect(res.status).toBe(403);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.writes.forget).not.toHaveBeenCalled();
  });

  it('another site, a form post, a bad id or an unknown act change nothing', async () => {
    expect((await post(M1, { action: 'forget' }, { origin: 'https://evil.example' })).status).toBe(403);
    expect(
      (
        await POST(
          new Request(`http://localhost/api/memory/${M1}`, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: 'action=forget',
          }),
          { params: Promise.resolve({ id: M1 }) },
        )
      ).status,
    ).toBe(415);
    expect((await post('nope', { action: 'forget' })).status).toBe(400);
    expect((await post(M1, { action: 'delete_everything' })).status).toBe(400);
    expect(mocks.writes.forget).not.toHaveBeenCalled();
  });

  it('the practice tour and practice company change nothing', async () => {
    asMember('owner', PRACTICE);
    expect((await post(M1, { action: 'forget' })).status).toBe(403);
    expect(mocks.writes.forget).not.toHaveBeenCalled();
  });

  it('a memory already gone is a 404; a refusal by the database echoes no words', async () => {
    mocks.writes.forget.mockResolvedValue(false);
    expect((await post(M1, { action: 'forget' })).status).toBe(404);
    mocks.writes.edit.mockRejectedValue(new Error('editMemory refused: Hire secret engineers'));
    const res = await post(M1, { action: 'edit', body: 'Hire secret engineers' });
    expect(res.status).toBe(409);
    expect(JSON.stringify(await res.json())).not.toContain('secret');
  });
});

describe('POST /api/memory/pause', () => {
  const pausedNow = { paused: true, changedAt: '2026-12-04T09:30:00Z', changedBy: ME };

  it('pauses for the whole company, acting for the person, whatever the body claims', async () => {
    mocks.pause.set.mockResolvedValue(pausedNow);
    const res = await pausePost({ paused: true, companyId: OTHER, userId: 'someone-else' });
    expect(res.status).toBe(200);
    expect(mocks.createAdminClient).toHaveBeenCalledWith({ userId: ME, context: { ip: 'x' } });
    expect(mocks.pauseOn).toHaveBeenCalledWith('set', serverDb);
    expect(mocks.pause.set).toHaveBeenCalledExactlyOnceWith({ companyId: OWN, paused: true });
    expect(await res.json()).toEqual({
      ok: true,
      pause: { paused: true, by: 'you', on: '2026-12-04' },
    });
  });

  it('turns it back on', async () => {
    mocks.pause.set.mockResolvedValue({ ...pausedNow, paused: false });
    const res = await pausePost({ paused: false });
    expect(mocks.pause.set).toHaveBeenCalledWith({ companyId: OWN, paused: false });
    expect((await res.json()).pause.paused).toBe(false);
  });

  it('a viewer is refused before any client is made', async () => {
    asMember('viewer');
    const res = await pausePost({ paused: true });
    expect(res.status).toBe(403);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.pause.set).not.toHaveBeenCalled();
  });

  it('signed out, the practice company, another site, a form post or no yes/no change nothing', async () => {
    mocks.getSession.mockResolvedValue(null);
    expect((await pausePost({ paused: true })).status).toBe(401);
    asMember('owner', PRACTICE);
    expect((await pausePost({ paused: true })).status).toBe(403);
    asMember();
    expect((await pausePost({ paused: true }, { origin: 'https://evil.example' })).status).toBe(403);
    expect(
      (
        await PAUSE(
          new Request('http://localhost/api/memory/pause', {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: 'paused=true',
          }),
        )
      ).status,
    ).toBe(415);
    expect((await pausePost({ paused: 'yes' })).status).toBe(400);
    expect((await pausePost({})).status).toBe(400);
    expect(mocks.pause.set).not.toHaveBeenCalled();
  });

  it('a refusal by the database is a 409 that names nothing', async () => {
    mocks.pause.set.mockRejectedValue(new Error('refused for company c0000000 secret'));
    const res = await pausePost({ paused: true });
    expect(res.status).toBe(409);
    expect(JSON.stringify(await res.json())).not.toContain('secret');
  });
});
