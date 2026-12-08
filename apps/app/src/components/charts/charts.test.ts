// The redesign, step 4: the charts' drawing rules. Expected values are worked out by hand.
import { describe, expect, it } from 'vitest';
import { fitBubbles } from './bubbles';
import { drawn, hundred } from './charts';
import { cashScale } from './forecast-chart';
import { monthMarks } from './month-marks';

describe('a hundred dots', () => {
  it('always add up to 100, the biggest leftovers rounded up', () => {
    expect(hundred([1, 1, 1])).toEqual([34, 33, 33]);
    expect(hundred([50, 50])).toEqual([50, 50]);
  });
  it('nothing spent: no dots', () => expect(hundred([0, 0])).toEqual([0, 0]));
});

describe('"everyone else"', () => {
  it('is drawn as what is left of the total, and not at all when nothing is', () => {
    const paid = { name: 'Payroll', cents: 60 };
    const rest = { name: 'Everyone else', cents: null };
    expect(drawn([paid, rest], 100).map((d) => d.size)).toEqual([60, 40]);
    expect(drawn([paid, rest], 60).map((d) => d.size)).toEqual([60]);
  });
});

describe('the cash chart’s scale', () => {
  it('goes a step below zero when the chosen case does', () => {
    expect(cashScale([1000], [500, -100]).min).toBeLessThan(0);
    expect(cashScale([1000], [500, 100]).min).toBe(0);
  });
  it('a case that shoots up can’t flatten the rest: at most about three times the cash held', () => {
    expect(cashScale([1000], [1_000_000]).max).toBeLessThanOrEqual(4000);
  });
});

describe('the months’ marks', () => {
  const path = [300, 90, 0, -50].map((cents) => ({ cents }));
  it('safe, under three months of runway, the month it is gone, and after', () => {
    expect(monthMarks(path, 100)).toEqual(['safe', 'tight', 'first', 'after']);
  });
  it('with no three-month line, nothing is tight', () => {
    expect(monthMarks(path, null)).toEqual(['safe', 'safe', 'first', 'after']);
  });
});

describe('the bubbles', () => {
  it('all fit the box and none overlap, for 39 customers on a wide screen and a phone', () => {
    const values = Array.from({ length: 39 }, (_, i) => [3500, 1800, 900][i % 3]!);
    for (const [w, h] of [
      [1000, 380],
      [300, 380],
    ] as const) {
      const placed = fitBubbles(values, w, h);
      expect(placed).toHaveLength(39);
      for (const [i, a] of placed.entries()) {
        expect(Math.abs(a.x) + a.r).toBeLessThanOrEqual(w / 2);
        for (const b of placed.slice(i + 1))
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
      }
    }
  });
});
