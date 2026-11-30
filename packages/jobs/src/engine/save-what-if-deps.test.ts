// S10.2.2 · The save's database side, on a pretend database: one call to save_custom_change carries the
// version, the inputs, the reason and the run; a taken version comes back as `VersionTaken`, so the save
// tries again; anything else fails naming only the database's code; a refusal is logged with no values.
import type { Db } from '@stratiq/db';
import { describe, expect, it } from 'vitest';
import { supabaseLogRefusal, supabaseSaveCustomChange } from './deps';
import type { EngineRunRecord } from './run';
import { VersionTaken, type CustomChangeRecord } from './save-what-if';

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

const COMPANY = 'c0000000-0000-4000-8000-00000000000a';
const OWNER = 'a0000000-0000-4000-8000-000000000001';

const run: EngineRunRecord = {
  companyId: COMPANY,
  trigger: 'custom_saved',
  status: 'succeeded',
  asOf: '2026-11-19',
  dataVersion: 'quickbooks:sync-1',
  rulesVersion: '2026.11.20-1',
  assumptionsVersion: 'L13-L14+custom.v3',
  inputHash: 'a'.repeat(64),
  error: null,
  results: [
    {
      metric: 'projected_runway_month',
      period: 'as-of',
      scenario: 'custom',
      value: 202709,
      unit: 'yyyymm',
      sources: [],
      label: '',
    },
  ],
};

const change: CustomChangeRecord = {
  companyId: COMPANY,
  actorId: OWNER,
  version: 3,
  inputs: {
    revenue_growth_ppm: 50_000,
    cost_growth_ppm: null,
    cap_first_year_ppm: null,
    cap_second_year_ppm: null,
    hires: [{ people: 2, monthly_cost_cents: 1_200_000, start_month: '2027-03' }],
  },
  reason: 'Hiring two engineers in March if the seed closes',
  run,
};

const ANSWER = {
  version: 3,
  assumption_set_id: 'set-uuid',
  engine_run_id: 'run-uuid',
  decision_event_id: 'event-uuid',
  changes: ['revenue_growth', 'hires'],
  prediction: {
    as_of: '2026-11-19',
    custom: {
      runway_status: 'runs_out',
      runway_month: 202709,
      runway_months_from_now: 11,
      lowest_balance_cents: -94_961_829,
      lowest_balance_month: 202810,
    },
    base: null,
  },
};

describe('saving a what-if on Postgres', () => {
  it('sends everything to save_custom_change in one call and reads back what it saved', async () => {
    const { db, calls } = pretendDb({ data: ANSWER, error: null });
    expect(await supabaseSaveCustomChange(db)(change)).toEqual({
      version: 3,
      assumptionSetId: 'set-uuid',
      engineRunId: 'run-uuid',
      decisionEventId: 'event-uuid',
      changes: ['revenue_growth', 'hires'],
      prediction: {
        asOf: '2026-11-19',
        custom: {
          runwayStatus: 'runs_out',
          runwayMonth: 202709,
          runwayMonthsFromNow: 11,
          lowestBalanceCents: -94_961_829,
          lowestBalanceMonth: 202810,
        },
        base: null,
      },
    });
    expect(calls).toEqual([
      {
        fn: 'save_custom_change',
        args: {
          p_company_id: COMPANY,
          p_actor_id: OWNER,
          p_version: 3,
          p_inputs: change.inputs,
          p_reason: change.reason,
          p_run: {
            company_id: COMPANY,
            trigger: 'custom_saved',
            status: 'succeeded',
            as_of: '2026-11-19',
            data_version: 'quickbooks:sync-1',
            rules_version: '2026.11.20-1',
            assumptions_version: 'L13-L14+custom.v3',
            input_hash: 'a'.repeat(64),
            error: null,
          },
          p_results: [
            {
              metric: 'projected_runway_month',
              period: 'as-of',
              scenario: 'custom',
              value: 202709,
              unit: 'yyyymm',
              label: '',
              sources: [],
            },
          ],
        },
      },
    ]);
  });

  it('a taken version (40001, the save’s own "try again") comes back as VersionTaken', async () => {
    const { db } = pretendDb({ data: null, error: { code: '40001', message: 'version 3 is taken' } });
    await expect(supabaseSaveCustomChange(db)(change)).rejects.toBeInstanceOf(VersionTaken);
  });

  // Review, 30 Nov: under the save's lock a duplicate key is a real fault (two results with the same
  // key, say), never a clash, so it must not be retried and answered as "someone just saved".
  it.each(['23505', '23514'])(
    'any other refusal (%s) fails naming only the database code, never what it quoted',
    async (code) => {
      const { db } = pretendDb({
        data: null,
        error: { code, message: 'reason "Hiring two engineers" is too long' },
      });
      const failure = supabaseSaveCustomChange(db)(change);
      await expect(failure).rejects.toThrow(`engine.save: the what-if could not be saved (${code})`);
      await expect(failure).rejects.not.toBeInstanceOf(VersionTaken);
    },
  );

  it('an answer that is not the save’s fails too', async () => {
    const { db } = pretendDb({ data: { version: 3 }, error: null });
    await expect(supabaseSaveCustomChange(db)(change)).rejects.toThrow(
      'engine.save: the what-if could not be saved (no answer)',
    );
  });
});

describe('logging a refused save', () => {
  it('writes an audit event naming the company and which checks failed, nothing typed', async () => {
    const { db, calls } = pretendDb({ data: 1, error: null });
    await supabaseLogRefusal(db)(COMPANY, OWNER, ['inputs', 'reason']);
    expect(calls).toEqual([
      {
        fn: 'audit_event',
        args: {
          p_action: 'what_if.save_refused',
          p_table_name: 'assumption_sets',
          p_company_id: COMPANY,
          p_details: { refused: ['inputs', 'reason'] },
        },
      },
    ]);
  });

  it('fails when the log can’t be written, so the save can decide to go on', async () => {
    const { db } = pretendDb({ data: null, error: { code: '42501', message: 'denied' } });
    await expect(supabaseLogRefusal(db)(COMPANY, OWNER, ['role'])).rejects.toThrow(
      'audit: the refused save could not be logged (42501)',
    );
  });
});
