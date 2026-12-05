// S12.1.2, S12.3.2 · What Nova remembers, on a pretend client: what each call sends, that another
// company's rows are never returned, that a stated figure or a fingerprint that isn't clean is refused, and
// that the code and the migration agree. (The database's own rules, who reads and who writes, are proven by
// pgTAP 0022.)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';
import {
  BODY_MAX,
  FINGERPRINT_LENGTH,
  MATCH_LIMIT_MAX,
  MEMORY_COLUMNS,
  MEMORY_KINDS,
  MEMORY_SOURCES,
  MEMORY_STATUSES,
  QUOTE_MAX,
  TOPIC_MAX,
  memoryReads,
  memoryWrites,
  parseStated,
  toVectorLiteral,
} from './index';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const GLOBEX = 'c0000000-0000-4000-8000-00000000000b';
const MEMBER = 'a0000000-0000-4000-8000-000000000003';
const CHAT = 'd0000000-0000-4000-8000-000000000001';
const MEMORY = '10000000-0000-4000-8000-000000000001';

type Call = [string, ...unknown[]];
type Reply = { data: unknown; error: unknown };

/** A pretend Supabase client: it records each query's calls and answers the n-th query with `replies[n]`. */
function pretendDb(...replies: Reply[]) {
  const queries: Call[][] = [];
  const builder = (calls: Call[], reply: Reply): unknown =>
    new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === 'then') return (resolve: (v: unknown) => void) => resolve(reply);
          return (...args: unknown[]) => {
            calls.push([prop, ...args]);
            return builder(calls, reply);
          };
        },
      },
    );
  const start = (first: Call) => {
    const calls: Call[] = [first];
    const reply = replies[queries.length] ?? { data: [], error: null };
    queries.push(calls);
    return builder(calls, reply);
  };
  const db = {
    from: (table: string) => start(['from', table]),
    rpc: (name: string, args?: unknown) => start(['rpc', name, args]),
  } as unknown as Db;
  return { db, queries };
}

const call = (q: Call[], name: string) => q.find((c) => c[0] === name);

const row = (over: Record<string, unknown> = {}) => ({
  id: MEMORY,
  company_id: ACME,
  kind: 'plan',
  status: 'confirmed',
  body: 'Hire two engineers in Q1',
  topic: 'hiring',
  stated: { dates: [{ label: 'hire by', on: '2027-03-31' }] },
  source_kind: 'memory_page',
  source_conversation_id: null,
  source_message_id: null,
  source_quote: null,
  source_event_id: null,
  author_kind: 'member',
  author_user_id: MEMBER,
  chat_user_id: null,
  confidence: null,
  valid_from: null,
  valid_to: null,
  replaced_by_id: null,
  fingerprint: null,
  created_at: '2026-12-03T10:00:00Z',
  confirmed_at: '2026-12-03T10:00:00Z',
  confirmed_by: MEMBER,
  edited_at: null,
  edited_by: null,
  forgotten_at: null,
  forgotten_by: null,
  ...over,
});

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const MIGRATIONS = join(ROOT, 'supabase', 'migrations');
const migrationFile = readdirSync(MIGRATIONS).find((f) => f.endsWith('_memories.sql'));
const migration = migrationFile ? readFileSync(join(MIGRATIONS, migrationFile), 'utf8') : '';

describe('the memories store and its migration agree', () => {
  it('has its migration, with the table and recall search', () => {
    expect(migrationFile).toBeDefined();
    expect(migration).toContain('create table public.memories (');
    expect(migration).toContain('create function public.match_memories(');
  });

  it('knows exactly the six kinds of ADR-0095, the four statuses and the four sources', () => {
    const quoted = (xs: readonly string[]) => xs.map((x) => `'${x}'`).join(', ');
    expect(MEMORY_KINDS).toHaveLength(6);
    expect(migration).toContain(`check (kind in (${quoted(MEMORY_KINDS)}))`);
    expect(migration).toContain(`check (status in (${quoted(MEMORY_STATUSES)}))`);
    expect(migration).toContain(`check (source_kind in (${quoted(MEMORY_SOURCES)}))`);
  });

  it('keeps fingerprints of gte-small length (ADR-0025) and words inside what the database allows', () => {
    expect(FINGERPRINT_LENGTH).toBe(384);
    expect(migration).toContain('fingerprint extensions.vector(384)');
    expect(migration).toContain(`char_length(btrim(body)) between 1 and ${BODY_MAX}`);
    expect(migration).toContain(`char_length(btrim(topic)) between 1 and ${TOPIC_MAX}`);
    expect(migration).toContain(`char_length(btrim(source_quote)) between 1 and ${QUOTE_MAX}`);
    expect(migration).toContain(`least(greatest(coalesce(p_limit, 8), 1), ${MATCH_LIMIT_MAX})`);
  });
});

describe('stated dates and amounts', () => {
  it('keeps clean dates and dollar amounts', () => {
    expect(
      parseStated({
        dates: [{ label: 'raise by', on: '2027-03-31' }],
        amounts: [{ label: 'engineer a month', cents: 1_200_000, currency: 'USD' }],
      }),
    ).toEqual({
      dates: [{ label: 'raise by', on: '2027-03-31' }],
      amounts: [{ label: 'engineer a month', cents: 1_200_000, currency: 'USD' }],
    });
  });

  it('drops the whole thing when any figure is not clean (a wrong "you told me" is worse than none)', () => {
    expect(parseStated({ dates: [{ label: 'raise by', on: '2027-02-30' }] })).toBeNull();
    expect(parseStated({ amounts: [{ label: 'x', cents: 1.5, currency: 'USD' }] })).toBeNull();
    expect(parseStated({ amounts: [{ label: 'x', cents: 100, currency: 'INR' }] })).toBeNull();
    expect(parseStated({ amounts: [{ label: '', cents: 100, currency: 'USD' }] })).toBeNull();
    expect(parseStated({ runway: 7 })).toBeNull();
    expect(parseStated({})).toBeNull();
    expect(parseStated([])).toBeNull();
  });
});

describe('fingerprints as the database takes them', () => {
  it('writes 384 numbers as a vector', () => {
    const v = new Array(384).fill(0).map((_, i) => (i === 0 ? 1 : 0));
    expect(toVectorLiteral(v)).toMatch(/^\[1,0,0,.*,0\]$/);
  });

  it('refuses the wrong length or a value that is not a number', () => {
    expect(() => toVectorLiteral([1, 0])).toThrow(DbError);
    const bad = new Array(384).fill(0);
    bad[5] = Number.NaN;
    expect(() => toVectorLiteral(bad)).toThrow(DbError);
  });
});

describe('writes', () => {
  it("keeps a member's memory from a chat, with the sentence it came from", async () => {
    const { db, queries } = pretendDb({ data: { id: MEMORY }, error: null });
    const id = await memoryWrites(db).remember({
      companyId: ACME,
      userId: MEMBER,
      memory: { kind: 'plan', body: '  Raise a seed round in March ', topic: 'seed round' },
      from: { kind: 'chat', conversationId: CHAT, quote: 'Remember that we raise in March.' },
    });
    expect(id).toBe(MEMORY);
    expect(call(queries[0]!, 'from')).toEqual(['from', 'memories']);
    expect(call(queries[0]!, 'insert')![1]).toEqual({
      company_id: ACME,
      status: 'confirmed',
      author_kind: 'member',
      author_user_id: MEMBER,
      kind: 'plan',
      body: 'Raise a seed round in March',
      topic: 'seed round',
      stated: null,
      valid_from: null,
      valid_to: null,
      source_kind: 'chat',
      source_conversation_id: CHAT,
      source_message_id: null,
      source_quote: 'Remember that we raise in March.',
    });
  });

  it("proposes Nova's suggestion for the person who chatted, saying how sure it is", async () => {
    const { db, queries } = pretendDb({ data: { id: MEMORY }, error: null });
    await memoryWrites(db).propose({
      companyId: ACME,
      chatUserId: MEMBER,
      conversationId: CHAT,
      quote: 'An engineer costs us about $12k a month.',
      confidence: 0.834,
      memory: {
        kind: 'assumption',
        body: 'A senior engineer costs about $12k a month',
        stated: { amounts: [{ label: 'engineer a month', cents: 1_200_000, currency: 'USD' }] },
      },
    });
    const sent = call(queries[0]!, 'insert')![1] as Record<string, unknown>;
    expect(sent).toMatchObject({
      status: 'proposed',
      author_kind: 'nova',
      chat_user_id: MEMBER,
      confidence: 0.83,
    });
    expect(sent.author_user_id).toBeUndefined();
  });

  it('refuses a figure, a date or how-sure that is not clean before the database sees it', async () => {
    const { db, queries } = pretendDb();
    const w = memoryWrites(db);
    await expect(
      w.remember({
        companyId: ACME,
        userId: MEMBER,
        memory: {
          kind: 'plan',
          body: 'x',
          stated: { amounts: [{ label: 'x', cents: 1, currency: 'EUR' as 'USD' }] },
        },
        from: { kind: 'memory_page' },
      }),
    ).rejects.toThrow(DbError);
    await expect(
      w.propose({
        companyId: ACME,
        chatUserId: MEMBER,
        conversationId: CHAT,
        quote: 'q',
        confidence: 2,
        memory: { kind: 'plan', body: 'x' },
      }),
    ).rejects.toThrow(DbError);
    await expect(
      w.remember({
        companyId: ACME,
        userId: MEMBER,
        memory: { kind: 'plan', body: '   ' },
        from: { kind: 'memory_page' },
      }),
    ).rejects.toThrow(DbError);
    expect(queries).toHaveLength(0);
  });

  it('never gives a chat summary amounts', async () => {
    const { db, queries } = pretendDb();
    await expect(
      memoryWrites(db).summarise({
        companyId: ACME,
        conversationId: CHAT,
        body: 'Talked about hiring',
        stated: { amounts: [{ label: 'x', cents: 1, currency: 'USD' }] },
      }),
    ).rejects.toThrow(DbError);
    expect(queries).toHaveLength(0);
  });

  it('forgets only within the company, and says when nothing matched', async () => {
    const { db, queries } = pretendDb({ data: [], error: null });
    const done = await memoryWrites(db).forget({ companyId: ACME, memoryId: MEMORY });
    expect(done).toBe(false);
    expect(call(queries[0]!, 'update')![1]).toEqual({ status: 'forgotten' });
    expect(queries[0]!.filter((c) => c[0] === 'eq')).toEqual([
      ['eq', 'company_id', ACME],
      ['eq', 'id', MEMORY],
    ]);
  });

  it('S12.2.3 · ends a kept memory only within the company: another company’s id matches nothing', async () => {
    const { db, queries } = pretendDb({ data: [], error: null });
    const done = await memoryWrites(db).end({ companyId: ACME, memoryId: MEMORY, validTo: '2026-12-03' });
    expect(done).toBe(false);
    expect(call(queries[0]!, 'update')![1]).toEqual({ valid_to: '2026-12-03' });
    expect(queries[0]!.filter((c) => c[0] === 'eq')).toEqual([
      ['eq', 'company_id', ACME],
      ['eq', 'id', MEMORY],
    ]);
    expect(queries[0]).toContainEqual(['in', 'status', ['confirmed', 'edited']]);
    await expect(
      memoryWrites(db).end({ companyId: GLOBEX, memoryId: MEMORY, validTo: '3 Dec' }),
    ).rejects.toThrow(DbError);
  });

  it('turns down only a suggestion', async () => {
    const { db, queries } = pretendDb({ data: [{ id: MEMORY }], error: null });
    expect(await memoryWrites(db).turnDown({ companyId: ACME, memoryId: MEMORY })).toBe(true);
    expect(call(queries[0]!, 'delete')).toBeDefined();
    expect(queries[0]).toContainEqual(['eq', 'status', 'proposed']);
  });

  it('names the operation and the code when the database refuses, never the words', async () => {
    const { db } = pretendDb({ data: null, error: { code: '42501', message: 'Hire two engineers' } });
    const err = await memoryWrites(db)
      .remember({
        companyId: ACME,
        userId: MEMBER,
        memory: { kind: 'plan', body: 'Hire two engineers' },
        from: { kind: 'memory_page' },
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DbError);
    expect((err as DbError).code).toBe('42501');
    expect((err as DbError).message).not.toContain('engineers');
  });
});

describe('reads', () => {
  it('lists kept memories of the company only, dropping any other company row', async () => {
    const { db, queries } = pretendDb({
      data: [row(), row({ id: 'x', company_id: GLOBEX }), row({ id: 'y', kind: 'not-a-kind' })],
      error: null,
    });
    const list = await memoryReads(db).list({ companyId: ACME });
    expect(list.map((m) => m.id)).toEqual([MEMORY]);
    expect(list[0]!.stated).toEqual({ dates: [{ label: 'hire by', on: '2027-03-31' }] });
    expect(queries[0]).toContainEqual(['in', 'status', ['confirmed', 'edited']]);
    expect(String(call(queries[0]!, 'select')![1])).not.toContain('fingerprint');
  });

  it('reads only the columns it asked for: a row as the database sends it never claims a fingerprint', async () => {
    // The gte-small step's bug (5 Dec 2026): the list leaves the fingerprint out, but a memory said
    // "has one" from that missing column, so recall never made one. A row here holds only the selected
    // columns, and reading any other throws.
    const selected = MEMORY_COLUMNS.split(',').map((c) => c.trim());
    const full = row();
    const asSent = new Proxy(Object.fromEntries(selected.map((c) => [c, full[c as keyof typeof full]])), {
      get(target, prop) {
        if (typeof prop === 'string' && !selected.includes(prop) && prop !== 'then' && prop !== 'toJSON')
          throw new Error(`read the column "${prop}", which was not selected`);
        return Reflect.get(target, prop);
      },
    });
    const { db, queries } = pretendDb({ data: [asSent], error: null });
    const [memory] = await memoryReads(db).list({ companyId: ACME });
    expect(call(queries[0]!, 'select')![1]).toBe(MEMORY_COLUMNS);
    expect(memory?.id).toBe(MEMORY);
    expect(memory).not.toHaveProperty('hasFingerprint');
  });

  it('asks the database for the closest kept memories, within the limit', async () => {
    const { db, queries } = pretendDb({
      data: [
        { id: MEMORY, similarity: 0.9 },
        { id: 'z', similarity: Number.NaN },
      ],
      error: null,
    });
    const v = new Array(384).fill(0).map((_, i) => (i === 0 ? 1 : 0));
    const found = await memoryReads(db).closest({ companyId: ACME, fingerprint: v, limit: 500 });
    expect(found).toEqual([{ id: MEMORY, similarity: 0.9 }]);
    const [, name, args] = queries[0]![0]!;
    expect(name).toBe('match_memories');
    expect(args).toMatchObject({ p_company_id: ACME, p_limit: MATCH_LIMIT_MAX });
  });
});
