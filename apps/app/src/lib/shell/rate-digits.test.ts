import { describe, expect, it } from 'vitest';
import { practiceRun } from '@stratiq/mock-run';
import { caseLines } from '@/app/(app)/lab/case-lines';
import { figureText } from '@/lib/home/figure-text';
import { DEFAULT_RATE_DIGITS, rateDigitsFrom } from './rate-digits';

describe('decimal places on growth rates (polish item 8)', () => {
  it('reads 1 to 4 from the cookie; anything else is the default, 2', () => {
    expect(rateDigitsFrom('3')).toBe(3);
    expect(rateDigitsFrom('4')).toBe(4);
    expect(DEFAULT_RATE_DIGITS).toBe(2);
    for (const bad of [undefined, '', '0', '5', '2.5', 'x']) expect(rateDigitsFrom(bad)).toBe(2);
  });

  it('only the writing changes: the saved rate keeps full precision', () => {
    const rate = { metric: 'growth_revenue_raw', value: 5_236, unit: 'ppm' as const };
    expect(figureText(rate, 1)).toBe('0.5%');
    expect(figureText(rate, 2)).toBe('0.52%');
    expect(figureText(rate, 4)).toBe('0.5236%');
  });

  it('the Decision Lab’s case lines follow the choice and the rules (ADR-0111)', () => {
    const [base, best, worst] = caseLines(practiceRun, 3);
    expect(base?.how).toBe('Your average monthly growth from the last 12 months, carried forward.');
    expect(base?.rates).toBe('Revenue +4.602% a month, costs +0.716%');
    expect(best?.how).toMatch(/last 6 complete months/);
    expect(worst?.rates).toMatch(
      /^Revenue −2\.551% a month, costs \+10\.471%, then \+10% from month 13 \(capped from \+10\.471%\)$/,
    );
  });
});
