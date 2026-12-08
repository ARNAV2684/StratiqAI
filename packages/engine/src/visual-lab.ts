/**
 * The redesign, step 8 (9 Dec 2026) · The figures behind the Visual Lab's six charts, "When to start raising" and
 * "customers to break even" (rules.md section 22).
 *
 * Worked out from a saved run's own rows when the page is drawn, the way `mrrChange` is: by the engine, never by a
 * screen. Nothing is saved, and no saved number changes. The forecast here is the forecast everywhere: the same
 * roll-forward, caps, starting month and "out of cash" rule. Pure: the same rows always give the same figures.
 */
import {
  computeForecast,
  MIN_FORECAST_MONTHS,
  rollForward,
  startingValues,
  type ForecastHistoryMonth,
  type ForecastInput,
  type ForecastMonth,
  type RatesFor,
} from './forecast';
import { mulDivFloor, mulDivRound, PPM, shareBp, sum } from './money';
import { addMonths, daysInMonth, monthOf } from './months';
import type { IsoDate, IsoMonth } from './types';

/** The 24 months at these rates, or null when there is no forecast (under 6 complete months) or no cash. */
function lineOf(input: ForecastInput): ((rates: RatesFor) => ForecastMonth[]) | null {
  const { history, asOf, availableCash } = input;
  const start = startingValues(history);
  if (history.length < MIN_FORECAST_MONTHS || start === null || availableCash <= 0) return null;
  const firstMonth = addMonths(history[history.length - 1]!.month, 1);
  return (rates) => rollForward(rates, start, firstMonth, asOf, availableCash);
}

/** The first forecast month that ends with no cash (1–24), or null when it lasts them all. */
const monthsToZero = (line: readonly ForecastMonth[]): number | null =>
  line.find((m) => m.endingCash <= 0)?.k ?? null;

// ── A thousand futures ──────────────────────────────────────────────────────────────────────────────────────

export const FUTURES = 1000;
/** How many of them are handed over line by line, to draw as threads. */
const THREADS = 36;
const SEED = 42;

/** A small seeded random (mulberry32): the thousand futures are the same on every visit. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Each month's change on the month before, revenue and cost together, where both can be measured. */
export function pairedChanges(history: readonly ForecastHistoryMonth[]): { revenue: number; cost: number }[] {
  const out: { revenue: number; cost: number }[] = [];
  for (let i = 1; i < history.length; i += 1) {
    const [before, now] = [history[i - 1]!, history[i]!];
    if (before.income > 0 && before.grossBurn > 0)
      out.push({
        revenue: mulDivRound(now.income - before.income, PPM, before.income),
        cost: mulDivRound(now.grossBurn - before.grossBurn, PPM, before.grossBurn),
      });
  }
  return out;
}

export interface FutureMonth {
  month: IsoMonth;
  /** Ending cash in cents, a tenth, a quarter, half, three quarters and nine tenths of the way up. */
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  /** How many of the futures run out of cash in this month. */
  runOut: number;
}

export interface Futures {
  count: number;
  /** The past months' changes they draw from. */
  changes: number;
  months: FutureMonth[];
  /** How many run out inside the 24 months, and how many last them all. */
  runOut: number;
  last: number;
  /** The month they most often run out in (the earlier one on a tie); null when none does. */
  mostOften: IsoMonth | null;
  /** The ending cash of the first few, month by month, to draw as threads. */
  threads: number[][];
}

/**
 * The company's own past months, replayed in a random order a thousand times. Each forecast month takes one past
 * month's changes in Income and Gross Burn, both from the same month so good and bad months stay paired, and
 * goes through the forecast's own roll-forward. Null with no forecast, no cash, or fewer than 2 changes to draw.
 */
export function thousandFutures(input: ForecastInput): Futures | null {
  const line = lineOf(input);
  const changes = pairedChanges(input.history);
  if (line === null || changes.length < 2) return null;
  const next = random(SEED);
  const pick: RatesFor = () => changes[Math.floor(next() * changes.length)]!;
  const lines = Array.from({ length: FUTURES }, () => line(pick));
  const outs = lines.map(monthsToZero);
  const at = (sorted: readonly number[], share: number) => sorted[Math.floor(share * sorted.length)]!;
  const months = lines[0]!.map(({ month, k }, i): FutureMonth => {
    const cash = lines.map((l) => l[i]!.endingCash).sort((a, b) => a - b);
    return {
      month,
      p10: at(cash, 0.1),
      p25: at(cash, 0.25),
      p50: at(cash, 0.5),
      p75: at(cash, 0.75),
      p90: at(cash, 0.9),
      runOut: outs.filter((o) => o === k).length,
    };
  });
  const last = outs.filter((o) => o === null).length;
  const top = Math.max(...months.map((m) => m.runOut));
  return {
    count: FUTURES,
    changes: changes.length,
    months,
    runOut: FUTURES - last,
    last,
    mostOften: top === 0 ? null : months.find((m) => m.runOut === top)!.month,
    threads: lines.slice(0, THREADS).map((l) => l.map((m) => m.endingCash)),
  };
}

// ── The runway map ──────────────────────────────────────────────────────────────────────────────────────────

/** The map runs from 0% to these, a month, in whole percents: money in across, money out up. */
export const MAP_REVENUE_PCT = 20;
export const MAP_COST_PCT = 16;
const PCT = 10_000; // 1% in ppm

export interface RunwayMap {
  /** `[money out %][money in %]`: months until the cash runs out, or null when it lasts all 24. */
  months: (number | null)[][];
  /** Where the company is: Base's growth, in ppm. */
  you: { revenue: number; cost: number };
  /** The least whole percent money in must grow a month, with spending on Base, to last all 24; null over 20%. */
  toLast: number | null;
}

export function runwayMap(input: ForecastInput): RunwayMap | null {
  const line = lineOf(input);
  const base = computeForecast(input).scenarios?.base.rates;
  if (line === null || !base) return null;
  const at = (revenue: number, cost: number) => monthsToZero(line(() => ({ revenue, cost })));
  const steps = (top: number) => Array.from({ length: top + 1 }, (_, i) => i);
  const across = steps(MAP_REVENUE_PCT);
  return {
    months: steps(MAP_COST_PCT).map((cost) => across.map((revenue) => at(revenue * PCT, cost * PCT))),
    you: { revenue: base.revenue.raw, cost: base.cost.raw },
    toLast: across.find((revenue) => at(revenue * PCT, base.cost.raw) === null) ?? null,
  };
}

// ── The burn multiple ───────────────────────────────────────────────────────────────────────────────────────

export type BurnZone = 'very_good' | 'good' | 'watch' | 'hot';

/** `x100`: the multiple in hundredths (85 = 0.85×). None when no cash was burned, or MRR didn't grow. */
export type BurnMultiple =
  | { status: 'multiple'; x100: number; zone: BurnZone }
  | { status: 'not_burning' }
  | { status: 'not_growing' };

const zoneOf = (x100: number): BurnZone =>
  x100 < 100 ? 'very_good' : x100 < 200 ? 'good' : x100 < 300 ? 'watch' : 'hot';

/** Net Cash Burn over some months ÷ the yearly revenue they added (net new MRR × 12: leavers are taken off). */
export function burnMultiple(
  netCashBurn: readonly number[],
  mrrBefore: number,
  mrrAfter: number,
): BurnMultiple {
  const burned = sum(netCashBurn);
  const added = (mrrAfter - mrrBefore) * 12;
  if (burned <= 0) return { status: 'not_burning' };
  if (added <= 0) return { status: 'not_growing' };
  const x100 = mulDivRound(burned, 100, added);
  return { status: 'multiple', x100, zone: zoneOf(x100) };
}

// ── The race to break-even ──────────────────────────────────────────────────────────────────────────────────

/** How much of a month's money out its money in pays for, in bp (10,000 = all of it). Null with no money out. */
export const revenueCover = (moneyIn: number, moneyOut: number): number | null =>
  moneyOut <= 0 ? null : shareBp(moneyIn, moneyOut);

/** The extra cash that would carry a case through all 24 months: how far below zero it dips. Null if it doesn't. */
export const cashToLast = (lowestBalance: number): number | null =>
  lowestBalance < 0 ? -lowestBalance : null;

// ── The burn clock ──────────────────────────────────────────────────────────────────────────────────────────

const DAY_SECONDS = 86_400;
const DAY_MINUTES = 1440;

export interface SpendingDay {
  /** An average day and hour of the month's spending, and what a day takes from the bank (0 or less: nothing). */
  perDay: number;
  perHour: number;
  fromBankPerDay: number;
  /** Who it went to, biggest first, as parts of one day; `name` is null for everyone else. */
  parts: { name: string | null; cents: number; minutes: number; fromPpm: number; toPpm: number }[];
}

/** One month's spending (Gross Burn) laid around an average day. An estimate: nobody is paid by the minute. */
export function spendingDay(
  month: IsoMonth,
  spent: number,
  netCashBurn: number,
  vendors: readonly { name: string; cents: number }[],
  named = 4,
): SpendingDay | null {
  const days = daysInMonth(month);
  const top = vendors
    .filter((v) => v.cents > 0)
    .sort((a, b) => b.cents - a.cents || (a.name < b.name ? -1 : 1))
    .slice(0, named);
  const rest = spent - sum(top.map((v) => v.cents));
  if (spent <= 0 || rest < 0) return null;
  const all = [...top, ...(rest > 0 ? [{ name: null, cents: rest }] : [])];
  let reached = 0;
  const parts = all.map(({ name, cents }) => {
    const fromPpm = mulDivRound(reached, PPM, spent);
    reached += cents;
    return {
      name,
      cents,
      minutes: mulDivRound(cents, DAY_MINUTES, spent),
      fromPpm,
      toPpm: mulDivRound(reached, PPM, spent),
    };
  });
  return {
    perDay: mulDivRound(spent, 1, days),
    perHour: mulDivRound(spent, 1, days * 24),
    fromBankPerDay: mulDivRound(netCashBurn, 1, days),
    parts,
  };
}

/** What has left the bank since midnight at that month's pace, in cents, rounded down. */
export const leftSinceMidnight = (month: IsoMonth, netCashBurn: number, seconds: number): number =>
  netCashBurn <= 0 ? 0 : mulDivFloor(netCashBurn, Math.floor(seconds), daysInMonth(month) * DAY_SECONDS);

// ── Customer layers ─────────────────────────────────────────────────────────────────────────────────────────

export interface CustomerMonth {
  /** The customer's ID, never the name: two customers can share a name. */
  customer: string;
  month: IsoMonth;
  mrr: number;
}

export interface CustomerLayer {
  /** The first of `months` these customers paid in; for the first month, "by then or earlier". */
  joined: IsoMonth;
  customers: string[];
  /** Those with no MRR in the last month. */
  left: string[];
  /** Their MRR in each of `months`, in cents. */
  mrr: number[];
}

/** MRR by the month each customer first paid, oldest first. A customer who leaves and returns keeps their layer. */
export function customerLayers(rows: readonly CustomerMonth[], months: readonly IsoMonth[]): CustomerLayer[] {
  const place = new Map(months.map((m, i) => [m, i]));
  const byCustomer = new Map<string, number[]>();
  for (const { customer, month, mrr } of rows) {
    const i = place.get(month);
    if (i === undefined || mrr <= 0) continue;
    const series = byCustomer.get(customer) ?? months.map(() => 0);
    series[i]! += mrr;
    byCustomer.set(customer, series);
  }
  const layers = months.map((joined): CustomerLayer => ({
    joined,
    customers: [],
    left: [],
    mrr: months.map(() => 0),
  }));
  for (const [customer, series] of byCustomer) {
    const layer = layers[series.findIndex((v) => v > 0)]!;
    layer.customers.push(customer);
    if (series[series.length - 1] === 0) layer.left.push(customer);
    series.forEach((v, i) => (layer.mrr[i]! += v));
  }
  return layers.filter((l) => l.customers.length > 0);
}

// ── When to start raising, and customers to break even ──────────────────────────────────────────────────────

/** A round usually takes three to six months from the first meeting to money in the bank: the longer end. */
export const RAISE_MONTHS = 6;

/** The month to start raising: six before the money runs out. `now` when that month is here or has gone. */
export function startRaising(runsOut: IsoMonth, asOf: IsoDate): { month: IsoMonth; now: boolean } {
  const month = addMonths(runsOut, -RAISE_MONTHS);
  return { month, now: month <= monthOf(asOf) };
}

/**
 * How many more customers at today's average MRR would cover a month's Net Cash Burn, rounded up. Null when the
 * company isn't burning cash, or has no customers to average.
 */
export function customersToBreakEven(netCashBurn: number, mrr: number, customers: number): number | null {
  if (netCashBurn <= 0 || mrr <= 0 || customers <= 0) return null;
  return -mulDivFloor(-netCashBurn, customers, mrr);
}
