// Forward projection: scenario growth rates + layered decisions → month-by-month cash.
import { SNAP } from './metrics';
import { projMonthLabel } from './format';

export type ScenarioId = 'base' | 'best' | 'worst' | 'custom';

export interface Scenario {
  id: ScenarioId;
  label: string;
  plain: string;
  revGrowth: number; // monthly
  spendGrowth: number; // monthly
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export const SCENARIOS: Record<Exclude<ScenarioId, 'custom'>, Scenario> = {
  base: {
    id: 'base',
    label: 'Expected',
    plain: 'Sales keep growing like the last 6 months; costs drift up slowly with no new hires.',
    revGrowth: r3(SNAP.revGrowth6),
    spendGrowth: 0.015,
  },
  best: {
    id: 'best',
    label: 'Strong',
    plain: 'The new sales motion works: growth speeds up and we hold costs flat-ish.',
    revGrowth: 0.07,
    spendGrowth: 0.01,
  },
  worst: {
    id: 'worst',
    label: 'Tough',
    plain: 'Growth stalls and costs keep creeping up: the year nothing goes our way.',
    revGrowth: 0.02,
    spendGrowth: 0.025,
  },
};

export type DecisionKind = 'hire' | 'raise' | 'churn' | 'deal' | 'cut' | 'price';

export interface Decision {
  kind: DecisionKind;
  enabled: boolean;
  amount: number; // hire: monthly cost per person; raise: one-time; churn/deal/cut: monthly; price: % uplift (0.08)
  count: number; // hires only
  start: number; // month index, 0 = Nov 2026
}

export interface ProjPoint {
  i: number;
  label: string;
  revenue: number;
  spend: number;
  netBurn: number;
  cash: number;
}

export const HORIZON = 30;
export const ENGINEER_COST = 12_500; // fully-loaded monthly cost (salary + taxes + benefits + laptop)

export function project(s: Pick<Scenario, 'revGrowth' | 'spendGrowth'>, decisions: Decision[] = [], horizon = HORIZON): ProjPoint[] {
  let cash = SNAP.cash;
  const out: ProjPoint[] = [];
  for (let i = 0; i < horizon; i++) {
    let revenue = SNAP.revenue * Math.pow(1 + s.revGrowth, i + 1);
    let spend = SNAP.spend * Math.pow(1 + s.spendGrowth, i + 1);
    let inflow = 0;
    for (const d of decisions) {
      if (!d.enabled || i < d.start) continue;
      switch (d.kind) {
        case 'hire': spend += d.amount * d.count; break;
        case 'cut': spend -= d.amount; break;
        case 'churn': revenue -= d.amount; break;
        case 'deal': revenue += d.amount; break;
        case 'price': revenue *= 1 + d.amount; break;
        case 'raise': if (i === d.start) inflow += d.amount; break;
      }
    }
    cash += revenue - spend + inflow;
    out.push({ i, label: projMonthLabel(i), revenue, spend, netBurn: spend - revenue, cash });
  }
  return out;
}

/** Months until cash hits zero, interpolated. Infinity if it never does within the horizon. */
export function runwayOf(points: ProjPoint[]): number {
  let prev = SNAP.cash;
  for (const p of points) {
    if (p.cash < 0) return p.i + prev / (prev - p.cash);
    prev = p.cash;
  }
  return Infinity;
}

export const breakEvenOf = (points: ProjPoint[]) => {
  const p = points.find((x) => x.revenue >= x.spend);
  return p ? p.i : Infinity;
};

export const lowestCashOf = (points: ProjPoint[]) => points.reduce((a, p) => (p.cash < a.cash ? p : a), points[0]);

export interface Outcome {
  points: ProjPoint[];
  runway: number;
  cashOutLabel: string | null;
  breakEven: number;
  breakEvenLabel: string | null;
  defaultAlive: boolean;
  lowest: ProjPoint;
}

export function outcome(s: Pick<Scenario, 'revGrowth' | 'spendGrowth'>, decisions: Decision[] = []): Outcome {
  const points = project(s, decisions);
  const runway = runwayOf(points);
  const breakEven = breakEvenOf(points);
  return {
    points,
    runway,
    cashOutLabel: isFinite(runway) ? projMonthLabel(Math.floor(runway), true) : null,
    breakEven,
    breakEvenLabel: isFinite(breakEven) ? projMonthLabel(breakEven, true) : null,
    // Default alive = we reach profit before the money runs out (not just "lots of runway").
    defaultAlive: isFinite(breakEven) && (!isFinite(runway) || breakEven < runway),
    lowest: lowestCashOf(points),
  };
}

/** Monthly revenue growth needed to never run out of money (Paul Graham's "default alive"). */
export function growthNeededToBeAlive(spendGrowth: number, decisions: Decision[] = []): number {
  let lo = 0, hi = 0.4;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    const runsOut = isFinite(runwayOf(project({ revGrowth: mid, spendGrowth }, decisions, 48)));
    if (runsOut) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * Runway waterfall: apply decisions one at a time, in order, and record each step's change in months.
 * Runway is capped at the horizon so "never runs out" still draws a finite bar.
 */
export function runwayWaterfall(s: Pick<Scenario, 'revGrowth' | 'spendGrowth'>, decisions: Decision[]) {
  const cap = (n: number) => (isFinite(n) ? Math.min(n, HORIZON) : HORIZON);
  const start = cap(runwayOf(project(s)));
  const steps: { decision: Decision; from: number; to: number }[] = [];
  let prev = start;
  for (let k = 0; k < decisions.length; k++) {
    const to = cap(runwayOf(project(s, decisions.slice(0, k + 1))));
    steps.push({ decision: decisions[k], from: prev, to });
    prev = to;
  }
  return { start, steps, end: prev };
}

export const hireDecision = (count: number, start = 1, amount = ENGINEER_COST): Decision => ({ kind: 'hire', enabled: true, amount, count, start });

export const BASE = outcome(SCENARIOS.base);
