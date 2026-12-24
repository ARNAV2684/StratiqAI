// The redesign, step 7 · The investor update: every sentence from saved rows, none when a row is missing. The
// expected words are written out by hand from a made-up month.
import { practiceRun, type ResultRow, type SavedRun, type Scenario } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { withSaved } from '@/lib/format/testing/with-saved';
import { emptyFacts } from '@/lib/run/company-run';
import { boardUpdate, emailText } from './update';

type Row = [string, string, number | null, ResultRow['unit']?, Scenario?, string?];
const run = (rows: Row[]): SavedRun => ({
  ...practiceRun,
  results: rows.map(([metric, period, value, unit = 'cents', scenario = '', label = '']) => ({
    metric,
    period,
    scenario,
    value,
    unit,
    label,
    sources: [],
  })),
  facts: emptyFacts(),
});

const GOOD: Row[] = [
  ['mrr', '2026-10', 4000000],
  ['mrr', '2026-11', 5000000],
  ['mrr', '2026-12', 9900000],
  ['mrr_growth', '2026-11', 2500, 'bp'],
  ['arr', '2026-11', 60000000],
  ['active_customers', '2026-10', 20, 'count'],
  ['active_customers', '2026-11', 25, 'count'],
  ['customer_churn_rate', '2026-11', 0, 'bp'],
  ['cash_month_end', '2026-11', 30000000],
  ['net_cash_burn', '2026-11', 4000000],
  ['gross_burn', '2026-10', 7000000],
  ['gross_burn', '2026-11', 9000000],
  ['new_mrr', '2026-11', 1000000],
  ['projected_runway_month', 'as-of', 202701, 'yyyymm', 'base'],
  ['projected_runway_months_from_now', 'as-of', 2, 'count', 'base'],
  ['forecast_ending_cash', '2026-12', 12000000, 'cents', 'base'],
  ['forecast_ending_cash', '2027-01', -500000, 'cents', 'base'],
  ['forecast_ending_cash', '2027-02', -900000, 'cents', 'base'],
  ['revenue_check_warn', '2026-11', 1, 'flag'],
  ['revenue_check_gap', '2026-11', 120000],
];

describe('boardUpdate', () => {
  const u = boardUpdate(run(GOOD), '2026-11')!;

  it('leads with the month’s MRR, as saved', () => {
    expect(u.headline).toBe('MRR grew 25.0% in November 2026, and nobody left.');
    expect(u.short).toBe(
      'We ended November 2026 with $300,000 in the bank. MRR was $50,000, up from $40,000 in October 2026. It cost $90,000 to run the company, against $70,000 in October 2026. If past growth continues, the money lasts 2 months, until January 2027.',
    );
    expect(u.well).toBe(
      'Paying customers went from 20 to 25. New customers added $10,000 of MRR. Nobody cancelled.',
    );
    expect(u.hard).toBe(
      'It cost more to run the company than in October 2026. We used $40,000 of cash in November 2026. 2 months isn’t long: slowing our spending or raising is the choice in front of us.',
    );
  });

  it('the numbers, each with the month before', () => {
    expect(u.numbers.map((n) => [n.label, n.value])).toEqual([
      ['MRR', '$50,000'],
      ['Paying customers', '25'],
      ['Cash in the bank', '$300,000'],
      ['Net Cash Burn', '$40,000'],
      ['ARR', '$600,000'],
      ['Runway', '2 months'],
    ]);
    expect(u.numbers[0]!.notes).toEqual(['November 2026', 'October 2026: $40,000']);
    expect(u.gap).toBe('$1,200');
  });

  it('the charts stop at the month: MRR at November, cash at the month it runs out', () => {
    expect(u.mrr.map((p) => p.month)).toEqual(['2026-10', '2026-11']);
    expect(u.cash!.points.map((p) => p.month)).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(u.cash!.out).toBe('2027-01');
  });

  it('a falling month never says nobody left, and names what was lost', () => {
    const bad = boardUpdate(
      run([
        ['mrr', '2026-10', 5000000],
        ['mrr', '2026-11', 4500000],
        ['mrr_growth', '2026-11', -1000, 'bp'],
        ['churned_mrr', '2026-11', 500000],
        ['customer_churn_rate', '2026-11', 500, 'bp'],
        ['active_customers', '2026-11', 19, 'count'],
      ]),
      '2026-11',
    )!;
    expect(bad.headline).toBe('MRR fell 10.0% in November 2026.');
    expect(bad.short).toBe('MRR was $45,000, down from $50,000 in October 2026.');
    expect(bad.hard).toBe('Cancellations took $5,000 of MRR in November 2026.');
    expect(bad.well).toBe('');
    expect(bad.cash).toBeNull();
    expect(bad.gap).toBeNull();
  });

  it('says nothing about a month or a runway the run doesn’t hold', () => {
    expect(boardUpdate(run([]), '2026-11')).toBeNull();
    const thin = boardUpdate(run([['cash_month_end', '2026-11', 30000000]]), '2026-11')!;
    expect(thin.headline).toBe('How November 2026 went');
    expect(thin.short).toBe('We ended November 2026 with $300,000 in the bank.');
    expect(JSON.stringify(thin)).not.toContain('—');
  });

  it('says when the forecast held our growth back (item 13 of the review of 23 Dec 2026)', () => {
    const rates = (used: number): Row[] => [
      ['growth_revenue_raw', 'as-of', 184_017, 'ppm', 'base'],
      ['growth_cost_raw', 'as-of', 7_157, 'ppm', 'base'],
      ['forecast_revenue_rate_used', '2026-12', used, 'ppm', 'base'],
    ];
    const averages = 'Revenue growth averages +18.40% a month against +0.72% for spending';
    const free = boardUpdate(run([...GOOD, ...rates(184_017)]), '2026-11')!.hard;
    expect(free).toContain(averages);
    expect(free).not.toContain('caps growth');
    const held = boardUpdate(run([...GOOD, ...rates(100_000)]), '2026-11')!.hard;
    expect(held).toContain(averages);
    expect(held).toContain('The forecast caps growth: revenue +10% a month (capped from +18.40%)');
  });

  it('says 24+ months for a company that turns cash-flow positive', () => {
    const above = {
      ...practiceRun,
      results: practiceRun.results.map((r) =>
        r.metric === 'forecast_ending_cash' ? { ...r, value: 50_000_000 } : r,
      ),
    };
    const lasting = boardUpdate(
      withSaved(
        {
          'projected_runway_status:runs_out|base': null,
          'projected_runway_status:cash_flow_positive|base': 1,
          'projected_runway_month|base': null,
          'projected_runway_months_from_now|base': null,
          'cash_flow_positive_month|base': 202708,
        },
        above,
      ),
      '2026-10',
    )!;
    expect(lasting.numbers.at(-1)).toEqual({
      label: 'Runway',
      value: '24+ months',
      notes: ['if past growth continues', 'cash-flow positive by August 2027'],
    });
    expect(lasting.short).toContain(
      'If past growth continues, the money lasts 24+ months: we turn cash-flow positive by August 2027.',
    );
    expect(lasting.cash!.out).toBeNull();
    expect(JSON.stringify(lasting)).not.toContain('—');
  });

  it('names the months and the month for a company that runs out', () => {
    // answer key: Base runs out in October 2027, 12 months from now.
    expect(boardUpdate(practiceRun, '2026-10')!.numbers.at(-1)).toEqual({
      label: 'Runway',
      value: '12 months',
      notes: ['if past growth continues', 'money runs out October 2027'],
    });
  });
});

it('the email leaves out a part with nothing in it, so no “add your ask here” is ever sent', () => {
  expect(
    emailText('Acme, November 2026 update', 'MRR grew.', [
      { title: 'The short version', lines: ['All good. '] },
      { title: 'Where you can help', lines: ['', ' '] },
      { title: 'The numbers', lines: ['MRR: $1', 'Cash: $2'] },
    ]),
  ).toBe(
    'Subject: Acme, November 2026 update\n\nMRR grew.\n\nThe short version\nAll good.\n\nThe numbers\nMRR: $1\nCash: $2',
  );
});
