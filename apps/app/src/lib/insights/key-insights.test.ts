// Polish item 11 · Key insights. Expected figures are the practice answer key's own (docs/data/answer-key.csv):
// available_cash as-of 73,646,149; current_runway_months 979; current_runway_average_net_cash_burn 7,521,571;
// projected_runway_month base 202710 and worst 202705; growth_revenue_raw base 46,021 ppm;
// growth_cost_raw base 7,157 ppm; mrr 2026-10 2,080,000 and 2026-11 1,720,000 (churned_mrr 360,000);
// top_customer_concentration 2026-11 2,035 bp; uncategorised_flag 2026-10 0. The two cancelled customers are
// the practice story's (Cobalt Security and Ion Analytics, docs/data/answer-key.md).
import { practiceRun, type ResultRow, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { withSaved } from '@/lib/format/testing/with-saved';
import { allInsights, keyInsights, pageInsights } from './key-insights';

/** The practice run with some saved rows' values changed (or added), for the other branches. */
function withRows(changes: Partial<ResultRow>[], run: SavedRun = practiceRun): SavedRun {
  const results = run.results.map((r) => {
    const c = changes.find(
      (x) => x.metric === r.metric && x.period === r.period && (x.scenario ?? '') === r.scenario,
    );
    return c ? { ...r, ...c } : r;
  });
  for (const c of changes)
    if (
      !results.some(
        (r) => r.metric === c.metric && r.period === c.period && r.scenario === (c.scenario ?? ''),
      )
    )
      results.push({ ...run.results[0]!, scenario: '', ...c } as ResultRow);
  return { ...run, results };
}

const find = (run: SavedRun, id: string) => allInsights(run).find((i) => i.id === id);

describe('Key insights on the practice company', () => {
  it('picks the three that matter most: MRR falling, then runway, then the growth trend', () => {
    expect(keyInsights(practiceRun).map((i) => [i.id, i.status])).toEqual([
      ['revenue', 'act'],
      ['runway', 'watch'],
      ['trend', 'watch'],
    ]);
  });

  it('says what happened to MRR, with the month, the customers and the next step', () => {
    const i = find(practiceRun, 'revenue')!;
    expect(i.headline).toBe('−$3,600 a month');
    expect(i.what).toBe(
      'MRR is $17,200 so far in November 2026, $3,600 (17.3%) less than in October 2026. Cobalt Security and Ion Analytics cancelled.',
    );
    expect(i.why).toContain('The month is still under way');
    expect(i.next).toBe('Talk to Cobalt Security and Ion Analytics before the next invoices go out.');
    expect(i.href).toBe('/revenue');
  });

  it('writes runway at today’s burn as saved (cut down, never rounded up), with both cases behind it', () => {
    const i = find(practiceRun, 'runway')!;
    expect(i.headline).toBe('9.79 months');
    expect(i.what).toBe(
      '$736,461 in the bank against an average Net Cash Burn of $75,216 a month over the last 6 complete months.',
    );
    expect(i.why).toBe(
      'If past growth continues, the money lasts 12 months, until October 2027. That depends on the trend holding: on the worst case the money runs out in May 2027. Raising money or cutting costs takes months, so the time to plan is now.',
    );
  });

  it('names the Base rates with the founder’s decimal places, today’s burn and how Base ends', () => {
    const t = find(practiceRun, 'trend')!;
    expect(t.headline).toBe('+4.60% vs +0.72%');
    expect(t.chip).toBe('Not fast enough yet');
    expect(allInsights(practiceRun, 3).find((i) => i.id === 'trend')!.what).toBe(
      'Revenue grows +4.602% a month vs spending +0.716%. You lose $72,776 a month today. Cash runs out in October 2027 on the base case.',
    );
  });

  it('leaves out what isn’t worth a look: concentration under 25%, books with no flag', () => {
    expect(find(practiceRun, 'concentration')).toBeUndefined();
    expect(find(practiceRun, 'books')).toBeUndefined();
  });

  it('gives each page its own insights', () => {
    expect(pageInsights(practiceRun, 'forecast').map((i) => i.id)).toEqual(['runway', 'trend']);
    expect(pageInsights(practiceRun, 'revenue').map((i) => i.id)).toEqual(['revenue']);
    expect(pageInsights(practiceRun, 'spending').map((i) => i.id)).toEqual(['trend', 'spending']);
  });

  it('gives the same list every time for the same run', () => {
    expect(allInsights(practiceRun)).toEqual(allInsights(practiceRun));
  });
});

describe('the rules behind each status', () => {
  it('runway under 6 months is "act now"; 12 months or more is healthy', () => {
    const short = withRows([{ metric: 'current_runway_months', period: 'as-of', value: 599 }]);
    expect(find(short, 'runway')!.status).toBe('act');
    const long = withRows([{ metric: 'current_runway_months', period: 'as-of', value: 1200 }]);
    expect(find(long, 'runway')!.status).toBe('healthy');
    expect(find(long, 'runway')!.next).toContain('Nothing to do now');
  });

  it('a company that isn’t burning cash is healthy, and says so instead of a runway', () => {
    const run = withRows([
      { metric: 'current_runway_average_net_cash_burn', period: 'as-of', value: -50_000 },
      { metric: 'current_runway_months', period: 'as-of', value: null, unit: 'unavailable' },
    ]);
    const i = find(run, 'runway')!;
    expect(i.status).toBe('healthy');
    expect(i.headline).toBe('Not burning cash');
    expect(i.what).toContain('You’re not burning cash right now.');
  });

  // Review fix 12 (6 Dec 2026): Anshuman's rule, through the engine's healthBadge.
  const runsOutIn = (months: number, cost?: number) =>
    withRows([
      { metric: 'projected_runway_status:cash_flow_positive', period: 'as-of', scenario: 'base', value: 0 },
      {
        metric: 'cash_flow_positive_month',
        period: 'as-of',
        scenario: 'base',
        value: null,
        unit: 'unavailable',
      },
      {
        metric: 'projected_runway_months_from_now',
        period: 'as-of',
        scenario: 'base',
        value: months,
        unit: 'count',
      },
      { metric: 'projected_runway_month', period: 'as-of', scenario: 'base', value: 202709, unit: 'yyyymm' },
      ...(cost === undefined
        ? []
        : [{ metric: 'growth_cost_raw', period: 'as-of', scenario: 'base' as const, value: cost }]),
    ]);
  const badge = (run: SavedRun) => {
    const i = find(run, 'trend')!;
    return [i.status, i.chip];
  };

  it('revenue ahead of spending: green from 18 months, amber 12 to 18, red under 12', () => {
    expect(badge(runsOutIn(18))).toEqual(['healthy', 'Healthy']);
    expect(badge(runsOutIn(15))).toEqual(['watch', 'Not fast enough yet']);
    expect(badge(runsOutIn(11))).toEqual(['act', 'Act now']);
    expect(find(runsOutIn(15), 'trend')!.what).toContain('Cash runs out in September 2027 on the base case.');
  });

  it('spending as fast or faster: amber when it lasts the forecast or 18+ months, red under 18, and points to Spending', () => {
    const lasting = withSaved({
      'projected_runway_status:runs_out|base': null,
      'projected_runway_status:cash_flow_positive|base': 1,
      'projected_runway_month|base': null,
      'projected_runway_months_from_now|base': null,
      'cash_flow_positive_month|base': 202708,
      'growth_cost_raw|base': 200_000,
    });
    expect(badge(lasting)).toEqual(['watch', 'Spending outpaces revenue']);
    expect(find(lasting, 'trend')!.href).toBe('/spending');
    expect(badge(runsOutIn(17, 200_000))).toEqual(['act', 'Act now: spending outpaces revenue']);
    expect(badge(runsOutIn(30, 200_000))).toEqual(['watch', 'Spending outpaces revenue']);
  });

  it('on its own page an insight links to the part of the page that answers it', () => {
    expect(find(practiceRun, 'spending')!.onPage).toEqual({
      anchor: 'top-vendors',
      label: 'See the vendors below',
    });
    expect(find(practiceRun, 'revenue')!.onPage!.anchor).toBe('revenue-movements');
  });

  it('shows concentration from 25% of MRR, and "act now" from 50%', () => {
    const watch = withRows([{ metric: 'top_customer_concentration', period: '2026-11', value: 2500 }]);
    expect(find(watch, 'concentration')!.status).toBe('watch');
    expect(find(watch, 'concentration')!.what).toBe(
      'Your biggest customer brings in 25.0% of your MRR (November 2026).',
    );
    const act = withRows([{ metric: 'top_customer_concentration', period: '2026-11', value: 5000 }]);
    expect(find(act, 'concentration')!.status).toBe('act');
  });

  it('flags books to tidy when the last month is flagged, with its saved share', () => {
    const run = withRows([{ metric: 'uncategorised_flag', period: '2026-10', value: 1 }]);
    expect(find(run, 'books')!.what).toBe(
      '5.6% of the transactions in October 2026 (full month) have no category.',
    );
  });

  it('a real company with no insight facts yet still gets runway and trend, and nothing breaks', () => {
    const run = { ...practiceRun, facts: { ...practiceRun.facts, insights: [] } };
    expect(allInsights(run).map((i) => i.id)).toEqual(['runway', 'trend']);
  });
});
