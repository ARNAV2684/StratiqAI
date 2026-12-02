// S11.4.5, S11.3.4 · What gets saved for review, on a pretend client: what each call sends, that another
// company's or person's rows are never returned, and that the code and the migration agree. (The database's
// own rules, who writes and who reads, are proven by pgTAP 0021.)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';
import { DRAFT_MAX, REVIEW_LIST_MAX, reviewReads, reviewSummary, reviewWrites } from './index';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const GLOBEX = 'c0000000-0000-4000-8000-00000000000b';
const MEMBER = 'a0000000-0000-4000-8000-000000000003';
const ANSWER = 'e0000000-0000-4000-8000-000000000002';
const CHAT = 'd0000000-0000-4000-8000-000000000001';
const STAFF = '50000000-0000-4000-8000-000000000001';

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
const migrationFile = readdirSync(MIGRATIONS).find((f) => f.endsWith('_nova_review.sql'));
const migration = migrationFile ? readFileSync(join(MIGRATIONS, migrationFile), 'utf8') : '';
const serverOnlyFile = readdirSync(MIGRATIONS).find((f) => f.endsWith('_nova_review_server_only.sql'));
const serverOnly = serverOnlyFile ? readFileSync(join(MIGRATIONS, serverOnlyFile), 'utf8') : '';

describe('the review store and its migration agree', () => {
  it('has its migration, with the two tables and the two staff lists', () => {
    expect(migrationFile).toBeDefined();
    for (const t of ['nova_answer_feedback', 'nova_checker_failures'])
      expect(migration).toContain(`create table public.${t} (`);
    for (const f of ['nova_review_blocked', 'nova_review_feedback'])
      expect(migration).toContain(`create function public.${f}(`);
    expect(migration).toContain(`char_length(draft) between 1 and ${DRAFT_MAX}`);
    expect(migration).toContain(`limit least(greatest(coalesce(p_limit, 100), 1), ${REVIEW_LIST_MAX})`);
  });

  // The 20 Nov advisor rule (`advisor_fixes`): the staff lists are the server's key only, for a named staff member.
  it('the staff lists take the staff member and are the server’s key only', () => {
    expect(serverOnlyFile).toBeDefined();
    for (const f of ['nova_review_blocked', 'nova_review_feedback']) {
      expect(serverOnly).toContain(
        `create function public.${f}(p_staff_user_id uuid, p_limit integer default 100)`,
      );
      expect(serverOnly).toContain(
        `revoke all on function public.${f}(uuid, integer) from public, anon, authenticated;`,
      );
      expect(serverOnly).toContain(`grant execute on function public.${f}(uuid, integer) to service_role;`);
    }
    expect(serverOnly).toContain(`limit least(greatest(coalesce(p_limit, 100), 1), ${REVIEW_LIST_MAX})`);
  });
});

describe('feedback', () => {
  it('changes the person’s thumb when there is one', async () => {
    const { db, queries } = pretendDb({ data: [{ id: 'f1' }], error: null });
    await reviewWrites(db).saveFeedback({
      companyId: ACME,
      userId: MEMBER,
      messageId: ANSWER,
      rating: 'down',
      note: 'Off',
    });
    expect(queries).toHaveLength(1);
    expect(queries[0]).toEqual([
      ['from', 'nova_answer_feedback'],
      ['update', { rating: 'down', note: 'Off' }],
      ['eq', 'company_id', ACME],
      ['eq', 'message_id', ANSWER],
      ['eq', 'user_id', MEMBER],
      ['select', 'id'],
    ]);
  });

  it('adds it when there is none; two presses at once end as one change', async () => {
    const first = pretendDb({ data: [], error: null }, { data: null, error: null });
    await reviewWrites(first.db).saveFeedback({
      companyId: ACME,
      userId: MEMBER,
      messageId: ANSWER,
      rating: 'up',
      note: null,
    });
    expect(first.queries[1]![1]).toEqual([
      'insert',
      { company_id: ACME, message_id: ANSWER, user_id: MEMBER, rating: 'up', note: null },
    ]);

    const race = pretendDb(
      { data: [], error: null },
      { data: null, error: { code: '23505' } },
      { data: [{ id: 'f1' }], error: null },
    );
    await reviewWrites(race.db).saveFeedback({
      companyId: ACME,
      userId: MEMBER,
      messageId: ANSWER,
      rating: 'up',
      note: null,
    });
    expect(race.queries).toHaveLength(3);
  });

  it('a refusal names the operation and the code, never a value', async () => {
    const { db } = pretendDb({ data: [], error: null }, { data: null, error: { code: '42501' } });
    const err = await reviewWrites(db)
      .saveFeedback({ companyId: ACME, userId: MEMBER, messageId: ANSWER, rating: 'up', note: 'secret note' })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DbError);
    expect(String((err as Error).message)).not.toContain('secret note');
  });

  it('reads back only the person’s own thumbs in the company', async () => {
    const { db } = pretendDb({
      data: [
        { message_id: ANSWER, company_id: ACME, user_id: MEMBER, rating: 'down' },
        { message_id: 'other', company_id: GLOBEX, user_id: MEMBER, rating: 'up' },
        { message_id: 'theirs', company_id: ACME, user_id: 'someone-else', rating: 'up' },
      ],
      error: null,
    });
    const got = await reviewReads(db).ratings(ACME, MEMBER, [ANSWER, 'other', 'theirs']);
    expect([...got]).toEqual([[ANSWER, 'down']]);
    expect([...(await reviewReads(pretendDb().db).ratings(ACME, MEMBER, []))]).toEqual([]);
  });
});

describe('blocked drafts', () => {
  it('logs the checker’s record, a too-long draft cut to what the table keeps', async () => {
    const { db, queries } = pretendDb();
    await reviewWrites(db).logBlockedDraft({
      companyId: ACME,
      conversationId: CHAT,
      question: 'How long is my runway?',
      draft: 'x'.repeat(DRAFT_MAX + 10),
      failures: [{ text: 'March 2031' }],
      attempt: 2,
      model: 'claude-sonnet-5-5',
      promptVersion: 'nova.v3',
    });
    const sent = queries[0]![1]![1] as Record<string, unknown>;
    expect(queries[0]![0]).toEqual(['from', 'nova_checker_failures']);
    expect(sent).toMatchObject({
      company_id: ACME,
      conversation_id: CHAT,
      attempt: 2,
      prompt_version: 'nova.v3',
    });
    expect((sent.draft as string).length).toBe(DRAFT_MAX);
  });

  it('the staff lists come from the summary functions, for the staff member named, capped', async () => {
    const { db, queries } = pretendDb(
      {
        data: [
          {
            id: 'f2',
            company_id: ACME,
            company_name: 'Acme',
            created_at: '2026-12-02T10:00:00Z',
            attempt: 1,
            failed_count: 2,
            model: 'm',
            prompt_version: 'p',
            words_open: false,
          },
        ],
        error: null,
      },
      { data: [], error: null },
    );
    const r = reviewSummary(db);
    expect(await r.blocked(STAFF, 9999)).toEqual([
      {
        id: 'f2',
        companyId: ACME,
        companyName: 'Acme',
        at: '2026-12-02T10:00:00Z',
        attempt: 1,
        failedCount: 2,
        model: 'm',
        promptVersion: 'p',
        wordsOpen: false,
      },
    ]);
    await r.feedback(STAFF, 0);
    expect(queries.map((q) => q[0])).toEqual([
      ['rpc', 'nova_review_blocked', { p_staff_user_id: STAFF, p_limit: REVIEW_LIST_MAX }],
      ['rpc', 'nova_review_feedback', { p_staff_user_id: STAFF, p_limit: 1 }],
    ]);
    expect(reviewReads(db)).not.toHaveProperty('blockedSummary');
  });
});
