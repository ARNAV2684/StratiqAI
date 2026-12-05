// Polish item 5 (Anshuman's review, agreed 2 Dec 2026): each case's own assumption and the rates it uses,
// read from the practice run (the answer key). Expected lines are written out by hand.
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { caseAssumption, caseRates, signedRate } from './case-assumption';

describe('each case’s assumption in “Show the math”', () => {
  it('Base is the whole-history trend (ADR-0101), with its rates', () => {
    expect(caseAssumption(practiceRun, 'base')).toBe(
      'Base, the current trend: the average monthly revenue growth and burn growth over your whole history',
    );
    expect(caseRates(practiceRun, 'base')).toBe('Revenue +18.40% a month, burn +4.14% a month');
  });

  it('Worst and Best name the month each rate came from', () => {
    expect(caseAssumption(practiceRun, 'worst')).toBe(
      'Worst: the lowest monthly revenue growth (May 2026) and the highest monthly burn growth (May 2026) of the last 6 complete months',
    );
    expect(caseRates(practiceRun, 'worst')).toBe('Revenue −2.55% a month, burn +10.47% a month');
    // Best's best revenue month was slower than Base's whole-history rate, so it holds Base's (set_to_base).
    expect(caseAssumption(practiceRun, 'best')).toBe(
      'Best: the highest monthly revenue growth (Base’s rate: no month of the last 6 was better than Base) and the lowest monthly burn growth (August 2026) of the last 6 complete months',
    );
    expect(caseRates(practiceRun, 'best')).toBe('Revenue +18.40% a month, burn −9.40% a month');
  });

  it('says when Worst or Best took Base’s rate, and why', () => {
    const run: SavedRun = {
      ...practiceRun,
      results: [
        ...practiceRun.results.filter((r) => !r.metric.startsWith('growth_revenue_month')),
        {
          metric: 'growth_revenue_bound:range_unavailable',
          period: 'as-of',
          scenario: 'worst',
          value: 1,
          unit: 'flag',
          sources: [],
          label: '',
        },
      ],
    };
    expect(caseAssumption(run, 'worst')).toContain(
      'lowest monthly revenue growth (Base’s rate: fewer than 2 months to compare)',
    );
    expect(caseAssumption(run, 'best')).toContain(
      'highest monthly revenue growth (Base’s rate: no month of the last 6 was better than Base)',
    );
  });

  it('writes a rate with its sign, to the decimals asked', () => {
    expect(signedRate(5_236)).toBe('+0.52%');
    expect(signedRate(5_236, 3)).toBe('+0.524%');
    expect(signedRate(-13_306)).toBe('−1.33%');
    expect(signedRate(0)).toBe('0.00%');
    expect(signedRate(null)).toBe('—');
  });
});
