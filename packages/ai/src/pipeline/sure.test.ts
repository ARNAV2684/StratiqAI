// S11.8.2 · "How sure", Arnav's rule (30 Nov 2026, "Use this rule (Recommended)"):
//   High: past numbers, 6+ months of history, data under 2 days old.
//   Medium: a forecast's first year, the month still under way, or growth capped.
//   Low: under 6 months of history, data over 2 days old, or a forecast's second year.
import { describe, expect, it } from 'vitest';
import type { Fact, MissingItem, NumberFact, Period, Scenario } from '../facts/types';
import { howSure } from './sure';

const NOW = new Date('2026-11-20T09:00:00Z');

function fact(
  metric: string,
  options: { scenario?: Scenario; period?: Period; confidence?: 'lower'; toDate?: true } = {},
): NumberFact {
  return {
    id: `run-1:${metric}`,
    metric,
    label: metric,
    unit: 'cents',
    value: 100,
    period: options.period ?? { kind: 'month', month: '2026-10' },
    scenario: options.scenario ?? 'actual',
    source: { runId: 'run-1', from: metric },
    ...(options.confidence ? { confidence: options.confidence } : {}),
    ...(options.toDate ? { toDate: true as const } : {}),
  };
}

const missing = (kind: MissingItem['kind']): MissingItem => ({ kind, message: kind, facts: [] });

const sure = (cited: Fact[], extra: Partial<Parameters<typeof howSure>[0]> = {}) =>
  howSure({
    cited,
    missing: [],
    dataAsOf: '2026-11-19',
    lastSyncedAt: null,
    now: NOW,
    ...extra,
  });

describe('how sure (S11.8.2)', () => {
  it('is High for a past month from the books, with enough history and fresh data', () => {
    expect(sure([fact('net_cash_burn')])).toMatchObject({ level: 'high' });
  });

  it('is Medium for a forecast in its first year', () => {
    expect(
      sure([
        fact('forecast_ending_cash', {
          scenario: 'base',
          period: { kind: 'forecast_month', month: '2027-03', index: 5 },
        }),
      ]),
    ).toMatchObject({ level: 'medium', reasons: [expect.stringMatching(/forecast/i)] });
  });

  it('is Medium for a figure from the month still under way', () => {
    expect(
      sure([fact('mrr', { period: { kind: 'as_of', date: '2026-11-19' }, toDate: true })]),
    ).toMatchObject({
      level: 'medium',
      reasons: [expect.stringMatching(/isn't over/i)],
    });
  });

  it('is Medium when the forecast used a capped growth rate', () => {
    const f = fact('forecast_ending_cash', { scenario: 'best', period: { kind: 'forecast', months: 24 } });
    expect(sure([f], { missing: [missing('capped_growth')] })).toMatchObject({
      level: 'medium',
      reasons: expect.arrayContaining([expect.stringMatching(/capped/i)]),
    });
  });

  it('is Low with under 6 months of history, even for a past month', () => {
    expect(sure([fact('net_cash_burn')], { missing: [missing('short_history')] })).toMatchObject({
      level: 'low',
      reasons: [expect.stringMatching(/history/i)],
    });
  });

  it('is Low when the data is over 2 days old, from the last sync when it is known', () => {
    expect(sure([fact('net_cash_burn')], { lastSyncedAt: '2026-11-18T08:00:00Z' })).toMatchObject({
      level: 'low',
      reasons: [expect.stringMatching(/out of date/i)],
    });
    expect(sure([fact('net_cash_burn')], { lastSyncedAt: '2026-11-19T02:00:00Z' })).toMatchObject({
      level: 'high',
    });
  });

  it('with no sync time, measures the data age from the end of its "data as of" day', () => {
    expect(sure([fact('net_cash_burn')], { dataAsOf: '2026-11-17' })).toMatchObject({ level: 'low' });
    expect(sure([fact('net_cash_burn')], { dataAsOf: '2026-11-18' })).toMatchObject({ level: 'high' });
  });

  it('is Low for a number in the second year of the forecast', () => {
    const f = fact('forecast_ending_cash', {
      scenario: 'base',
      period: { kind: 'forecast_month', month: '2028-01', index: 15 },
      confidence: 'lower',
    });
    expect(sure([f])).toMatchObject({ level: 'low', reasons: [expect.stringMatching(/second year/i)] });
  });

  it('takes the least sure of the numbers an answer says', () => {
    const past = fact('available_cash', { period: { kind: 'as_of', date: '2026-11-19' } });
    const late = fact('projected_runway_month', {
      scenario: 'base',
      period: { kind: 'forecast', months: 24 },
      confidence: 'lower',
    });
    expect(sure([past, late])?.level).toBe('low');
  });

  it('never gives a percentage, and gives nothing for an answer with no numbers', () => {
    for (const r of sure([fact('net_cash_burn')], { missing: [missing('short_history')] })?.reasons ?? [])
      expect(r).not.toMatch(/\d|%/);
    expect(sure([])).toBeNull();
    const rule: Fact = { ...fact('rules.forecast_horizon_months'), metric: 'rules.forecast_horizon_months' };
    expect(sure([rule])).toBeNull();
  });
});
