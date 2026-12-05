// Polish item 11 · Key insights. Expected figures are the practice answer key's own (docs/data/answer-key.csv):
// available_cash as-of 73,646,149; current_runway_months 979; current_runway_average_net_cash_burn 7,521,571;
// cash_flow_positive_month base 202710; projected_runway_month worst 202705; growth_revenue_raw base 184,017 ppm;
// growth_cost_raw base 41,446 ppm; mrr 2026-10 2,080,000 and 2026-11 1,720,000 (churned_mrr 360,000);
// top_customer_concentration 2026-11 2,035 bp; uncategorised_flag 2026-10 0. The two cancelled customers are
// the practice story's (Cobalt Security and Ion Analytics, docs/data/answer-key.md).
import { practiceRun, type ResultRow, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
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
      ['trend', 'healthy'],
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
      'If trends continue, the money never runs out: you turn cash-flow positive by October 2027. That depends on the trend holding: on the worst case the money runs out in May 2027. Raising money or cutting costs takes months, so the time to plan is now.',
    );
  });

  it('names the Base rates with the founder’s decimal places', () => {
    expect(find(practiceRun, 'trend')!.headline).toBe('Revenue +18.40% a month');
    expect(allInsights(practiceRun, 3).find((i) => i.id === 'trend')!.what).toBe(
      'Over your whole history, revenue grew +18.402% a month on average and spending +4.145% a month.',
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
    expect(i.headline).toBe('Cash-flow positive');
  });

  it('spending growing faster than revenue is "watch closely" and points to Spending', () => {
    const run = withRows([{ metric: 'growth_cost_raw', period: 'as-of', scenario: 'base', value: 200_000 }]);
    const i = find(run, 'trend')!;
    expect(i.status).toBe('watch');
    expect(i.title).toBe('Spending is growing faster than revenue');
    expect(i.href).toBe('/spending');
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
