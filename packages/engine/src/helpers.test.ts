// S8.1.2 · Shared helpers: cents maths, rounding, full-month windows.
import { describe, expect, it } from 'vitest';
import { clamp, divRound, grow, meanRound, mulDivFloor, mulDivRound, shareBp } from './money';
import {
  addMonths,
  daysBetween,
  daysInMonth,
  lastDay,
  monthNumber,
  monthsApart,
  monthWindow,
} from './months';

describe('money', () => {
  it('rounds half away from zero', () => {
    expect(divRound(5, 2)).toBe(3);
    expect(divRound(-5, 2)).toBe(-3);
    expect(divRound(7, 3)).toBe(2);
    expect(divRound(-7, 3)).toBe(-2);
    expect(divRound(1_440_000, 12)).toBe(120_000); // a $14,400 annual plan is $1,200 a month
  });

  it('keeps exact results above 2^53', () => {
    // $50M a month times a million: far past what a floating-point number holds exactly.
    expect(mulDivRound(5_000_000_000, 1_000_003, 1_000_000)).toBe(5_000_015_000);
    expect(mulDivRound(9_007_199_254_740_991, 3, 3)).toBe(9_007_199_254_740_991);
  });

  it('rounds runway down, never up', () => {
    expect(mulDivFloor(73_646_149, 100, 7_521_571)).toBe(979); // 9.79 months, not 9.80
    expect(mulDivFloor(-7, 1, 2)).toBe(-4);
  });

  it('refuses fractions and division by zero', () => {
    expect(() => divRound(1.5, 2)).toThrow(/whole number/);
    expect(() => divRound(1, 0)).toThrow(/zero/);
  });

  it('grows by a rate in parts per million', () => {
    expect(grow(100_000, 200_000)).toBe(120_000);
    expect(grow(100_000, -100_000)).toBe(90_000);
    expect(grow(333, 5_236)).toBe(335);
  });

  it('averages, shares and clamps', () => {
    expect(meanRound([1, 2])).toBe(2);
    expect(meanRound([])).toBeNull();
    expect(shareBp(1, 3)).toBe(3333);
    expect(shareBp(1, 0)).toBeNull();
    expect(clamp(250_000, -200_000, 200_000)).toBe(200_000);
    expect(clamp(-250_000, -200_000, 200_000)).toBe(-200_000);
  });
});

describe('months', () => {
  it('does calendar maths without a clock', () => {
    expect(addMonths('2026-11', 2)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(monthsApart('2025-11', '2026-02')).toBe(3);
    expect(daysInMonth('2024-02')).toBe(29);
    expect(daysInMonth('2026-02')).toBe(28);
    expect(lastDay('2026-11')).toBe('2026-11-30');
    expect(daysBetween('2026-05-07', '2026-05-16')).toBe(9);
    expect(daysBetween('2026-07-06', '2026-07-18')).toBe(12);
    expect(monthNumber('2026-11')).toBe(202611);
  });

  it('counts only complete months: "this month isn\'t finished yet"', () => {
    const w = monthWindow('2024-11-01', '2026-11-19');
    expect(w.complete).toHaveLength(24);
    expect(w.complete[0]).toBe('2024-11');
    expect(w.last).toBe('2026-10');
    expect(w.current).toBe('2026-11');
    expect(w.firstForecast).toBe('2026-11');
  });

  it('treats the last day of a month as the month being complete', () => {
    const w = monthWindow('2024-11-01', '2026-04-30');
    expect(w.last).toBe('2026-04');
    expect(w.current).toBeNull();
    expect(w.firstForecast).toBe('2026-05');
  });

  it('does not count the month the data starts part-way through', () => {
    const w = monthWindow('2026-01-15', '2026-04-10');
    expect(w.complete).toEqual(['2026-02', '2026-03']);
  });

  it('copes with no complete month at all', () => {
    const w = monthWindow('2026-11-05', '2026-11-19');
    expect(w.complete).toEqual([]);
    expect(w.last).toBeNull();
    expect(w.firstForecast).toBe('2026-11');
  });
});
