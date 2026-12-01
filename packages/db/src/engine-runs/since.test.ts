// S9.2.1 (S9 piece G) · "Since yesterday" (Arnav, 2 Dec 2026: the seam "Since yesterday is right"): the
// company's newest saved run against the one before it ("Latest vs the one before"), the three biggest changes
// among cash, runway, Net Cash Burn and MRR ("Top 3 changes"), nothing when nothing moved, and only the
// company asked about. Expected values are written out by hand.
import { describe, expect, it } from 'vitest';
import type { EngineReadSource, EngineRunInfo, SavedResult } from './read';
import { sinceLastRun, type RunPairSource } from './since';

const run = (id: string, createdAt: string, asOf: string): EngineRunInfo => ({
  id,
  companyId: 'c-acme',
  createdAt,
  trigger: 'nightly',
  status: 'succeeded',
  asOf,
  dataVersion: '',
  rulesVersion: '1',
  assumptionsVersion: '1',
  inputHash: null,
  resultCount: 0,
});
const OLD = run('run-6', '2026-11-29T02:05:00Z', '2026-11-28');
const NEW = run('run-7', '2026-11-30T02:05:00Z', '2026-11-29');

const row = (metric: string, period: string, value: number | null, scenario = ''): SavedResult => ({
  metric,
  period,
  scenario,
  value,
  unit: value === null ? 'unavailable' : metric.startsWith('projected') ? 'count' : 'cents',
  label: '',
});

/** Each run's rows: two complete months (income) and a month under way (MRR only). */
function rowsOf(v: { cash: number; runway: number | null; burn: number; mrr: number }): SavedResult[] {
  return [
    row('income', '2026-09', 1),
    row('income', '2026-10', 1),
    row('mrr', '2026-09', 1),
    row('mrr', '2026-10', v.mrr),
    row('mrr', '2026-11', 999),
    row('net_cash_burn', '2026-10', v.burn),
    row('available_cash', 'as-of', v.cash),
    row('projected_runway_months_from_now', 'as-of', v.runway, 'base'),
  ];
}

function pretend(byRun: Record<string, SavedResult[]>, runs: EngineRunInfo[] = [NEW, OLD]) {
  const asked: string[] = [];
  const source = {
    async results(
      companyId: string,
      runId: string,
      filter: { metric?: string; period?: string; scenario?: string },
    ) {
      asked.push(`${companyId}/${runId}`);
      return (byRun[runId] ?? []).filter(
        (r) =>
          (filter.metric === undefined || r.metric === filter.metric) &&
          (filter.period === undefined || r.period === filter.period) &&
          (filter.scenario === undefined || r.scenario === filter.scenario),
      );
    },
  } as unknown as EngineReadSource;
  const pairs: RunPairSource = {
    async newestRuns(companyId) {
      asked.push(`runs ${companyId}`);
      return companyId === 'c-acme' ? runs : [];
    },
  };
  return { source, pairs, asked };
}

describe('since the last update', () => {
  it('the three biggest changes, biggest share first, with the earlier run’s day', async () => {
    const { source, pairs, asked } = pretend({
      'run-6': rowsOf({ cash: 74066149, runway: 14, burn: 7277600, mrr: 2080000 }),
      'run-7': rowsOf({ cash: 73646149, runway: 13, burn: 7277600, mrr: 1720000 }),
    });
    const got = await sinceLastRun(source, pairs, 'c-acme');
    expect(got).toEqual({
      previousAsOf: '2026-11-28',
      previousCreatedAt: '2026-11-29T02:05:00Z',
      changes: [
        // MRR −$3,600 on $20,800 (17%); runway −1 on 14 months (7%); cash −$4,200 on $740,661 (0.6%).
        { metric: 'mrr', period: '2026-10', unit: 'cents', before: 2080000, after: 1720000, change: -360000 },
        {
          metric: 'projected_runway_months_from_now',
          period: 'as-of',
          unit: 'count',
          before: 14,
          after: 13,
          change: -1,
        },
        {
          metric: 'available_cash',
          period: 'as-of',
          unit: 'cents',
          before: 74066149,
          after: 73646149,
          change: -420000,
        },
      ],
    });
    expect(asked.every((a) => a.includes('c-acme'))).toBe(true);
  });

  it('nothing moved: no changes', async () => {
    const same = rowsOf({ cash: 1, runway: 13, burn: 2, mrr: 3 });
    const { source, pairs } = pretend({ 'run-6': same, 'run-7': same });
    expect((await sinceLastRun(source, pairs, 'c-acme'))?.changes).toEqual([]);
  });

  it('runway moving past the 24-month forecast counts as a change, first', async () => {
    const { source, pairs } = pretend({
      'run-6': rowsOf({ cash: 100, runway: 23, burn: 2, mrr: 3 }),
      'run-7': rowsOf({ cash: 101, runway: null, burn: 2, mrr: 3 }),
    });
    const got = await sinceLastRun(source, pairs, 'c-acme');
    expect(got?.changes[0]).toEqual({
      metric: 'projected_runway_months_from_now',
      period: 'as-of',
      unit: 'count',
      before: 23,
      after: null,
      change: null,
    });
  });

  it('a company with one run (or none) has nothing to compare', async () => {
    const { source, pairs } = pretend({}, [NEW]);
    expect(await sinceLastRun(source, pairs, 'c-acme')).toBeNull();
    expect(await sinceLastRun(source, pairs, 'c-other')).toBeNull();
  });

  it('a month closing between the two runs: both are read on the newer run’s month, not a rollover', async () => {
    // The older run's last whole month is October; the newer run's is November (November closed in between).
    // In the older run November was the month under way, its MRR so far already $17,200.
    const older = rowsOf({ cash: 100, runway: 13, burn: 7277600, mrr: 2080000 }).map((r) =>
      r.metric === 'mrr' && r.period === '2026-11' ? { ...r, value: 1720000 } : r,
    );
    const newer = [
      ...rowsOf({ cash: 100, runway: 13, burn: 7277600, mrr: 2080000 }),
      row('income', '2026-11', 1),
      row('mrr', '2026-11', 1720000),
      row('net_cash_burn', '2026-11', 6900000),
    ].filter((r) => !(r.metric === 'mrr' && r.period === '2026-11' && r.value === 999));
    const { source, pairs } = pretend({ 'run-6': older, 'run-7': newer });
    // November's MRR is the same in both; the older run has no November burn: no false "went down" from the
    // month closing.
    expect((await sinceLastRun(source, pairs, 'c-acme'))?.changes).toEqual([]);
  });
});
