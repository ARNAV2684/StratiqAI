/**
 * S8.8 · The facts the competitor-study screens need, worked out from numbers the core already has
 * (rules.md sections 15–17). Pure, like the rest of the engine; nothing here changes a number.
 */
import { changes, type DriverChange } from './drivers';
import type { PnlMonth } from './ledger';
import { mulDivRound } from './money';
import type { MrrPart, MrrSnapshot } from './mrr';
import type { IsoMonth } from './types';

/** One mover inside an insight: a vendor or customer whose figure changed. */
export interface Mover extends DriverChange {
  /** 1 for the largest change by size. */
  rank: number;
  /** The change over |the month before|, in bp; null when the month before is zero. */
  changeBp: number | null;
}

export type InsightArea = 'spending' | 'revenue';
export const INSIGHT_AREAS: readonly InsightArea[] = ['spending', 'revenue'];

/** An insight (rules.md section 15): an area's total against the month before, and its top movers. */
export interface Insight {
  area: InsightArea;
  period: IsoMonth;
  previousPeriod: IsoMonth;
  total: number;
  previousTotal: number;
  change: number;
  changeBp: number | null;
  /** The month is still under way (revenue only), so the insight may change. */
  inFlight: boolean;
  movers: Mover[];
}

export type Insights = Record<InsightArea, Insight | null>;

/** How many movers an insight names. */
const TOP_MOVERS = 4;
const NO_VENDOR = 'none';

/** A change as a share of the month before, in bp; null when the month before is zero. */
export const shareBp = (change: number, before: number): number | null =>
  before === 0 ? null : mulDivRound(change, 10_000, Math.abs(before));

const vendorParts = (p: PnlMonth): MrrPart[] =>
  p.byVendor
    .filter((v) => v.counterparty_id !== null)
    .map((v) => ({ id: v.counterparty_id!, name: v.name, value: v.value, sources: v.sources }));

function insight(
  area: InsightArea,
  period: IsoMonth,
  previousPeriod: IsoMonth,
  total: number,
  previousTotal: number,
  moved: DriverChange[],
  inFlight: boolean,
): Insight {
  return {
    area,
    period,
    previousPeriod,
    total,
    previousTotal,
    change: total - previousTotal,
    changeBp: shareBp(total - previousTotal, previousTotal),
    inFlight,
    movers: moved
      .slice(0, TOP_MOVERS)
      .map((m, i) => ({ ...m, rank: i + 1, changeBp: shareBp(m.change, m.previous) })),
  };
}

/** S8.8.4 · Spending: the last complete month against the one before. Revenue: the month under way, if any. */
export function computeInsights(
  complete: readonly IsoMonth[],
  current: IsoMonth | null,
  pnl: Record<IsoMonth, PnlMonth>,
  mrr: Record<IsoMonth, MrrSnapshot>,
): Insights {
  const last = complete.at(-1);
  const before = complete.at(-2);
  const spending =
    last !== undefined && before !== undefined
      ? insight(
          'spending',
          last,
          before,
          pnl[last]!.grossBurn.value,
          pnl[before]!.grossBurn.value,
          changes(vendorParts(pnl[before]!), vendorParts(pnl[last]!)).filter((m) => m.id !== NO_VENDOR),
          false,
        )
      : null;
  const [period, previous] = current !== null && last !== undefined ? [current, last] : [last, before];
  const revenue =
    period !== undefined && previous !== undefined
      ? insight(
          'revenue',
          period,
          previous,
          mrr[period]!.total,
          mrr[previous]!.total,
          changes(mrr[previous]!.byCustomer, mrr[period]!.byCustomer),
          period === current,
        )
      : null;
  return { spending, revenue };
}
