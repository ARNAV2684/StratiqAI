// S9 chunk D · Cash Forecast's four burns (S9.3.1). Arnav's seam, 30 Nov 2026: "The four burns read right":
// Gross, Cash, Operating Net and Net Cash Burn each show their own saved figure, plain sentence and maths.
// Expected values are the practice answer key's own figures.
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import type { View } from '@/lib/shell/date-range';
import { burnCards } from './burns';

const view: View = { range: '6m', compare: true };
const burn = (id: string) => {
  const found = burnCards(practiceRun, view).find((c) => c.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};
const steps = (id: string) => burn(id).maths.flatMap((b) => b.steps.map((s) => s.figure.value));

describe('the four burns', () => {
  it('come in the vocabulary’s order with its names', () => {
    expect(burnCards(practiceRun, view).map((c) => c.technical)).toEqual([
      'Gross Burn',
      'Cash Burn',
      'Operating Net Burn',
      'Net Cash Burn',
    ]);
  });

  it('each shows its own saved figure for October, with April’s beside it', () => {
    expect(
      [burn('gross_burn'), burn('cash_burn'), burn('operating_net_burn'), burn('net_cash_burn')].map((c) => [
        c.main.value,
        c.previous?.kind === 'figure' ? c.previous.figure.value : null,
      ]),
    ).toEqual([
      [9_147_209, 8_907_886],
      [9_395_439, 8_858_816],
      [6_910_074, 6_206_418],
      [7_277_574, 6_590_118],
    ]);
  });

  it('each says in plain words what it counts (the vocabulary’s lines)', () => {
    expect(burn('gross_burn').plain).toMatch(/cost of goods sold plus operating expenses/);
    expect(burn('cash_burn').plain).toMatch(/All the money that left your bank accounts/);
    expect(burn('operating_net_burn').plain).toMatch(/financing and equipment purchases left out/);
    expect(burn('net_cash_burn').plain).toMatch(/the burn that runway uses/);
  });

  it('each shows its maths from saved figures only', () => {
    expect(steps('gross_burn')).toEqual([212_634, 8_934_575, 9_147_209]);
    expect(steps('cash_burn')).toEqual([9_027_939, 367_500, 0, 9_395_439]);
    expect(steps('operating_net_burn')).toEqual([9_027_939, 2_117_865, 6_910_074]);
    expect(steps('net_cash_burn')).toEqual([9_395_439, 2_117_865, 7_277_574]);
  });
});
