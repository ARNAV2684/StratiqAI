/**
 * The "Revenue vs spending" health badge (Anshuman's rule, sent 6 Dec 2026: "Rule for Revenue vs Spend Growth
 * vs Runway"). Engine-owned: the screens and Nova only show and explain it. Pure, no I/O.
 *
 * Inputs, all from the engine's Base case:
 * - `revenueGrowth`: base-case monthly revenue growth (ppm, `growth_revenue_raw`);
 * - `costGrowth`: base-case monthly gross-burn growth (ppm, `growth_cost_raw`);
 * - `runwayMonths`: base-case projected runway in months (the first forecast month the ending cash is at or
 *   below zero), null when it never runs out in the forecast;
 * - `cashFlowPositive`: the Base case turns cash-flow positive before its ending cash reaches zero.
 *
 * Badge:
 * - revenue grows faster than spending: green "Healthy" when cash-flow positive, never out, or 18+ months;
 *   amber "Not fast enough yet" from 12 to under 18 months; red "Act now" under 12 months;
 * - otherwise (spending grows as fast or faster): amber "Spending outpaces revenue" when never out or 18+
 *   months; red "Act now: spending outpaces revenue" under 18 months.
 */

/** The thresholds, in months, in one place. */
export const HEALTH_GREEN_MONTHS = 18;
export const HEALTH_RED_MONTHS = 12;

export type HealthTone = 'green' | 'amber' | 'red';

export interface HealthBadgeInput {
  revenueGrowth: number;
  costGrowth: number;
  runwayMonths: number | null;
  cashFlowPositive: boolean;
}

export interface HealthBadge {
  tone: HealthTone;
  label: string;
  /** Revenue grows faster than spending. */
  revenueAhead: boolean;
}

export function healthBadge(input: HealthBadgeInput): HealthBadge {
  const { revenueGrowth, costGrowth, runwayMonths, cashFlowPositive } = input;
  if (revenueGrowth > costGrowth) {
    if (cashFlowPositive || runwayMonths === null || runwayMonths >= HEALTH_GREEN_MONTHS)
      return { tone: 'green', label: 'Healthy', revenueAhead: true };
    if (runwayMonths >= HEALTH_RED_MONTHS)
      return { tone: 'amber', label: 'Not fast enough yet', revenueAhead: true };
    return { tone: 'red', label: 'Act now', revenueAhead: true };
  }
  if (runwayMonths === null || runwayMonths >= HEALTH_GREEN_MONTHS)
    return { tone: 'amber', label: 'Spending outpaces revenue', revenueAhead: false };
  return { tone: 'red', label: 'Act now: spending outpaces revenue', revenueAhead: false };
}
