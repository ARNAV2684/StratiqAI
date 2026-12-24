// S8.7.2 · Any number leads to its rows: either straight to the cleaned rows behind it (its sources), or
// to the numbers it is made from, which lead on to theirs (Arnav, 29 Nov 2026: "Through their parent
// numbers"; 30 Nov: "Yes, both", every number checked on the practice company and on Northstar).
import { describe, expect, it } from 'vitest';
import { computeCore, coreResultRows, resultParents, type ResultRow } from './index';
import { loadFixtures } from './test/load-fixtures';
import { addMonths } from './months';

const key = (r: { metric: string; period: string; scenario: string }) =>
  `${r.metric}|${r.period}|${r.scenario}`;
// How many complete months there are is a count of the calendar, not of rows; so is a forecast month's
// lower-confidence flag, worked out from that count and the month's place in the forecast (S10 E0).
// Whether there is a forecast at all is that same count against 6 (ADR-0101).
const CALENDAR = [
  'history_months',
  'growth_base_changes',
  'forecast_lower_confidence',
  'forecast_status:ready',
  'forecast_status:insufficient_data',
];

for (const name of ['practice-company', 'northstar'] as const) {
  describe(`every number leads to its rows (${name})`, () => {
    const inputs = loadFixtures(name);
    const core = computeCore(inputs, { asOf: inputs.company.data_as_of });
    const rows = coreResultRows(core);
    const byKey = new Map(rows.map((r) => [key(r), r]));
    const parentsOf = (r: ResultRow) => resultParents(r, core.months);

    it('names only parents that are in the same run', () => {
      const missing = rows.flatMap((r) =>
        parentsOf(r)
          .filter((p) => !byKey.has(key(p)))
          .map((p) => `${key(r)} -> ${key(p)}`),
      );
      expect(missing).toEqual([]);
    });

    it('gives every number without rows of its own at least one parent, unless it is zero or unavailable', () => {
      const leaves = rows.filter(
        (r) =>
          r.sources.length === 0 &&
          parentsOf(r).length === 0 &&
          r.value !== 0 &&
          r.value !== null &&
          !CALENDAR.includes(r.metric),
      );
      expect(leaves.map(key)).toEqual([]);
    });

    it('reaches source rows from every number that is not zero, following the parents', () => {
      const reaches = new Map<string, boolean>();
      const walk = (r: ResultRow, seen: Set<string>): boolean => {
        const k = key(r);
        if (reaches.has(k)) return reaches.get(k)!;
        if (r.sources.length > 0) return reaches.set(k, true).get(k)!;
        if (seen.has(k)) return false;
        seen.add(k);
        const found = parentsOf(r).some((p) => walk(byKey.get(key(p))!, seen));
        reaches.set(k, found);
        return found;
      };
      const stranded = rows
        .filter((r) => r.value !== 0 && r.value !== null && !CALENDAR.includes(r.metric))
        .filter((r) => !walk(r, new Set()))
        .map(key);
      expect(stranded).toEqual([]);
    });
  });
}

describe('a few parents, by hand', () => {
  const months = { complete: ['2026-08', '2026-09', '2026-10'], current: '2026-11' };
  const parents = (metric: string, period: string, scenario = '') =>
    resultParents({ metric, period, scenario }, months).map(key);

  it('net income is made from the five P&L totals of its month', () => {
    expect(parents('net_income', '2026-10')).toEqual([
      'income|2026-10|',
      'cogs|2026-10|',
      'expenses|2026-10|',
      'other_income|2026-10|',
      'other_expenses|2026-10|',
    ]);
  });

  it('churn compares the month with the one before; the current month with the last complete one', () => {
    expect(parents('churned_mrr', '2026-10')).toEqual(['mrr|2026-10|', 'mrr|2026-09|']);
    expect(parents('churned_mrr', '2026-11')).toEqual(['mrr|2026-11|', 'mrr|2026-10|']);
    expect(parents('churned_mrr', '2026-08')).toEqual(['mrr|2026-08|']);
  });

  it("the Stripe gap is Stripe's figure against our MRR on the as-of date", () => {
    expect(parents('stripe_mrr_gap', 'as-of')).toEqual(['stripe_style_mrr|as-of|', 'mrr|2026-11|']);
  });

  it('a forecast month is made from its own revenue and costs, and the cash the month before', () => {
    // The forecast starts the month after the last complete one.
    expect(parents('forecast_ending_cash', '2026-11', 'base')).toEqual([
      'available_cash|as-of|',
      'forecast_net_burn|2026-11|base',
    ]);
    expect(parents('forecast_ending_cash', '2026-12', 'base')).toEqual([
      'forecast_ending_cash|2026-11|base',
      'forecast_net_burn|2026-12|base',
    ]);
  });

  // S10 chunk C, open point 6: the what-if line (`custom`) leads to its parents like Base's, plus its hires.
  it("a what-if month's net burn also counts that month's hire cost", () => {
    expect(parents('forecast_net_burn', '2026-12', 'custom')).toEqual([
      'forecast_cash_revenue|2026-12|custom',
      'forecast_cash_burn|2026-12|custom',
      'forecast_hire_cost|2026-12|custom',
    ]);
    expect(parents('forecast_ending_cash', '2026-12', 'custom')).toEqual([
      'forecast_ending_cash|2026-11|custom',
      'forecast_net_burn|2026-12|custom',
    ]);
  });

  it("a what-if's rates and hire cost are the founder's inputs: nothing in the books is behind them", () => {
    expect(parents('growth_revenue_raw', 'as-of', 'custom')).toEqual([]);
    expect(parents('growth_cost_raw', 'as-of', 'custom')).toEqual([]);
    expect(parents('forecast_hire_cost', '2026-12', 'custom')).toEqual([]);
    expect(parents('growth_revenue_raw', 'as-of', 'base')).toHaveLength(4);
  });

  it('Base’s window is made from the 13 latest months, which hold its 12 changes (ADR-0111)', () => {
    const complete = Array.from({ length: 24 }, (_, i) => addMonths('2024-11', i));
    const of = (metric: string) =>
      resultParents({ metric, period: 'as-of', scenario: '' }, { complete, current: '2026-11' }).map(key);
    expect(of('growth_revenue_window:last12')).toEqual(complete.slice(-13).map((m) => `income|${m}|`));
    expect(of('growth_cost_window:last12')).toEqual(complete.slice(-13).map((m) => `gross_burn|${m}|`));
  });

  // S10 E0 · the three figures for the screens.
  it("MRR growth is made from that month's MRR and the complete month before's", () => {
    expect(parents('mrr_growth', '2026-10')).toEqual(['mrr|2026-10|', 'mrr|2026-09|']);
  });

  it('the runway danger line is made from the 6-month average Net Cash Burn', () => {
    expect(parents('runway_danger_cash', 'as-of')).toEqual(['current_runway_average_net_cash_burn|as-of|']);
  });

  it("a month's lower-confidence flag is made from how many months of history there are", () => {
    expect(parents('forecast_lower_confidence', '2027-11')).toEqual(['history_months|as-of|']);
  });
});
