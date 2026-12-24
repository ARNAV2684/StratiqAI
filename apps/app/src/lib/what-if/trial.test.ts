// S10 chunk E · The scenarios page's what-if, on the practice company's saved run (trial runs only).
//
// Expected values come from two sources the code doesn't read:
// - the answer key (`docs/data/answer-key.csv`): Base runs out in October 2027, 12 months from now
//   (`projected_runway_month` 202710; ADR-0111);
// - the practice facts' hire what-ifs (`scripts/mock-run/build-practice-facts.mjs`, which takes Base's ending
//   cash and the hires' cost month by month): 3 people at $15,000 from March 2027 run out in July 2027, 9
//   months from now, a waterfall of 12, −3, 9; 1 person at $10,000 from March 2027 in September 2027.
import { describe, expect, it } from 'vitest';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';
import { practiceSource } from '@/lib/run/drill';
import { waterfallOf, whatIfTrial, type WhatIfView } from './trial';

const trial = async (whatIf: unknown) => {
  const answer = await whatIfTrial(practiceSource, PRACTICE_CO_ID, whatIf);
  if (!answer.ok) throw new Error(answer.problems.join(' '));
  return answer as WhatIfView;
};

describe('a what-if on the practice run', () => {
  it('with no change, it lands on Base: runs out in October 2027', async () => {
    const view = await trial({});
    expect(view.runway).toEqual({ status: 'runs_out', month: '2027-10', monthsFromNow: 12 });
    expect(view.cashFlowPositiveMonth).toBeNull();
    expect(view.today).toEqual(view.runway);
    expect(view.months).toHaveLength(24);
    expect(view.waterfall.map((b) => [b.label, b.text])).toEqual([
      ['Today', '12'],
      ['Result', '12'],
    ]);
  });

  it('3 people at $15,000 from March 2027 run out in July 2027, three months before Base', async () => {
    const view = await trial({ hires: [{ people: 3, monthlyCostCents: 1_500_000, startMonth: '2027-03' }] });
    expect(view.runway).toEqual({ status: 'runs_out', month: '2027-07', monthsFromNow: 9 });
    expect(view.today.month).toBe('2027-10');
    expect(view.waterfall).toEqual([
      { label: 'Today', from: 0, to: 1200, kind: 'total', text: '12' },
      { label: 'Hires', from: 1200, to: 900, kind: 'down', text: '−3' },
      { label: 'Result', from: 0, to: 900, kind: 'total', text: '9' },
    ]);
    expect(view.hires).toEqual([
      {
        people: 3,
        monthlyCostCents: 1_500_000,
        startMonth: '2027-03',
        startsBeforeForecast: false,
        startsAfterForecast: false,
      },
    ]);
  });

  it('1 person at $10,000 from March 2027 runs out a month before Base', async () => {
    const view = await trial({ hires: [{ people: 1, monthlyCostCents: 1_000_000, startMonth: '2027-03' }] });
    expect(view.runway).toEqual({ status: 'runs_out', month: '2027-09', monthsFromNow: 11 });
    expect(view.waterfall.map((b) => b.text)).toEqual(['12', '−1', '11']);
  });

  it('the waterfall takes the steps in order: growth, then caps, then hires', async () => {
    const view = await trial({
      revenueGrowthPpm: 50_000,
      capFirstYearPpm: 100_000,
      hires: [{ people: 1, monthlyCostCents: 1_000_000, startMonth: '2027-03' }],
    });
    expect(view.waterfall.map((b) => b.label)).toEqual(['Today', 'Growth', 'Caps', 'Hires', 'Result']);
    // Each bar starts where the one before ended, and the result is where the last step landed.
    for (let i = 2; i < view.waterfall.length - 1; i += 1)
      expect(view.waterfall[i]!.from).toBe(view.waterfall[i - 1]!.to);
    expect(view.waterfall.at(-1)!.to).toBe(view.waterfall.at(-2)!.to);
  });

  it('the line is the one the whole what-if gives, not a step', async () => {
    const view = await trial({ costGrowthPpm: -100_000 });
    expect(view.waterfall.map((b) => b.label)).toEqual(['Today', 'Growth', 'Result']);
    expect(view.months.at(-1)!.endingCash).toBeGreaterThan(0);
    expect(view.runway.status).toBe('cash_flow_positive');
    expect(view.waterfall.at(-1)!.text).toBe('24+');
  });

  it('carries the rate the engine used: what was asked, months 1–12 and month 13 on', async () => {
    const capped = await trial({ revenueGrowthPpm: 300_000 });
    expect(capped.rates).toEqual({
      revenue: { raw: 300_000, first: 200_000, later: 100_000 },
      cost: { raw: 7_157, first: 7_157, later: 7_157 },
    });
  });

  it('refuses what a what-if can’t change, in plain words, and works nothing out', async () => {
    const answer = await whatIfTrial(practiceSource, PRACTICE_CO_ID, { cashFloor: 1 });
    expect(answer).toEqual({ ok: false, problems: ['There is no cash floor in V1.'] });
  });

  it('refuses inputs outside Arnav’s limits (2 Dec: "Keep these limits")', async () => {
    const answer = await whatIfTrial(practiceSource, PRACTICE_CO_ID, { revenueGrowthPpm: 600_000 });
    expect(answer.ok).toBe(false);
  });

  it('a company with no saved numbers gets "no saved numbers yet"', async () => {
    const answer = await whatIfTrial(practiceSource, 'c-somebody-else', {});
    expect(answer).toEqual({ ok: false, problems: ['There are no saved numbers to try a what-if on yet.'] });
  });
});

describe('the waterfall', () => {
  const runs = (monthsFromNow: number) => ({ status: 'runs_out', month: '2027-01', monthsFromNow }) as const;

  it('a runway past the 24 months sits at 24 and reads 24+', () => {
    expect(
      waterfallOf(runs(13), [
        { label: 'Growth', runway: { status: 'more_than_24_months', month: null, monthsFromNow: null } },
      ]),
    ).toEqual([
      { label: 'Today', from: 0, to: 1300, kind: 'total', text: '13' },
      { label: 'Growth', from: 1300, to: 2400, kind: 'up', text: '+11' },
      { label: 'Result', from: 0, to: 2400, kind: 'total', text: '24+' },
    ]);
  });

  it('out of cash now sits at 0', () => {
    expect(
      waterfallOf(runs(2), [
        { label: 'Hires', runway: { status: 'out_of_cash_now', month: null, monthsFromNow: null } },
      ]).map((b) => b.text),
    ).toEqual(['2', '−2', '0']);
  });

  it('a step that changes nothing reads 0 and counts as up', () => {
    expect(waterfallOf(runs(5), [{ label: 'Caps', runway: runs(5) }])[1]).toEqual({
      label: 'Caps',
      from: 500,
      to: 500,
      kind: 'up',
      text: '0',
    });
  });
});
