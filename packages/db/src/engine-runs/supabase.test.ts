// S8.7.3 · The read API's Postgres source on a pretend client: every query names the run's company, the
// page of sources comes from engine_result_sources_page, and a failure names the operation, never a value.
import { describe, expect, it } from 'vitest';
import type { Db } from '../types';
import { DbError } from '../queries/accounts';
import { supabaseEngineReadSource } from './supabase';

const COMPANY = 'c0000000-0000-4000-8000-00000000000a';

/** A pretend Supabase client: it records each query's calls and answers every query with `reply`. */
function pretendDb(reply: { data: unknown; error: unknown }) {
  const queries: [string, ...unknown[]][][] = [];
  const builder = (calls: [string, ...unknown[]][]): unknown =>
    new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === 'then') return (resolve: (v: unknown) => void) => resolve(reply);
          return (...args: unknown[]) => {
            calls.push([prop, ...args]);
            return builder(calls);
          };
        },
      },
    );
  const db = {
    from: (table: string) => {
      const calls: [string, ...unknown[]][] = [['from', table]];
      queries.push(calls);
      return builder(calls);
    },
    rpc: async (fn: string, args: unknown) => {
      queries.push([['rpc', fn, args]]);
      return reply;
    },
  } as unknown as Db;
  return { db, queries };
}

describe("the read API's Postgres source", () => {
  it('reads results of one run of one company, with underscores in a prefix taken literally', async () => {
    const { db, queries } = pretendDb({ data: [], error: null });
    await supabaseEngineReadSource(db).results(COMPANY, 'run-1', {
      metricPrefix: 'expense_by_vendor:',
      period: '2026-10',
    });
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['from', 'engine_results'],
        ['eq', 'company_id', COMPANY],
        ['eq', 'run_id', 'run-1'],
        ['like', 'metric', 'expense\\_by\\_vendor:%'],
        ['eq', 'period', '2026-10'],
      ]),
    );
  });

  it('asks the database for one page of sources, naming the company', async () => {
    const { db, queries } = pretendDb({ data: [{ total: 9, source_ids: ['qb:line:1'] }], error: null });
    const page = await supabaseEngineReadSource(db).sourcePage(
      COMPANY,
      'run-1',
      { metric: 'income', period: '2026-10', scenario: '' },
      50,
      50,
    );
    expect(page).toEqual({ total: 9, ids: ['qb:line:1'] });
    expect(queries[0]).toEqual([
      [
        'rpc',
        'engine_result_sources_page',
        {
          p_company_id: COMPANY,
          p_run_id: 'run-1',
          p_metric: 'income',
          p_period: '2026-10',
          p_scenario: '',
          p_offset: 50,
          p_limit: 50,
        },
      ],
    ]);
  });

  it("reads source rows from the company's own rows only", async () => {
    const { db, queries } = pretendDb({ data: [], error: null });
    await supabaseEngineReadSource(db).sourceRows(COMPANY, 'qb_ledger_lines', 'txn_id', ['qb:txn:1']);
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['from', 'qb_ledger_lines'],
        ['eq', 'company_id', COMPANY],
        ['in', 'txn_id', ['qb:txn:1']],
      ]),
    );
  });

  it('stops when a source row of another company comes back (SEC5.B)', async () => {
    const mine = { id: 'qb:line:1', company_id: COMPANY };
    const read = (data: unknown[]) =>
      supabaseEngineReadSource(pretendDb({ data, error: null }).db).sourceRows(
        COMPANY,
        'qb_ledger_lines',
        'id',
        ['qb:line:1'],
      );
    expect(await read([mine])).toEqual([mine]);
    await expect(read([mine, { ...mine, company_id: 'another-company' }])).rejects.toThrow(
      'a row of another company came back',
    );
  });

  it("reads every source list of one run of the company, for the run's evidence totals", async () => {
    const { db, queries } = pretendDb({
      data: [{ source_ids: ['qb:line:1', 'qb:line:2'] }, { source_ids: ['qb:line:2'] }],
      error: null,
    });
    expect(await supabaseEngineReadSource(db).runSourceIds(COMPANY, 'run-1')).toEqual([
      'qb:line:1',
      'qb:line:2',
      'qb:line:2',
    ]);
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['from', 'result_sources'],
        ['select', 'source_ids'],
        ['eq', 'company_id', COMPANY],
        ['eq', 'run_id', 'run-1'],
      ]),
    );
  });

  it('reads several metrics in one query, and nothing for an empty list (fix, 10 Dec 2026)', async () => {
    const { db, queries } = pretendDb({ data: [], error: null });
    await supabaseEngineReadSource(db).results(COMPANY, 'run-1', { metrics: ['income', 'mrr'] });
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['from', 'engine_results'],
        ['eq', 'company_id', COMPANY],
        ['eq', 'run_id', 'run-1'],
        ['in', 'metric', ['income', 'mrr']],
      ]),
    );
    expect(await supabaseEngineReadSource(db).results(COMPANY, 'run-1', { metrics: [] })).toEqual([]);
    expect(queries).toHaveLength(1);
  });

  it('reads the source lists of several metrics of one run of the company in one query, each with its number', async () => {
    const { db, queries } = pretendDb({
      data: [{ metric: 'income', period: '2026-10', scenario: '', source_ids: ['qb:line:1'] }],
      error: null,
    });
    expect(await supabaseEngineReadSource(db).sourcesOfMetrics!(COMPANY, 'run-1', ['income'])).toEqual([
      { key: { metric: 'income', period: '2026-10', scenario: '' }, ids: ['qb:line:1'] },
    ]);
    expect(queries[0]).toEqual(
      expect.arrayContaining([
        ['from', 'result_sources'],
        ['select', 'metric, period, scenario, source_ids'],
        ['eq', 'company_id', COMPANY],
        ['eq', 'run_id', 'run-1'],
        ['in', 'metric', ['income']],
      ]),
    );
  });

  it('fails with the operation and the database code, never what the database said', async () => {
    const { db } = pretendDb({ data: null, error: { code: '42501', message: 'value 73646149 refused' } });
    const read = supabaseEngineReadSource(db).latestRun(COMPANY);
    await expect(read).rejects.toBeInstanceOf(DbError);
    await expect(read).rejects.toThrow(/^latestEngineRun: the read failed$/);
  });
});
