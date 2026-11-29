// S8.5.3 · The back-test: run the engine as of a past day and compare its forecast with what happened.
// Arnav, 29 Nov 2026: "Cash, money in, money out": month-end cash, cash coming in and cash going out,
// for Base, Best and Worst, and whether reality stayed between Worst and Best.
import { describe, expect, it } from 'vitest';
import { computeBacktest } from './index';
import { PRACTICE_BACKTEST, readBacktestReport, renderBacktestReport } from './test/backtest-report';
import { inputs, ledger } from './test/builders';
import { loadAnswerKey, loadFixtures } from './test/load-fixtures';

/** A company that brings in $1,000 and spends $600 every month, January to August 2026. */
function steadyCompany(julyAndAugustRent = 600) {
  const l = ledger();
  l.post('2026-01-01', { checking: 10_000, equity: 10_000 });
  for (const m of ['01', '02', '03', '04', '05', '06', '07', '08']) {
    l.post(`2026-${m}-10`, { checking: 1000, sales: 1000 });
    const rent = m === '07' || m === '08' ? julyAndAugustRent : 600;
    l.post(`2026-${m}-20`, { checking: -rent, rent });
  }
  return inputs({
    ledgerLines: l.lines,
    company: { ...inputs().company, covered_from: '2026-01-01', data_as_of: '2026-08-31' },
  });
}

describe('back-test', () => {
  it('compares each forecast month that has since finished with what really happened', () => {
    const bt = computeBacktest(steadyCompany(), { pastAsOf: '2026-05-31', asOf: '2026-08-31' });
    expect(bt.months.map((m) => [m.k, m.month])).toEqual([
      [1, '2026-06'],
      [2, '2026-07'],
      [3, '2026-08'],
    ]);
    // Cash: $10,000 + 5 × $400 = $12,000 on 31 May, then $400 more each month.
    expect(bt.months.map((m) => m.actual)).toEqual([
      { cashRevenue: 100_000, cashBurn: 60_000, endingCash: 1_240_000 },
      { cashRevenue: 100_000, cashBurn: 60_000, endingCash: 1_280_000 },
      { cashRevenue: 100_000, cashBurn: 60_000, endingCash: 1_320_000 },
    ]);
  });

  it('is exact when the future repeats the past: every scenario equals reality, inside the range', () => {
    const bt = computeBacktest(steadyCompany(), { pastAsOf: '2026-05-31', asOf: '2026-08-31' });
    for (const m of bt.months) {
      for (const s of ['base', 'best', 'worst'] as const) expect(m.forecast[s]).toEqual(m.actual);
      expect(m.withinRange).toBe(true);
    }
    expect(bt.summary!.base).toEqual({
      cashRevenueErrorBp: 0,
      cashBurnErrorBp: 0,
      endingCashErrorBp: 0,
      meanEndingCashGapCents: 0,
    });
    expect(bt.monthsWithinRange).toBe(3);
  });

  it('shows the miss when spending jumps after the past day, and that reality left the range', () => {
    // Rent doubles to $1,200 in July and August; the forecast made on 31 May could not know.
    const bt = computeBacktest(steadyCompany(1200), { pastAsOf: '2026-05-31', asOf: '2026-08-31' });
    const [june, july, august] = bt.months;
    expect(july!.actual).toEqual({ cashRevenue: 100_000, cashBurn: 120_000, endingCash: 1_220_000 });
    expect(july!.forecast.base).toEqual({ cashRevenue: 100_000, cashBurn: 60_000, endingCash: 1_280_000 });
    expect(august!.actual.endingCash).toBe(1_200_000);
    expect([june!.withinRange, july!.withinRange, august!.withinRange]).toEqual([true, false, false]);
    // Cash out missed by 0%, 50% and 50% of what really went out: a mean of 33.33%.
    expect(bt.summary!.base.cashBurnErrorBp).toBe(3333);
    // Month-end cash missed by $0, $600 and $1,200: a mean gap of $600.
    expect(bt.summary!.base.meanEndingCashGapCents).toBe(60_000);
  });

  it('on the practice company, takes what really happened from the same months the answer key holds', () => {
    const practice = loadFixtures('practice-company');
    const bt = computeBacktest(practice, PRACTICE_BACKTEST);
    expect(bt.months.map((m) => m.month)).toEqual([
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
    ]);
    const key = new Map(loadAnswerKey().map((r) => [`${r.metric}|${r.period}`, r.value]));
    expect(bt.months.map((m) => [m.month, m.actual])).toEqual(
      bt.months.map((m) => [
        m.month,
        {
          cashRevenue: key.get(`cash_revenue|${m.month}`),
          cashBurn: key.get(`cash_burn|${m.month}`),
          endingCash: key.get(`cash_month_end|${m.month}`),
        },
      ]),
    );
  });

  it('on the practice company, is the report in docs/engine/backtest.md (it cannot go out of date)', () => {
    const bt = computeBacktest(loadFixtures('practice-company'), PRACTICE_BACKTEST);
    expect(readBacktestReport()).toEqual(renderBacktestReport(bt));
  });

  it('compares nothing when the past day has no finished month to forecast from', () => {
    const bt = computeBacktest(steadyCompany(), { pastAsOf: '2026-01-15', asOf: '2026-08-31' });
    expect(bt.months).toEqual([]);
    expect(bt.summary).toBeNull();
  });
});
