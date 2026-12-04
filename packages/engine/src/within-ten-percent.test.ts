// S12 chunk E · The track record's 10% rule, now one function shared with prediction vs outcome (S12.8.2).
import { describe, expect, it } from 'vitest';
import { withinTenPercent } from './index';

describe('within 10% of what happened (S8.8.1, rules.md 1)', () => {
  it('counts exactly 10% either way, and nothing past it', () => {
    expect(withinTenPercent(110_00, 100_00)).toBe(true);
    expect(withinTenPercent(90_00, 100_00)).toBe(true);
    expect(withinTenPercent(110_01, 100_00)).toBe(false);
    expect(withinTenPercent(89_99, 100_00)).toBe(false);
  });

  it('measures against the size of a negative actual (an overdrawn month)', () => {
    expect(withinTenPercent(-110_00, -100_00)).toBe(true);
    expect(withinTenPercent(-90_00, -100_00)).toBe(true);
    expect(withinTenPercent(-111_00, -100_00)).toBe(false);
    expect(withinTenPercent(10_00, -100_00)).toBe(false);
  });

  it('is exact at zero: only a call of zero is within 10% of zero', () => {
    expect(withinTenPercent(0, 0)).toBe(true);
    expect(withinTenPercent(1, 0)).toBe(false);
  });
});
