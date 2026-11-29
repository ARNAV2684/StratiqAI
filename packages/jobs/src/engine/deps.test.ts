// S8.4.4 · The run job's save step on Postgres, on a pretend database: one call to save_engine_run
// carries the run and every result with its sources, in the function's own field names.
import type { Db } from '@stratiq/db';
import { describe, expect, it } from 'vitest';
import { supabaseSaveEngineRun } from './deps';
import type { EngineRunRecord } from './run';

function pretendDb(reply: { data: unknown; error: unknown }) {
  const calls: { fn: string; args: unknown }[] = [];
  const db = {
    rpc: async (fn: string, args: unknown) => {
      calls.push({ fn, args });
      return reply;
    },
  } as unknown as Db;
  return { db, calls };
}

const run: EngineRunRecord = {
  companyId: 'c0000000-0000-4000-8000-00000000000a',
  trigger: 'nightly',
  status: 'succeeded',
  asOf: '2026-11-19',
  dataVersion: 'quickbooks:sync-1',
  rulesVersion: '2026.11.20-1',
  assumptionsVersion: 'L13-L14',
  inputHash: 'a'.repeat(64),
  error: null,
  results: [
    {
      metric: 'expense_by_vendor:qb:vendor:56',
      period: '2026-10',
      scenario: '',
      value: 12000,
      unit: 'cents',
      sources: ['qb:line:3'],
      label: 'Deskloft Coworking',
    },
  ],
};

describe('saving a run on Postgres', () => {
  it('sends the run and its results to save_engine_run in one call, and returns the new run ID', async () => {
    const { db, calls } = pretendDb({ data: 'run-uuid', error: null });
    expect(await supabaseSaveEngineRun(db)(run)).toBe('run-uuid');
    expect(calls).toEqual([
      {
        fn: 'save_engine_run',
        args: {
          p_run: {
            company_id: run.companyId,
            trigger: 'nightly',
            status: 'succeeded',
            as_of: '2026-11-19',
            data_version: 'quickbooks:sync-1',
            rules_version: '2026.11.20-1',
            assumptions_version: 'L13-L14',
            input_hash: 'a'.repeat(64),
            error: null,
          },
          p_results: [
            {
              metric: 'expense_by_vendor:qb:vendor:56',
              period: '2026-10',
              scenario: '',
              value: 12000,
              unit: 'cents',
              label: 'Deskloft Coworking',
              sources: ['qb:line:3'],
            },
          ],
        },
      },
    ]);
  });

  it('fails loudly, naming only the error code, when the database refuses it', async () => {
    const { db } = pretendDb({ data: null, error: { code: '23514', message: 'a value was 12000' } });
    await expect(supabaseSaveEngineRun(db)(run)).rejects.toThrow(
      'engine.save: the run could not be saved (23514)',
    );
  });
});
