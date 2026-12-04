import { describe, expect, it } from 'vitest';
import type { SavedPrediction } from '../decisions';
import type { EngineRunInfo, SavedResult } from '../engine-runs';
import { OUTCOMES_MAX, outcomesFrom, type OutcomeSources } from './outcome';

const COMPANY = 'co-1';

const run = (id: string, asOf: string, companyId = COMPANY): EngineRunInfo => ({
  id,
  companyId,
  createdAt: `${asOf}T06:00:00Z`,
  trigger: 'sync',
  status: 'succeeded',
  asOf,
  dataVersion: 'd',
  rulesVersion: 'r',
  assumptionsVersion: 'a',
  inputHash: null,
  resultCount: 1,
});

const prediction = (id: string, runId: string, occurredAt = '2026-05-03T10:00:00Z'): SavedPrediction => ({
  decisionEventId: id,
  occurredAt,
  assumptionSetId: `set-${id}`,
  engineRunId: runId,
  reason: 'Hire two engineers to ship v2',
  prediction: {
    asOf: '2026-04-30',
    custom: {
      runwayStatus: 'runs_out',
      runwayMonth: 202711,
      runwayMonthsFromNow: 18,
      lowestBalanceCents: 1,
      lowestBalanceMonth: 202711,
    },
    base: null,
  },
});

const cash = (period: string, value: number | null): SavedResult => ({
  metric: 'cash_month_end',
  period,
  scenario: 'actual',
  value,
  unit: 'cents',
  label: '',
});

function sources(opts: {
  predictions?: SavedPrediction[];
  latest?: EngineRunInfo | null;
  bank?: SavedResult[];
  lines?: Record<string, { metric: string; period: string; value: number | null }[]>;
}): OutcomeSources & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    predictions: async (companyId, page) => {
      calls.push(`predictions:${companyId}:${page.limit}`);
      return opts.predictions ?? [];
    },
    customSeries: async (companyId, runId) => {
      calls.push(`customSeries:${companyId}:${runId}`);
      return { months: opts.lines?.[runId] ?? [] };
    },
    engine: {
      latestRun: async (companyId) => {
        calls.push(`latestRun:${companyId}`);
        return opts.latest === undefined ? run('run-latest', '2026-10-31') : opts.latest;
      },
      results: async (companyId, runId, filter) => {
        calls.push(`results:${companyId}:${runId}:${filter.metric}`);
        return opts.bank ?? [];
      },
    },
  };
}

const forecast = (period: string, value: number | null) => ({
  metric: 'forecast_ending_cash',
  period,
  value,
});

describe('prediction vs outcome (S12.8.2)', () => {
  it('pairs each month closed since the save, oldest first, with the engine’s 10% rule', async () => {
    const s = sources({
      predictions: [prediction('d1', 'run-save')],
      bank: [cash('2026-04', 900_000_00), cash('2026-05', 800_000_00), cash('2026-06', 700_000_00)],
      lines: {
        'run-save': [
          forecast('2026-06', 630_000_00), // exactly 10% under: counts as close
          forecast('2026-05', 1_000_000_00), // 25% over: not close
          forecast('2026-07', 600_000_00), // not closed yet: left out
          { metric: 'forecast_cash_burn', period: '2026-05', value: 5 }, // another metric: ignored
        ],
      },
    });
    const [o] = await outcomesFrom(s, COMPANY);
    expect(o).toMatchObject({
      decisionEventId: 'd1',
      saveRunId: 'run-save',
      reason: 'Hire two engineers to ship v2',
      laterRun: { id: 'run-latest', asOf: '2026-10-31' },
      checks: [
        { month: '2026-05', predictedCents: 1_000_000_00, actualCents: 800_000_00, close: false },
        { month: '2026-06', predictedCents: 630_000_00, actualCents: 700_000_00, close: true },
      ],
    });
  });

  it('is too early while the save run is still the latest', async () => {
    const s = sources({
      predictions: [prediction('d1', 'run-latest')],
      bank: [cash('2026-10', 1)],
      lines: { 'run-latest': [forecast('2026-10', 1)] },
    });
    const [o] = await outcomesFrom(s, COMPANY);
    expect(o).toMatchObject({ laterRun: null, checks: [] });
    expect(s.calls.some((c) => c.startsWith('customSeries'))).toBe(false);
  });

  it('is too early when a later run has closed none of the forecast months', async () => {
    const s = sources({
      predictions: [prediction('d1', 'run-save')],
      bank: [cash('2026-04', 1)],
      lines: { 'run-save': [forecast('2026-05', 1)] },
    });
    const [o] = await outcomesFrom(s, COMPANY);
    expect(o).toMatchObject({ laterRun: { id: 'run-latest' }, checks: [] });
  });

  it('leaves out a month with a missing number on either side', async () => {
    const s = sources({
      predictions: [prediction('d1', 'run-save')],
      bank: [cash('2026-05', null), cash('2026-06', 10)],
      lines: { 'run-save': [forecast('2026-05', 10), forecast('2026-06', null)] },
    });
    const [o] = await outcomesFrom(s, COMPANY);
    expect(o!.checks).toEqual([]);
  });

  it('has no later run when the company has none, or the run is another company’s', async () => {
    for (const latest of [null, run('run-other', '2026-10-31', 'co-2')]) {
      const s = sources({ predictions: [prediction('d1', 'run-save')], latest });
      const [o] = await outcomesFrom(s, COMPANY);
      expect(o).toMatchObject({ laterRun: null, checks: [] });
      expect(s.calls.some((c) => c.startsWith('results'))).toBe(false);
    }
  });

  it('reads nothing more when no what-if was saved with a prediction', async () => {
    const s = sources({ predictions: [] });
    expect(await outcomesFrom(s, COMPANY)).toEqual([]);
    expect(s.calls).toEqual([`predictions:${COMPANY}:${OUTCOMES_MAX}`]);
  });

  it('names the signed-in company in every read, and caps the page', async () => {
    const s = sources({ predictions: [prediction('d1', 'run-save')] });
    await outcomesFrom(s, COMPANY, { limit: 500 });
    expect(s.calls).toEqual([
      `predictions:${COMPANY}:${OUTCOMES_MAX}`,
      `latestRun:${COMPANY}`,
      `results:${COMPANY}:run-latest:cash_month_end`,
      `customSeries:${COMPANY}:run-save`,
    ]);
  });

  it('reads each save run’s what-if line once, however many what-ifs share it', async () => {
    const s = sources({
      predictions: [prediction('d2', 'run-save'), prediction('d1', 'run-save'), prediction('d0', 'run-old')],
    });
    const outcomes = await outcomesFrom(s, COMPANY);
    expect(outcomes.map((o) => o.decisionEventId)).toEqual(['d2', 'd1', 'd0']);
    expect(s.calls.filter((c) => c.startsWith('customSeries'))).toEqual([
      `customSeries:${COMPANY}:run-save`,
      `customSeries:${COMPANY}:run-old`,
    ]);
  });

  it('refuses without a company', async () => {
    await expect(outcomesFrom(sources({}), '')).rejects.toThrow('signed-in company');
  });

  it('lets a failed read through, naming no value', async () => {
    const s = sources({ predictions: [prediction('d1', 'run-save')] });
    s.engine.latestRun = async () => {
      throw new Error('latestEngineRun failed (42501): the read failed');
    };
    await expect(outcomesFrom(s, COMPANY)).rejects.toThrow('the read failed');
  });
});
