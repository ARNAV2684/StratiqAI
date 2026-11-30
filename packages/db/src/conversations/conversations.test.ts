// S11.5.1–S11.5.3 · Nova's chats on a pretend client: what each call sends, that another company's rows
// are never returned, and that the code and the migration agree. (The database's own rules, who reads
// and who writes, are proven by pgTAP 0020.)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';
import { HIDDEN_KEEP_DAYS, TITLE_MAX, conversationReads, conversationWrites, titleFrom } from './index';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const GLOBEX = 'c0000000-0000-4000-8000-00000000000b';
const MEMBER = 'a0000000-0000-4000-8000-000000000003';
const OTHER = 'a0000000-0000-4000-8000-000000000004';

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

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const MIGRATIONS = join(ROOT, 'supabase', 'migrations');
const migrationFile = readdirSync(MIGRATIONS).find((f) => f.endsWith('_nova_conversations.sql'));
const migration = migrationFile ? readFileSync(join(MIGRATIONS, migrationFile), 'utf8') : '';

describe('the chats store and its migration agree', () => {
  it('has its migration, with the three tables', () => {
    expect(migrationFile).toBeDefined();
    for (const table of ['conversations', 'conversation_messages', 'nova_usage'])
      expect(migration).toContain(`create table public.${table} (`);
  });

  it(`keeps a deleted chat ${HIDDEN_KEEP_DAYS} days, as the database does (Arnav: "Hidden, kept 30 days")`, () => {
    expect(HIDDEN_KEEP_DAYS).toBe(30);
    expect(migration).toContain(`interval '${HIDDEN_KEEP_DAYS} days'`);
    expect(migration).toContain("interval '12 months'");
  });

  it('keeps a title inside what the database allows', () => {
    expect(migration).toContain('char_length(btrim(title)) between 1 and 200');
    expect(TITLE_MAX).toBeLessThanOrEqual(200);
  });
});

describe('titleFrom: a chat is named by its first question', () => {
  it('keeps a short question as it is, on one line', () => {
    expect(titleFrom('  How long is\nmy runway?  ')).toBe('How long is my runway?');
  });

  it('shortens a long one at a word, with an ellipsis, within 80 characters', () => {
    const long =
      'Why did our gross burn go up so much between September and October when nothing changed in payroll or rent at all';
    const title = titleFrom(long);
    expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(title).toBe('Why did our gross burn go up so much between September and October when…');
  });

  it('names an empty question "New chat"', () => {
    expect(titleFrom('   ')).toBe('New chat');
  });
});

describe('conversationWrites', () => {
  it('starts a chat for the person, in the company, titled by the question', async () => {
    const { db, queries } = pretendDb({ data: { id: 'conv-1' }, error: null });
    const id = await conversationWrites(db).startConversation({
      companyId: ACME,
      userId: MEMBER,
      firstQuestion: 'How long is my runway?',
    });
    expect(id).toBe('conv-1');
    expect(queries[0]).toEqual([
      ['from', 'conversations'],
      ['insert', { company_id: ACME, user_id: MEMBER, title: 'How long is my runway?' }],
      ['select', 'id'],
      ['single'],
    ]);
  });

  it('saves an answer with its shape, fact packs and runs; a question carries none', async () => {
    const { db, queries } = pretendDb(
      { data: { id: 'm1' }, error: null },
      { data: { id: 'm2' }, error: null },
    );
    const w = conversationWrites(db);
    await w.addQuestion({ companyId: ACME, conversationId: 'conv-1', question: 'Runway?' });
    await w.addAnswer({
      companyId: ACME,
      conversationId: 'conv-1',
      text: 'Cash runs out in November 2027.',
      answer: { kind: 'answer' },
      factPacks: [{ id: 'pack-1' }],
      runIds: ['run-1'],
    });
    expect(queries[0]![1]).toEqual([
      'insert',
      { company_id: ACME, conversation_id: 'conv-1', role: 'user', content: 'Runway?' },
    ]);
    expect(queries[1]![1]).toEqual([
      'insert',
      {
        company_id: ACME,
        conversation_id: 'conv-1',
        role: 'assistant',
        content: 'Cash runs out in November 2027.',
        answer: { kind: 'answer' },
        fact_packs: [{ id: 'pack-1' }],
        run_ids: ['run-1'],
      },
    ]);
  });

  it("fills in a question's cost in whole micro-dollars, never below zero", async () => {
    const { db, queries } = pretendDb(
      { data: [{ id: 'u1' }], error: null },
      { data: [{ id: 'u2' }], error: null },
    );
    const w = conversationWrites(db);
    await w.finishAsk({ companyId: ACME, usageId: 'u1', costMicroUsd: 41_000.2, messageId: 'm2' });
    await w.finishAsk({ companyId: ACME, usageId: 'u2', costMicroUsd: -5, messageId: null });
    expect(queries[0]).toContainEqual(['update', { cost_micro_usd: 41_001, message_id: 'm2' }]);
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
    expect(queries[1]).toContainEqual(['update', { cost_micro_usd: 0, message_id: null }]);
  });

  it('hides a chat and brings it back, always naming the company', async () => {
    const { db, queries } = pretendDb(
      { data: [{ id: 'conv-1' }], error: null },
      { data: [{ id: 'conv-1' }], error: null },
    );
    const w = conversationWrites(db);
    expect(await w.hideConversation({ companyId: ACME, conversationId: 'conv-1' })).toBe(true);
    expect(await w.restoreConversation({ companyId: ACME, conversationId: 'conv-1' })).toBe(true);
    expect(queries[0]![1]![0]).toBe('update');
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
    expect(queries[0]).toContainEqual(['is', 'hidden_at', null]);
    expect(queries[1]).toContainEqual(['update', { hidden_at: null }]);
    expect(queries[1]).toContainEqual(['not', 'hidden_at', 'is', null]);
  });

  it('does nothing on a second click: an already hidden chat is not hidden again', async () => {
    const { db } = pretendDb({ data: [], error: null });
    expect(await conversationWrites(db).hideConversation({ companyId: ACME, conversationId: 'conv-1' })).toBe(
      false,
    );
  });

  it("refuses to fill in a cost for a question that isn't there, or a cost that isn't a number", async () => {
    const { db } = pretendDb({ data: [], error: null });
    const w = conversationWrites(db);
    await expect(
      w.finishAsk({ companyId: ACME, usageId: 'nope', costMicroUsd: 10, messageId: null }),
    ).rejects.toMatchObject({
      code: 'not_found',
    });
    await expect(
      w.finishAsk({ companyId: ACME, usageId: 'u1', costMicroUsd: Number.NaN, messageId: null }),
    ).rejects.toMatchObject({
      code: 'invalid_cost',
    });
  });

  it("reads what the limits need: the person's last day of questions and the month's spend, summed by the database", async () => {
    const now = new Date('2026-11-30T15:00:00Z');
    const { db, queries } = pretendDb(
      {
        data: [
          { company_id: ACME, user_id: MEMBER, asked_at: '2026-11-30T14:59:00Z' },
          { company_id: GLOBEX, user_id: MEMBER, asked_at: '2026-11-30T14:58:00Z' },
          { company_id: ACME, user_id: OTHER, asked_at: '2026-11-30T14:57:00Z' },
        ],
        error: null,
      },
      { data: 4_100_000, error: null },
    );
    const inputs = await conversationWrites(db).limitInputs({
      companyId: ACME,
      userId: MEMBER,
      now,
      monthFrom: '2026-11-01T00:00:00.000Z',
    });
    expect(inputs).toEqual({
      previousAsksMs: [Date.parse('2026-11-30T14:59:00Z')],
      spentThisMonthMicroUsd: 4_100_000,
    });
    expect(queries[0]).toContainEqual(['gte', 'asked_at', '2026-11-29T15:00:00.000Z']);
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
    expect(queries[0]).toContainEqual(['eq', 'user_id', MEMBER]);
    expect(queries[1]).toEqual([
      ['rpc', 'nova_spend_since', { p_company_id: ACME, p_from: '2026-11-01T00:00:00.000Z' }],
    ]);
  });

  it('runs the clean-up on demand and says what it removed', async () => {
    const { db } = pretendDb({
      data: [{ hidden_removed: 2, expired_removed: 1, usage_removed: 7 }],
      error: null,
    });
    expect(await conversationWrites(db).purge()).toEqual({
      hiddenRemoved: 2,
      expiredRemoved: 1,
      usageRemoved: 7,
    });
  });

  it("names the operation and the database's code on a failure, never a value", async () => {
    const { db } = pretendDb({ data: null, error: { code: '42501', message: 'Runway? leaked' } });
    const error = await conversationWrites(db)
      .addQuestion({ companyId: ACME, conversationId: 'conv-1', question: 'Runway?' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DbError);
    expect((error as DbError).code).toBe('42501');
    expect((error as DbError).message).toBe('addQuestion: the database refused it');
  });
});

describe('conversationReads', () => {
  const row = (id: string, company: string, hidden: string | null = null) => ({
    id,
    company_id: company,
    user_id: MEMBER,
    title: 'Runway?',
    created_at: '2026-11-30T10:00:00Z',
    last_message_at: '2026-11-30T10:05:00Z',
    hidden_at: hidden,
  });

  it("lists shown chats newest first and drops another company's rows", async () => {
    const { db, queries } = pretendDb({ data: [row('a', ACME), row('g', GLOBEX)], error: null });
    const list = await conversationReads(db).conversations(ACME);
    expect(list.map((c) => c.id)).toEqual(['a']);
    expect(queries[0]).toContainEqual(['is', 'hidden_at', null]);
    expect(queries[0]).toContainEqual(['order', 'last_message_at', { ascending: false }]);
    expect(queries[0]).toContainEqual(['limit', 20]);
  });

  it("lists one person's chats when asked: an admin's own list leaves out the others' chats", async () => {
    const other = { ...row('o', ACME), user_id: OTHER };
    const { db, queries } = pretendDb({ data: [row('a', ACME), other], error: null });
    const list = await conversationReads(db).conversations(ACME, { userId: MEMBER });
    expect(list.map((c) => c.id)).toEqual(['a']);
    expect(queries[0]).toContainEqual(['eq', 'user_id', MEMBER]);
  });

  it('lists the deleted ones, still able to come back, when asked', async () => {
    const { db, queries } = pretendDb({ data: [row('h', ACME, '2026-11-29T10:00:00Z')], error: null });
    const list = await conversationReads(db).conversations(ACME, { hidden: true });
    expect(list).toEqual([
      {
        id: 'h',
        title: 'Runway?',
        userId: MEMBER,
        createdAt: '2026-11-30T10:00:00Z',
        lastMessageAt: '2026-11-30T10:05:00Z',
        hiddenAt: '2026-11-29T10:00:00Z',
      },
    ]);
    expect(queries[0]).toContainEqual(['not', 'hidden_at', 'is', null]);
  });

  it("reads one chat's messages oldest first, with an answer's fact packs, and only that chat's", async () => {
    const { db, queries } = pretendDb({
      data: [
        {
          id: 'm1',
          conversation_id: 'conv-1',
          company_id: ACME,
          role: 'user',
          content: 'Runway?',
          answer: null,
          fact_packs: null,
          run_ids: null,
          created_at: '2026-11-30T10:00:00Z',
        },
        {
          id: 'm2',
          conversation_id: 'conv-1',
          company_id: ACME,
          role: 'assistant',
          content: 'November 2027.',
          answer: { kind: 'answer' },
          fact_packs: [{ id: 'p' }],
          run_ids: ['run-1'],
          created_at: '2026-11-30T10:00:05Z',
        },
        {
          id: 'x',
          conversation_id: 'conv-2',
          company_id: ACME,
          role: 'user',
          content: 'Other',
          answer: null,
          fact_packs: null,
          run_ids: null,
          created_at: '2026-11-30T10:00:06Z',
        },
      ],
      error: null,
    });
    const messages = await conversationReads(db).messages(ACME, 'conv-1');
    expect(messages.map((m) => [m.id, m.role, m.factPacks])).toEqual([
      ['m1', 'user', null],
      ['m2', 'assistant', [{ id: 'p' }]],
    ]);
    expect(queries[0]).toContainEqual(['order', 'created_at', { ascending: true }]);
  });
});
