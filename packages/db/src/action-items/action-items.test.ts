// S13.2.1 · The Action required list's store, on a pretend client: what each call sends, that every query
// names the company, that a resolved item is never touched, and that the code and the migration agree.
// (The database's own rules, who reads and who writes, one live item per problem, are proven by pgTAP 0023.)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';
import { ITEM_STATUSES, readItems, readOpenItems, supabaseActionItems, type ItemContent } from './index';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const RUN = 'e1000000-0000-4000-8000-00000000000a';
const NOW = '2026-11-20T06:00:00.000Z';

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
  const db = {
    from: (table: string) => {
      const calls: Call[] = [['from', table]];
      const reply = replies[queries.length] ?? { data: [], error: null };
      queries.push(calls);
      return builder(calls, reply);
    },
  } as unknown as Db;
  return { db, queries };
}

const content = (key: string, over: Partial<ItemContent> = {}): ItemContent => ({
  rule: key.slice(0, key.indexOf(':')),
  ruleVersion: 1,
  checksVersion: 'checks 2026.12.03-1',
  priority: 'medium',
  key,
  title: 'A title',
  message: 'A message.',
  fix: 'A fix.',
  viewTarget: { kind: 'page', page: 'cash' },
  inEmail: true,
  ...over,
});

describe('readItems (Nova’s action items)', () => {
  const row = {
    id: 'a',
    company_id: ACME,
    rule: 'setup_entry',
    priority: 'low',
    title: 'A title',
    message: 'A message.',
    fix: 'A fix.',
    view_target: null,
    first_seen_at: '2026-12-05T06:00:00.000Z',
  };

  it('gives when each was first found, for the status asked and this company only', async () => {
    const { db, queries } = pretendDb({ data: [row], error: null });
    const items = await readItems(db, ACME, 'dismissed');
    expect(items).toEqual([expect.objectContaining({ id: 'a', firstSeenAt: '2026-12-05T06:00:00.000Z' })]);
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
    expect(queries[0]).toContainEqual(['eq', 'status', 'dismissed']);
  });

  it('stops when an item of another company comes back (SEC5.B)', async () => {
    const { db } = pretendDb({ data: [row, { ...row, company_id: 'another-company' }], error: null });
    await expect(readItems(db, ACME, 'open')).rejects.toThrow('a row of another company came back');
  });
});

describe('readOpenItems (the redesign, step 7)', () => {
  const row = (id: string, priority: string) => ({
    id,
    company_id: ACME,
    rule: 'setup_entry',
    priority,
    title: 'A title',
    message: 'A message.',
    fix: 'A fix.',
    view_target: { kind: 'page', page: 'cash' },
  });

  it('reads one company’s open items only, most urgent first', async () => {
    const { db, queries } = pretendDb({
      data: [row('a', 'good_news'), row('b', 'low'), row('c', 'high'), row('d', 'medium'), row('e', 'high')],
      error: null,
    });
    const items = await readOpenItems(db, ACME);
    expect(items.map((i) => i.id)).toEqual(['c', 'e', 'd', 'b', 'a']);
    expect(items[0]).toEqual({
      id: 'c',
      rule: 'setup_entry',
      priority: 'high',
      title: 'A title',
      message: 'A message.',
      fix: 'A fix.',
      viewTarget: { kind: 'page', page: 'cash' },
    });
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
    expect(queries[0]).toContainEqual(['eq', 'status', 'open']);
  });

  it('fails rather than showing part of a list', async () => {
    await expect(
      readOpenItems(pretendDb({ data: null, error: { code: '42501' } }).db, ACME),
    ).rejects.toBeInstanceOf(DbError);
    await expect(
      readOpenItems(pretendDb({ data: [row('a', 'urgent')], error: null }).db, ACME),
    ).rejects.toBeInstanceOf(DbError);
  });
});

describe('supabaseActionItems (S13.2.1)', () => {
  it('reads the live items of one company only, open and dismissed', async () => {
    const { db, queries } = pretendDb({
      data: [{ id: 'i1', rule: 'setup_entry', problem_key: 'setup_entry:company', status: 'dismissed' }],
      error: null,
    });
    expect(await supabaseActionItems(db).live(ACME)).toEqual([
      { id: 'i1', rule: 'setup_entry', key: 'setup_entry:company', status: 'dismissed' },
    ]);
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
    expect(queries[0]).toContainEqual(['in', 'status', ['open', 'dismissed']]);
  });

  it('refuses a status it does not know', async () => {
    const { db } = pretendDb({
      data: [{ id: 'i1', rule: 'r', problem_key: 'r:k', status: 'snoozed' }],
      error: null,
    });
    await expect(supabaseActionItems(db).live(ACME)).rejects.toBeInstanceOf(DbError);
  });

  it('raises items in one insert, every row naming the same columns (lesson E84)', async () => {
    const { db, queries } = pretendDb();
    await supabaseActionItems(db).open(
      ACME,
      [
        content('setup_entry:company', { priority: 'low', inEmail: false }),
        content('possible_duplicate:1304|1310'),
      ],
      { runId: null, now: NOW },
    );
    expect(queries).toHaveLength(1);
    const [, rows] = queries[0]!.find((c) => c[0] === 'insert')! as [string, Record<string, unknown>[]];
    expect(rows).toHaveLength(2);
    expect(Object.keys(rows[0]!).sort()).toEqual(Object.keys(rows[1]!).sort());
    expect(rows[1]).toEqual({
      company_id: ACME,
      rule: 'possible_duplicate',
      rule_version: 1,
      checks_version: 'checks 2026.12.03-1',
      priority: 'medium',
      problem_key: 'possible_duplicate:1304|1310',
      title: 'A title',
      message: 'A message.',
      fix: 'A fix.',
      view_target: { kind: 'page', page: 'cash' },
      in_email: true,
      status: 'open',
      first_seen_at: NOW,
      first_seen_run_id: null,
      last_seen_at: NOW,
      last_seen_run_id: null,
    });
  });

  it('refreshes a live item’s words and last sighting, never its status', async () => {
    const { db, queries } = pretendDb();
    await supabaseActionItems(db).refresh(ACME, [{ id: 'i1', content: content('setup_entry:company') }], {
      runId: RUN,
      now: NOW,
    });
    const update = queries[0]!.find((c) => c[0] === 'update')![1] as Record<string, unknown>;
    expect(update).not.toHaveProperty('status');
    expect(update).toMatchObject({ last_seen_at: NOW, last_seen_run_id: RUN, message: 'A message.' });
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
    expect(queries[0]).toContainEqual(['in', 'status', ['open', 'dismissed']]);
  });

  it('resolves live items of the company in one update, and touches no resolved one', async () => {
    const { db, queries } = pretendDb();
    await supabaseActionItems(db).resolve(ACME, ['i1', 'i2'], { runId: RUN, now: NOW });
    expect(queries[0]).toContainEqual(['update', { status: 'resolved', resolved_at: NOW }]);
    expect(queries[0]).toContainEqual(['in', 'id', ['i1', 'i2']]);
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
    expect(queries[0]).toContainEqual(['in', 'status', ['open', 'dismissed']]);
  });

  it('sends nothing for nothing to change', async () => {
    const { db, queries } = pretendDb();
    const store = supabaseActionItems(db);
    await store.open(ACME, [], { runId: null, now: NOW });
    await store.refresh(ACME, [], { runId: null, now: NOW });
    await store.resolve(ACME, [], { runId: null, now: NOW });
    expect(queries).toEqual([]);
  });

  it('reports a database error by its code only', async () => {
    const { db } = pretendDb({
      data: null,
      error: { code: '23505', message: 'duplicate key ... Brightline' },
    });
    const err = await supabaseActionItems(db)
      .open(ACME, [content('setup_entry:company')], { runId: null, now: NOW })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DbError);
    expect(String((err as Error).message)).not.toContain('Brightline');
  });

  it('knows the same statuses as the migration', () => {
    const dir = join(
      dirname(fileURLToPath(import.meta.url)),
      '..',
      '..',
      '..',
      '..',
      'supabase',
      'migrations',
    );
    const file = readdirSync(dir).find((f) => f.endsWith('_action_items.sql'))!;
    const sql = readFileSync(join(dir, file), 'utf8');
    expect(sql).toContain(`status in (${ITEM_STATUSES.map((s) => `'${s}'`).join(', ')})`);
  });

  it('reads the open High and Medium items of one company not yet emailed', async () => {
    const row = {
      id: 'i1',
      priority: 'high',
      title: 'T',
      message: 'M.',
      fix: 'F.',
      view_target: { kind: 'page' },
    };
    const { db, queries } = pretendDb({ data: [row], error: null });
    expect(await supabaseActionItems(db).unsent(ACME)).toEqual([
      { id: 'i1', priority: 'high', title: 'T', message: 'M.', fix: 'F.', viewTarget: { kind: 'page' } },
    ]);
    const q = queries[0]!;
    expect(q).toContainEqual(['eq', 'company_id', ACME]);
    expect(q).toContainEqual(['eq', 'status', 'open']);
    expect(q).toContainEqual(['eq', 'in_email', true]);
    expect(q).toContainEqual(['in', 'priority', ['high', 'medium']]);
    expect(q).toContainEqual(['is', 'emailed_at', null]);
  });

  it('refuses a Low item the query should never have returned', async () => {
    const row = { id: 'i1', priority: 'low', title: 'T', message: 'M.', fix: 'F.', view_target: {} };
    const { db } = pretendDb({ data: [row], error: null });
    await expect(supabaseActionItems(db).unsent(ACME)).rejects.toBeInstanceOf(DbError);
  });

  it('stamps emailed items once: only open ones of the company, never stamped before', async () => {
    const { db, queries } = pretendDb();
    await supabaseActionItems(db).markEmailed(ACME, ['i1', 'i2'], NOW);
    const q = queries[0]!;
    expect(q).toContainEqual(['update', { emailed_at: NOW }]);
    expect(q).toContainEqual(['eq', 'company_id', ACME]);
    expect(q).toContainEqual(['in', 'id', ['i1', 'i2']]);
    expect(q).toContainEqual(['eq', 'status', 'open']);
    expect(q).toContainEqual(['is', 'emailed_at', null]);
  });

  it('sends nothing to stamp when nothing was emailed', async () => {
    const { db, queries } = pretendDb();
    await supabaseActionItems(db).markEmailed(ACME, [], NOW);
    expect(queries).toHaveLength(0);
  });

  it('reports a failed stamp by its code only', async () => {
    const { db } = pretendDb({ data: null, error: { code: '42501', message: 'secret words' } });
    const err = await supabaseActionItems(db)
      .markEmailed(ACME, ['i1'], NOW)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DbError);
    expect(String(err)).not.toContain('secret words');
  });
});
