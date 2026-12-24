// S9 chunk C · Home's four cards (S9.2.2). Arnav's seam, 30 Nov 2026: "Cards match the saved numbers": for
// each range, every card shows exactly the run's saved figure; Compare puts the earlier saved figure beside it;
// no % unless saved. Expected values are the practice answer key's own figures (independent of the code).
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { withSaved } from '@/lib/format/testing/with-saved';
import type { View } from '@/lib/shell/date-range';
import { homeCards } from './cards';

// The practice run's data is as of 19 Nov 2026, so the last whole month is October 2026.
const card = (id: string, view: View = { range: '12m', compare: false }) => {
  const found = homeCards(practiceRun, view).find((c) => c.id === id);
  if (!found) throw new Error(`no ${id} card`);
  return found;
};

describe('the cash card', () => {
  // Arnav, 30 Nov 2026: "Cash today": the big number is Available Cash on the as-of date, as on the rest of Home.
  it('shows the saved Available Cash today, whatever the range', () => {
    for (const range of ['3m', '12m', 'all'] as const) {
      const c = card('cash', { range, compare: false });
      expect(c.main).toMatchObject({ metric: 'available_cash', period: 'as-of', value: 73_646_149 });
    }
    expect(card('cash').when).toBe('Today, Thu, 19 Nov 2026');
    expect(card('cash').technical).toBe('Available Cash');
  });

  it('on Last 6 months with Compare, puts April’s saved month-end cash (the period before) beside it', () => {
    const c = card('cash', { range: '6m', compare: true });
    expect(c.previous).toEqual({
      kind: 'figure',
      figure: {
        metric: 'cash_month_end',
        period: '2026-04',
        scenario: '',
        value: 124_266_691,
        unit: 'cents',
      },
    });
  });

  it('draws a small line of each month in the range, oldest first', () => {
    const c = card('cash', { range: '6m', compare: false });
    expect(c.series.map((f) => f.period)).toEqual([
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
    ]);
    expect(c.series[0]?.value).toBe(116_148_487);
    expect(c.series[5]?.value).toBe(79_340_259);
  });

  it('with Compare off, has nothing beside it', () => {
    expect(card('cash').previous).toBeNull();
  });
});

describe('the Net Cash Burn and MRR cards', () => {
  it('show the saved figures for October, and on Last 12 months compare with October 2025', () => {
    const burn = card('net_cash_burn', { range: '12m', compare: true });
    expect(burn.main.value).toBe(7_277_574);
    expect(burn.previous).toMatchObject({ kind: 'figure', figure: { period: '2025-10', value: 7_030_476 } });
    const mrr = card('mrr', { range: '12m', compare: true });
    expect(mrr.main.value).toBe(2_080_000);
    expect(mrr.previous).toMatchObject({ kind: 'figure', figure: { period: '2025-10', value: 1_610_000 } });
  });

  it('on Year to date, compare with the same months last year (Arnav: "Same months last year")', () => {
    const burn = card('net_cash_burn', { range: 'ytd', compare: true });
    expect(burn.series[0]?.period).toBe('2026-01');
    expect(burn.series).toHaveLength(10);
    expect(burn.previous).toMatchObject({ kind: 'figure', figure: { period: '2025-10', value: 7_030_476 } });
  });

  it('show the month they are for', () => {
    expect(card('net_cash_burn').when).toBe('October 2026');
  });

  it('on All (24 months) with Compare, say no earlier figure is saved: the run has none before November 2024', () => {
    for (const id of ['cash', 'net_cash_burn', 'mrr'])
      expect(card(id, { range: 'all', compare: true }).previous, id).toEqual({
        kind: 'none',
        note: 'No earlier figure saved',
      });
  });

  it('carry no % change, because the engine saves none for these cards', () => {
    for (const c of homeCards(practiceRun, { range: '6m', compare: true }))
      expect(c).not.toHaveProperty('change');
  });
});

describe('the runway card', () => {
  it('shows the saved projected runway (Base) with current runway beside it', () => {
    // Answer key (ADR-0111): Base runs out in October 2027, 12 months from now.
    const c = card('runway');
    expect(c.title).toBe('Runway if past growth continues');
    expect(c.status).toBe('runs_out');
    expect(c.main).toMatchObject({ metric: 'projected_runway_months_from_now', scenario: 'base', value: 12 });
    expect(c.positive).toBeUndefined();
    expect(c.runsOut).toMatchObject({ metric: 'projected_runway_month', value: 202_710 });
    expect(c.plain).toBe('On the Base case, the money runs out in October 2027.');
    expect(c.current).toMatchObject({ metric: 'current_runway_months', value: 979, unit: 'months_x100' });
    expect(c.series).toEqual([]);
  });

  it('says 24+ months, with the cash-flow-positive month, when Base turns positive', () => {
    const run = withSaved({
      'projected_runway_status:runs_out|base': null,
      'projected_runway_status:cash_flow_positive|base': 1,
      'projected_runway_month|base': null,
      'projected_runway_months_from_now|base': null,
      'cash_flow_positive_month|base': 202708,
    });
    const c = homeCards(run, { range: '12m', compare: false }).find((x) => x.id === 'runway')!;
    expect(c.main).toMatchObject({ metric: 'cash_flow_positive_month', value: 202_708 });
    expect(c.plain).toBe(
      'On the Base case, the money lasts 24+ months. You turn cash-flow positive by August 2027.',
    );
  });

  it('is the same on every range, since runway is saved only for today', () => {
    expect(card('runway', { range: '3m', compare: false }).main.value).toBe(12);
    expect(card('runway', { range: 'all', compare: false }).main.value).toBe(12);
  });

  it('with Compare on, says no earlier figure is saved (Arnav: "Say "no earlier figure"")', () => {
    expect(card('runway', { range: '6m', compare: true }).previous).toEqual({
      kind: 'none',
      note: 'No earlier figure saved',
    });
  });
});

// Arnav's seam, 30 Nov 2026: "Explain and Ask work": "show the maths" uses only saved figures; "Ask about this"
// opens Nova with a question about that number.
describe('explain and ask', () => {
  const cards = homeCards(practiceRun, { range: '12m', compare: false });

  it('every card has a plain sentence and its technical name', () => {
    for (const c of cards) {
      expect(c.plain, c.id).toMatch(/\w/);
      expect(c.technical, c.id).toMatch(/\w/);
    }
    expect(card('net_cash_burn').technical).toBe('Net Cash Burn');
    expect(card('mrr').technical).toBe('Monthly Recurring Revenue (MRR)');
  });

  it('"show the maths" for Net Cash Burn is October’s saved Cash Burn, Cash Revenue and Net Cash Burn', () => {
    const [block] = card('net_cash_burn').maths;
    expect(block?.formula).toBe('Net Cash Burn = Cash Burn − Cash Revenue');
    expect(block?.steps.map((s) => s.figure.value)).toEqual([9_395_439, 2_117_865, 7_277_574]);
  });

  it('"show the maths" for runway uses the saved cash, 6-month average burn and the month it runs out', () => {
    // answer key: forecast_ending_cash 2027-10 (Base), the first month at zero or below, and 12 months from now.
    const values = card('runway').maths.flatMap((b) => b.steps.map((s) => s.figure.value));
    expect(values).toEqual(expect.arrayContaining([73_646_149, 7_521_571, 979, 12, -5_434_010]));
  });

  it('every figure in every card’s maths is a saved row of the run, with the same value', () => {
    for (const c of cards)
      for (const block of c.maths)
        for (const step of block.steps) {
          const row = practiceRun.results.find(
            (r) =>
              r.metric === step.figure.metric &&
              r.period === step.figure.period &&
              r.scenario === step.figure.scenario,
          );
          expect(row, `${c.id}: ${step.label}`).toBeDefined();
          expect(step.figure.value, `${c.id}: ${step.label}`).toBe(row?.value);
        }
  });

  it('"Ask about this" carries a question naming the number and its month, and which run it is from', () => {
    const ask = card('net_cash_burn').ask;
    expect(ask.question).toBe('What’s behind our Net Cash Burn for October 2026?');
    expect(ask.about).toEqual({
      run_id: practiceRun.meta.run_id,
      metric: 'net_cash_burn',
      period: '2026-10',
      scenario: '',
    });
    expect(card('runway').ask.question).toBe('Why does our money run out in October 2027?');
  });

  it('"More details" opens the room behind each card', () => {
    expect(cards.map((c) => [c.id, c.more])).toEqual([
      ['cash', '/forecast'],
      ['runway', '/forecast'],
      ['net_cash_burn', '/forecast'],
      ['mrr', '/revenue'],
    ]);
  });
});

it('the four cards come in order: cash, runway, Net Cash Burn, MRR', () => {
  expect(homeCards(practiceRun, { range: '12m', compare: false }).map((c) => c.id)).toEqual([
    'cash',
    'runway',
    'net_cash_burn',
    'mrr',
  ]);
});
