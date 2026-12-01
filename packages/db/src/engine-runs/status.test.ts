// S8.8.3 · One status per number for the honest states (rules.md section 20), a test per state, on
// made-up saved runs (Arnav, 30 Nov 2026: "Answer key + made-up cases": each honest state).
import { describe, expect, it } from 'vitest';
import { resultStatus } from './read';
import { TEST_RUN, testSource, type TestRow } from './test-source';

/** `n` months from `first`, `YYYY-MM`. */
function months(first: string, n: number): string[] {
  const out: string[] = [];
  let [y, m] = first.split('-').map(Number) as [number, number];
  for (let i = 0; i < n; i += 1) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m === 13) [y, m] = [y + 1, 1];
  }
  return out;
}

/** A made-up run: `history` complete months ending October 2026, the month under way, and a forecast. */
function run(history: number, capped: Record<string, string[]> = {}): TestRow[] {
  const past = months(addMonth('2026-10', 1 - history), history);
  const forecast = months('2026-11', 24);
  const rows: TestRow[] = [
    { metric: 'history_months', period: 'as-of', value: history, unit: 'count' },
    ...past.map((p) => ({ metric: 'income', period: p, value: 100 })),
    ...past.map((p) => ({ metric: 'mrr', period: p, value: 100 })),
    { metric: 'mrr', period: '2026-11', value: 100 },
    { metric: 'mrr_churn_rate', period: past[0]!, value: null },
  ];
  for (const scenario of ['base', 'best']) {
    rows.push({ metric: 'projected_runway_month', period: 'as-of', scenario, value: null });
    for (const p of forecast) {
      const isCapped = (capped[scenario] ?? []).includes(p) ? 1 : 0;
      rows.push(
        { metric: 'forecast_ending_cash', period: p, scenario, value: 1000 },
        { metric: 'forecast_revenue_capped', period: p, scenario, value: isCapped, unit: 'flag' },
        { metric: 'forecast_cost_capped', period: p, scenario, value: 0, unit: 'flag' },
      );
    }
  }
  return rows;
}

function addMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const total = y * 12 + (m - 1) + by;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

const NOW = '2026-11-02T12:00:00Z';
/** The last successful sync before the run (the run itself was made at 02:05 UTC on 2 November). */
const SYNCED = '2026-11-02T02:00:00Z';
const status = (
  rows: TestRow[],
  metric: string,
  period: string,
  scenario = '',
  now = NOW,
  lastSyncedAt = SYNCED,
) => resultStatus(testSource(rows).source, TEST_RUN, { metric, period, scenario }, { now, lastSyncedAt });

describe('one status per number (S8.8.3)', () => {
  const long = run(24, { base: ['2026-11'] });

  it('a number from finished months is final, with the age of its data', async () => {
    expect(await status(long, 'income', '2026-10')).toEqual({
      state: 'final',
      forecast: false,
      confidence: null,
      dataAsOf: '2026-11-01',
      syncedAt: SYNCED,
      stale: false,
    });
  });

  it('a number in the month under way is an open month', async () => {
    expect(await status(long, 'mrr', '2026-11')).toMatchObject({ state: 'open_month', forecast: false });
  });

  it('a number the history is too short for is "not enough history"', async () => {
    expect(await status(long, 'mrr_churn_rate', '2024-11')).toMatchObject({ state: 'not_enough_history' });
  });

  it('a forecast month that used a capped rate is estimated', async () => {
    expect(await status(long, 'forecast_ending_cash', '2026-11', 'base')).toEqual({
      state: 'estimated',
      forecast: true,
      confidence: 'standard',
      dataAsOf: '2026-11-01',
      syncedAt: SYNCED,
      stale: false,
    });
  });

  it('a forecast month with no cap is final, standard in the first year and lower after', async () => {
    expect(await status(long, 'forecast_ending_cash', '2027-10', 'base')).toMatchObject({
      state: 'final',
      forecast: true,
      confidence: 'standard',
    });
    expect(await status(long, 'forecast_ending_cash', '2027-11', 'base')).toMatchObject({
      state: 'final',
      confidence: 'lower',
    });
  });

  it("a scenario's as-of figure is estimated when any of its months was capped", async () => {
    expect(await status(long, 'projected_runway_month', 'as-of', 'base')).toMatchObject({
      state: 'estimated',
      forecast: true,
      confidence: null,
    });
    // Best was never capped. Its runway month is unavailable because cash lasts the 24 months, not
    // for lack of history.
    expect(await status(long, 'projected_runway_month', 'as-of', 'best')).toMatchObject({
      state: 'final',
      forecast: true,
    });
  });

  it('every forecast number is estimated and lower confidence under 6 months of history', async () => {
    const short = run(4);
    expect(await status(short, 'forecast_ending_cash', '2026-12', 'best')).toMatchObject({
      state: 'estimated',
      confidence: 'lower',
    });
    expect(await status(short, 'projected_runway_month', 'as-of', 'best')).toMatchObject({
      state: 'estimated',
      confidence: 'lower',
    });
  });

  it('the data is stale more than 48 hours after the last successful sync (ADR-0042)', async () => {
    expect(await status(long, 'income', '2026-10', '', '2026-11-04T02:00:00Z')).toMatchObject({
      syncedAt: SYNCED,
      stale: false,
    });
    expect(await status(long, 'income', '2026-10', '', '2026-11-04T02:01:00Z')).toMatchObject({
      stale: true,
    });
  });

  it('a fresh run on an old sync is still stale (Arnav, 30 Nov 2026: "From the last sync")', async () => {
    // The run was made this morning, but the books were last synced three days earlier.
    expect(await status(long, 'income', '2026-10', '', NOW, '2026-10-30T02:00:00Z')).toMatchObject({
      stale: true,
    });
  });

  it('has no status for a number the run does not have', async () => {
    expect(await status(long, 'income', '2031-01')).toBeNull();
  });

  // S9 follow-up (S10 E0's review): the saved figures' statuses.
  it('a forecast month reads its saved confidence flag (forecast_lower_confidence) over the rule', async () => {
    // The rule would say standard for 2027-01 (month 3); the saved flag says lower, and the screen follows it.
    const flagged = [
      ...long,
      { metric: 'forecast_lower_confidence', period: '2027-01', value: 1, unit: 'flag' as const },
      { metric: 'forecast_lower_confidence', period: '2027-11', value: 0, unit: 'flag' as const },
    ];
    expect(await status(flagged, 'forecast_ending_cash', '2027-01', 'base')).toMatchObject({
      confidence: 'lower',
    });
    expect(await status(flagged, 'forecast_ending_cash', '2027-11', 'base')).toMatchObject({
      confidence: 'standard',
    });
  });

  it('the first forecast month’s confidence flag is not "this month so far"', async () => {
    const flagged = [
      ...long,
      { metric: 'forecast_lower_confidence', period: '2026-11', value: 0, unit: 'flag' as const },
    ];
    expect(await status(flagged, 'forecast_lower_confidence', '2026-11')).toMatchObject({ state: 'final' });
    // The month under way's own figure still is.
    expect(await status(flagged, 'mrr', '2026-11')).toMatchObject({ state: 'open_month' });
  });

  it('the danger amount with no history at all is "not enough history"; with history, not burning, it stays final', async () => {
    const none = [
      ...run(0),
      { metric: 'runway_danger_cash', period: 'as-of', value: null, unit: 'unavailable' as const },
    ];
    expect(await status(none, 'runway_danger_cash', 'as-of')).toMatchObject({ state: 'not_enough_history' });
    const notBurning = [
      ...long,
      { metric: 'runway_danger_cash', period: 'as-of', value: null, unit: 'unavailable' as const },
    ];
    expect(await status(notBurning, 'runway_danger_cash', 'as-of')).toMatchObject({ state: 'final' });
  });
});
