import { describe, expect, it } from 'vitest';
import { HEALTH_GREEN_MONTHS, HEALTH_RED_MONTHS, healthBadge } from './health-badge';

const ahead = { revenueGrowth: 50_000, costGrowth: 20_000, cashFlowPositive: false };
const behind = { revenueGrowth: 10_000, costGrowth: 20_000, cashFlowPositive: false };

describe('healthBadge (the revenue vs spending rule)', () => {
  it('keeps the thresholds at 18 and 12 months', () => {
    expect([HEALTH_GREEN_MONTHS, HEALTH_RED_MONTHS]).toEqual([18, 12]);
  });

  it('revenue ahead: green from 18 months, when never out, or cash-flow positive', () => {
    expect(healthBadge({ ...ahead, runwayMonths: 18 })).toMatchObject({ tone: 'green', label: 'Healthy' });
    expect(healthBadge({ ...ahead, runwayMonths: null }).tone).toBe('green');
    expect(healthBadge({ ...ahead, runwayMonths: 5, cashFlowPositive: true }).tone).toBe('green');
  });

  it('revenue ahead: amber from 12 to under 18 months, red under 12', () => {
    expect(healthBadge({ ...ahead, runwayMonths: 17 })).toMatchObject({
      tone: 'amber',
      label: 'Not fast enough yet',
    });
    expect(healthBadge({ ...ahead, runwayMonths: 12 }).tone).toBe('amber');
    expect(healthBadge({ ...ahead, runwayMonths: 11 })).toMatchObject({ tone: 'red', label: 'Act now' });
  });

  it('spending as fast or faster: amber from 18 months or never out, red under 18', () => {
    expect(healthBadge({ ...behind, runwayMonths: null })).toMatchObject({
      tone: 'amber',
      label: 'Spending outpaces revenue',
    });
    expect(healthBadge({ ...behind, runwayMonths: 18 }).tone).toBe('amber');
    expect(healthBadge({ ...behind, runwayMonths: 17 })).toMatchObject({
      tone: 'red',
      label: 'Act now: spending outpaces revenue',
    });
    // Equal growth counts as spending keeping pace.
    expect(
      healthBadge({ revenueGrowth: 1, costGrowth: 1, runwayMonths: 30, cashFlowPositive: false }).tone,
    ).toBe('amber');
  });

  it('a cash-flow-positive case still shows amber when spending outpaces revenue', () => {
    expect(healthBadge({ ...behind, runwayMonths: null, cashFlowPositive: true }).tone).toBe('amber');
  });
});
