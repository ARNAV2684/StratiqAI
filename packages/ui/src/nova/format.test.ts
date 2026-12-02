// S11.8.5 (chunk H) · Runway is written as saved on every page, the way Nova says it (Arnav, 2 Dec 2026:
// "Pages say 9.79, like Nova"): two decimals, cut down and never rounded up (ADR-0042, docs/ai/checker.md),
// with no decimals for a whole number of months. Before, the pages rounded 9.79 up to "9.8 months".
import { describe, expect, it } from 'vitest';
import { monthsX100 } from './format';

describe('runway on the pages', () => {
  it('reads as saved, two decimals, the same as Nova', () => {
    expect(monthsX100(979)).toBe('9.79 months');
    expect(monthsX100(1306)).toBe('13.06 months');
    expect(monthsX100(1250)).toBe('12.50 months');
    expect(monthsX100(1300)).toBe('13 months');
    expect(monthsX100(100)).toBe('1 month');
    expect(monthsX100(5)).toBe('0.05 months');
  });

  it('never rounds up: a value not already cut down is cut down', () => {
    expect(monthsX100(979.9)).toBe('9.79 months');
    expect(monthsX100(999.99)).toBe('9.99 months');
  });

  it('shows a dash when nothing is saved', () => {
    expect(monthsX100(null)).toBe('—');
    expect(monthsX100(undefined)).toBe('—');
    expect(monthsX100(Number.NaN)).toBe('—');
  });
});
