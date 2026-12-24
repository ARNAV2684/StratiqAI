/**
 * Runway and the 24-month forecast (S8.3; rules.md sections 10 and 11).
 *
 * Pure and derived: it reads no rows, only the monthly figures the core has already worked out
 * (Income, Gross Burn, Cash Revenue, Cash Burn, financing outflows) and cash on the as-of date.
 */
import { clamp, grow, meanRound, mulDivFloor, mulDivRound, PPM } from './money';
import { addMonths, dayOf, daysInMonth, monthOf } from './months';
import type { IsoDate, IsoMonth } from './types';

/** One complete month of history, in cents. */
export interface ForecastHistoryMonth {
  month: IsoMonth;
  /** Accrual Income (rules.md section 3): feeds the revenue growth rates. */
  income: number;
  /** Accrual Gross Burn (section 4): feeds the cost growth rates. */
  grossBurn: number;
  /** Cash Revenue (section 4): feeds the starting value R0 and Net Cash Burn. */
  cashRevenue: number;
  /** Cash Burn (section 4): feeds the starting value O0 and Net Cash Burn. */
  cashBurn: number;
  /** Financing outflows (section 4): part of Cash Burn, reported as "financing in the baseline". */
  financingOutflows: number;
}

export interface ForecastInput {
  asOf: IsoDate;
  /** Available Cash on the as-of date (rules.md section 2). */
  availableCash: number;
  /** The complete months, oldest first. */
  history: readonly ForecastHistoryMonth[];
}

/** Current runway (rules.md section 10). */
export interface CurrentRunway {
  /**
   * `runway`: a figure; `not_burning`: the average Net Cash Burn is zero or below, so no figure;
   * `unavailable`: no complete month yet.
   */
  status: 'runway' | 'not_burning' | 'unavailable';
  /** Mean monthly Net Cash Burn of the months used, in cents; null with no complete month. */
  averageNetCashBurn: number | null;
  /** How many complete months the average used (at most 6). */
  monthsUsed: number;
  /** Months × 100, rounded down (so 9.79 months is 979); zero when cash is zero or below. */
  monthsX100: number | null;
  /** Fewer than 6 complete months: still shown, with a lower-confidence warning (L14). */
  lowerConfidence: boolean;
}

/** A growth window: the 3 or 6 latest complete months, the last 12 changes (Base), or all (rules.md section 11). */
export type GrowthWindow = '3m' | '6m' | 'last12' | 'full';
export const GROWTH_WINDOWS: readonly GrowthWindow[] = ['3m', '6m', 'last12', 'full'];

/** The mean month-over-month rate of each window in ppm; null when the window has no usable change. */
export type WindowRates = Record<GrowthWindow, number | null>;

export type ScenarioName = 'base' | 'best' | 'worst';
export const SCENARIOS: readonly ScenarioName[] = ['base', 'best', 'worst'];

/** Why Worst or Best took Base's rate instead of a month's (Cash-Flow Projection Logic Spec, section 8). */
export type ScenarioBound = 'range_unavailable' | 'set_to_base';

/** The rate a scenario takes, before the caps, and where it came from (ADR-0054). */
export interface ScenarioRate {
  /** In ppm. 0 when no window gave a rate. */
  raw: number;
  /** The window that gave it; null when none did. Worst and Best from a month: `6m`. */
  window: GrowthWindow | null;
  /** Worst and Best: the month whose change on the month before gave the rate; null otherwise. */
  month: IsoMonth | null;
  /**
   * Worst and Best only: `range_unavailable` when the last 6 months hold fewer than 2 usable changes,
   * `set_to_base` when the month's rate fell on the wrong side of Base. Either way Base's rate is used.
   */
  bound: ScenarioBound | null;
  /** No window gave a rate, so 0% is used: flagged. */
  unavailable: boolean;
  /** The raw rate is beyond 20% either way (ADR-0101; Spec sections 3 and 8): the cap will hold it. */
  overCap: boolean;
}

/** The rate one forecast month used, for revenue or for cost. */
export interface MonthRate {
  /** The scenario's rate before the cap, in ppm. */
  raw: number;
  /** 200,000 ppm (20%) for months 1–12, 100,000 (10%) for months 13–24. */
  cap: number;
  /** The raw rate held between −cap and +cap. */
  used: number;
  capped: boolean;
}

/** One forecast month `k` (month `L + k`), in cents. */
export interface ForecastMonth {
  k: number;
  month: IsoMonth;
  /** R(k): projected Cash Revenue, a full-month figure. */
  cashRevenue: number;
  /** O(k): projected Cash Burn, a full-month figure. */
  cashBurn: number;
  /** Hire lines' cost this month (Custom only, S8.8.7): never grown or capped. Zero otherwise. */
  hireCost: number;
  /** N(k) = O(k) + hire cost − R(k), a full-month figure. */
  netBurn: number;
  /** What is taken from cash: N(k), or for the month already under way only its days left. */
  cashOut: number;
  /** E(k) = E(k−1) − cashOut, from Available Cash on the as-of date. */
  endingCash: number;
  revenueRate: MonthRate;
  costRate: MonthRate;
  /** `standard` for months 1–12, `lower` for months 13–24. */
  confidence: 'standard' | 'lower';
}

/** What a scenario's forecast stands on, for its confidence label (rules.md section 11). */
export interface ForecastConfidence {
  /** How many complete months of history were used. */
  historyMonths: number;
  /** Any month's revenue or cost rate was held at a cap. */
  anyRateCapped: boolean;
  /** Financing payments inside the starting Cash Burn, per month (zero when there are none). */
  financingPerMonth: number;
}

/**
 * Projected runway, the headline (ADR-0053: zero exactly counts as out of cash). `cash_flow_positive`: cash
 * never reaches zero and net burn turns negative (ADR-0101, Spec section 5); its month is the scenario's
 * `cashFlowPositiveMonth`.
 */
export interface ProjectedRunway {
  status: 'runs_out' | 'cash_flow_positive' | 'more_than_24_months' | 'out_of_cash_now';
  /** The first forecast month whose ending cash is zero or below; null unless it runs out. */
  month: IsoMonth | null;
  /** `k` of that month; null unless it runs out. */
  monthsFromNow: number | null;
}

export interface Scenario {
  name: ScenarioName;
  rates: { revenue: ScenarioRate; cost: ScenarioRate };
  /** The 24 forecast months. */
  months: ForecastMonth[];
  projectedRunway: ProjectedRunway;
  /** The lowest ending cash over the 24 months, and the first month it is reached. */
  lowestBalance: { cents: number; month: IsoMonth };
  /** The first forecast month with a negative net burn (more coming in than going out); null if none. */
  cashFlowPositiveMonth: IsoMonth | null;
  confidence: ForecastConfidence;
}

/** The starting values: the last complete month (ADR-0101 D2, Spec section 4). */
export interface ForecastStart {
  monthsUsed: number;
  /** R0, in cents. */
  cashRevenue: number;
  /** O0, in cents. */
  cashBurn: number;
  /** The financing payments inside O0, per month ("financing in the baseline"). */
  financingPerMonth: number;
}

export interface ForecastRun {
  /** `insufficient_data` under 6 complete months: no forecast at all (ADR-0101, Spec section 3). */
  status: 'ready' | 'insufficient_data';
  currentRunway: CurrentRunway;
  /** How many complete months of history the run had. */
  historyMonths: number;
  /** Revenue growth from Income, cost growth from Gross Burn. */
  windows: { revenue: WindowRates; cost: WindowRates };
  /** How many changes Base's window holds, skipped ones included: 12, or fewer under 13 months. Null with no forecast. */
  baseChanges: number | null;
  /** Null with `insufficient_data`. */
  start: ForecastStart | null;
  /** Null with `insufficient_data`. */
  scenarios: Record<ScenarioName, Scenario> | null;
}

/** Current runway averages the Net Cash Burn of this many latest complete months. */
const RUNWAY_MONTHS = 6;
/** Fewer complete months than this: current runway carries a lower-confidence warning (L14). */
export const SHORT_HISTORY_MONTHS = 6;
/** Fewer complete months than this: no forecast (ADR-0101, Spec section 3). */
export const MIN_FORECAST_MONTHS = 6;
/** The starting values are the last complete month (ADR-0101 D2). */
const START_MONTHS = 1;
export const FORECAST_MONTHS = 24;
/** Months 1–12 are the first year: the higher cap, and standard confidence. */
export const FIRST_YEAR_MONTHS = 12;
/** Growth caps (OQ9): 20% a month for months 1–12, 10% for months 13–24, in ppm. */
const CAP_FIRST_YEAR_PPM = 200_000;
const CAP_SECOND_YEAR_PPM = 100_000;
/** The cap of forecast month k: the first-year cap in months 1–12, the second-year cap after. */
type CapFor = (k: number) => number;
const capsOf =
  (firstYear: number, secondYear: number): CapFor =>
  (k) =>
    k <= FIRST_YEAR_MONTHS ? firstYear : secondYear;
/** Base, Best and Worst always use the standard caps. */
const capFor: CapFor = capsOf(CAP_FIRST_YEAR_PPM, CAP_SECOND_YEAR_PPM);
/** A raw rate beyond this either way is flagged over the cap (ADR-0101). */
const overCap = (raw: number): boolean => Math.abs(raw) > CAP_FIRST_YEAR_PPM;
/** Base's growth is the mean of this many latest month-over-month changes (ADR-0111). */
const BASE_CHANGES = 12;
/** The changes Base's window holds, skipped ones included: every one there is under 13 complete months. */
const baseChangesOf = (historyMonths: number): number => Math.min(BASE_CHANGES, historyMonths - 1);
/** The latest complete months each window holds, and how many it needs. */
const WINDOWS: Record<GrowthWindow, { months: number; needs: number }> = {
  '3m': { months: 3, needs: 3 },
  '6m': { months: 6, needs: 6 },
  last12: { months: BASE_CHANGES + 1, needs: 2 },
  full: { months: Infinity, needs: 2 },
};

function monthRate(raw: number, k: number, caps: CapFor = capFor): MonthRate {
  const cap = caps(k);
  // `+ 0` turns a minus zero (a 0% cap on a falling rate) into zero; every other value is unchanged.
  const used = clamp(raw, -cap, cap) + 0;
  return { raw, cap, used, capped: used !== raw };
}

function currentRunway(availableCash: number, history: readonly ForecastHistoryMonth[]): CurrentRunway {
  const used = history.slice(-RUNWAY_MONTHS);
  const average = meanRound(used.map((m) => m.cashBurn - m.cashRevenue));
  const lowerConfidence = used.length < SHORT_HISTORY_MONTHS;
  if (average === null)
    return {
      status: 'unavailable',
      averageNetCashBurn: null,
      monthsUsed: 0,
      monthsX100: null,
      lowerConfidence,
    };
  if (average <= 0)
    return {
      status: 'not_burning',
      averageNetCashBurn: average,
      monthsUsed: used.length,
      monthsX100: null,
      lowerConfidence,
    };
  return {
    status: 'runway',
    averageNetCashBurn: average,
    monthsUsed: used.length,
    monthsX100: availableCash <= 0 ? 0 : mulDivFloor(availableCash, 100, average),
    lowerConfidence,
  };
}

/** The window's mean month-over-month rate (ppm), or null when it is too short or has no usable change. */
function windowRate(figures: readonly number[], window: GrowthWindow): number | null {
  const { months, needs } = WINDOWS[window];
  if (figures.length < needs) return null;
  const used = figures.slice(-months);
  const rates: number[] = [];
  for (let i = 1; i < used.length; i += 1) {
    const earlier = used[i - 1]!;
    if (earlier > 0) rates.push(mulDivRound(used[i]! - earlier, PPM, earlier));
  }
  return meanRound(rates);
}

function windowRates(figures: readonly number[]): WindowRates {
  return {
    '3m': windowRate(figures, '3m'),
    '6m': windowRate(figures, '6m'),
    last12: windowRate(figures, 'last12'),
    full: windowRate(figures, 'full'),
  };
}

const rateFrom = (rates: WindowRates, window: GrowthWindow | null): ScenarioRate => {
  const raw = window === null ? null : rates[window];
  return raw === null || window === null
    ? { raw: 0, window: null, month: null, bound: null, unavailable: true, overCap: false }
    : { raw, window, month: null, bound: null, unavailable: false, overCap: overCap(raw) };
};

/** Worst and Best look at the changes of this many latest complete months (Spec section 8). */
const SCENARIO_MONTHS = 6;

/** One month's change on the month before, in ppm. */
export interface MonthChange {
  month: IsoMonth;
  rate: number;
}

/**
 * The month-over-month changes of the 6 latest complete months, each against the month before it
 * (so 5 changes with exactly 6 months of history). A change whose earlier month is zero or below is
 * skipped, as in the windows.
 */
function scenarioChanges(
  history: readonly ForecastHistoryMonth[],
  figure: (m: ForecastHistoryMonth) => number,
): MonthChange[] {
  const out: MonthChange[] = [];
  for (let i = Math.max(1, history.length - SCENARIO_MONTHS); i < history.length; i += 1) {
    const earlier = figure(history[i - 1]!);
    if (earlier > 0)
      out.push({ month: history[i]!.month, rate: mulDivRound(figure(history[i]!) - earlier, PPM, earlier) });
  }
  return out;
}

/** The highest or lowest change; on a tie the earlier month is recorded. */
function extreme(changes: readonly MonthChange[], want: 'highest' | 'lowest'): MonthChange {
  let chosen = changes[0]!;
  for (const c of changes) if (want === 'highest' ? c.rate > chosen.rate : c.rate < chosen.rate) chosen = c;
  return chosen;
}

/**
 * Worst or Best for one series (Spec section 8, agreed with Anshuman 2 Dec 2026): the lowest or highest
 * single month's change in the last 6 months. Fewer than 2 usable changes: Base's rate, flagged
 * `range_unavailable`. A month on the wrong side of Base (Worst above it, Best below it): Base's rate,
 * flagged `set_to_base`.
 */
function boundRate(
  changes: readonly MonthChange[],
  base: ScenarioRate,
  want: 'highest' | 'lowest',
): ScenarioRate {
  if (changes.length < 2) return { ...base, month: null, bound: 'range_unavailable' };
  const pick = extreme(changes, want);
  const wrongSide = want === 'highest' ? pick.rate < base.raw : pick.rate > base.raw;
  if (wrongSide) return { ...base, month: null, bound: 'set_to_base' };
  return {
    raw: pick.rate,
    window: '6m',
    month: pick.month,
    bound: null,
    unavailable: false,
    overCap: overCap(pick.rate),
  };
}

/** Base: the last 12 changes, for revenue and for cost (ADR-0111). */
function baseRates(revenue: WindowRates, cost: WindowRates): Scenario['rates'] {
  return { revenue: rateFrom(revenue, 'last12'), cost: rateFrom(cost, 'last12') };
}

function scenarioRates(
  name: ScenarioName,
  windows: ForecastRun['windows'],
  history: readonly ForecastHistoryMonth[],
): Scenario['rates'] {
  const base = baseRates(windows.revenue, windows.cost);
  if (name === 'base') return base;
  const best = name === 'best';
  return {
    revenue: boundRate(
      scenarioChanges(history, (m) => m.income),
      base.revenue,
      best ? 'highest' : 'lowest',
    ),
    cost: boundRate(
      scenarioChanges(history, (m) => m.grossBurn),
      base.cost,
      best ? 'lowest' : 'highest',
    ),
  };
}

export function startingValues(history: readonly ForecastHistoryMonth[]): ForecastStart | null {
  const used = history.slice(-START_MONTHS);
  if (used.length === 0) return null;
  return {
    monthsUsed: used.length,
    cashRevenue: meanRound(used.map((m) => m.cashRevenue))!,
    cashBurn: meanRound(used.map((m) => m.cashBurn))!,
    financingPerMonth: meanRound(used.map((m) => m.financingOutflows))!,
  };
}

/** The growth a forecast month is asked to use, in ppm, before the caps: the same every month for a scenario. */
export type RatesFor = (k: number) => { revenue: number; cost: number };
const steady =
  (rates: Scenario['rates']): RatesFor =>
  () => ({ revenue: rates.revenue.raw, cost: rates.cost.raw });

/**
 * The roll-forward, the one every forecast line uses. When the as-of date falls inside the first forecast month, only
 * the days left in it are taken from cash; R(1) and O(1) stay full-month figures.
 */
export function rollForward(
  ratesFor: RatesFor,
  start: ForecastStart,
  firstMonth: IsoMonth,
  asOf: IsoDate,
  availableCash: number,
  hireCostIn: (month: IsoMonth) => number = () => 0,
  caps: CapFor = capFor,
): ForecastMonth[] {
  const days = daysInMonth(firstMonth);
  const daysLeft = monthOf(asOf) === firstMonth ? days - dayOf(asOf) : days;
  const months: ForecastMonth[] = [];
  let revenue = start.cashRevenue;
  let cost = start.cashBurn;
  let cash = availableCash;
  for (let k = 1; k <= FORECAST_MONTHS; k += 1) {
    const rates = ratesFor(k);
    const revenueRate = monthRate(rates.revenue, k, caps);
    const costRate = monthRate(rates.cost, k, caps);
    revenue = grow(revenue, revenueRate.used);
    cost = grow(cost, costRate.used);
    const month = addMonths(firstMonth, k - 1);
    const hireCost = hireCostIn(month);
    const netBurn = cost + hireCost - revenue;
    const cashOut = k === 1 ? mulDivRound(netBurn, daysLeft, days) : netBurn;
    cash -= cashOut;
    months.push({
      k,
      month,
      cashRevenue: revenue,
      cashBurn: cost,
      hireCost,
      netBurn,
      cashOut,
      endingCash: cash,
      revenueRate,
      costRate,
      confidence: k > FIRST_YEAR_MONTHS ? 'lower' : 'standard',
    });
  }
  return months;
}

/** The first status that fits: out of cash now, runs out, cash-flow positive, more than 24 months. */
function projectedRunway(months: readonly ForecastMonth[], availableCash: number): ProjectedRunway {
  if (availableCash <= 0) return { status: 'out_of_cash_now', month: null, monthsFromNow: null };
  const out = months.find((m) => m.endingCash <= 0);
  if (out) return { status: 'runs_out', month: out.month, monthsFromNow: out.k };
  if (months.some((m) => m.netBurn < 0))
    return { status: 'cash_flow_positive', month: null, monthsFromNow: null };
  return { status: 'more_than_24_months', month: null, monthsFromNow: null };
}

function lowestBalance(months: readonly ForecastMonth[]): Scenario['lowestBalance'] {
  let lowest = months[0]!;
  for (const m of months) if (m.endingCash < lowest.endingCash) lowest = m;
  return { cents: lowest.endingCash, month: lowest.month };
}

export function computeForecast(input: ForecastInput): ForecastRun {
  const { history } = input;
  const historyMonths = history.length;
  const windows = {
    revenue: windowRates(history.map((m) => m.income)),
    cost: windowRates(history.map((m) => m.grossBurn)),
  };
  const ready = historyMonths >= MIN_FORECAST_MONTHS;
  const start = ready ? startingValues(history) : null;
  const scenario = (name: ScenarioName, from: ForecastStart, firstMonth: IsoMonth): Scenario => {
    const rates = scenarioRates(name, windows, history);
    const months = rollForward(steady(rates), from, firstMonth, input.asOf, input.availableCash);
    return {
      name,
      rates,
      months,
      projectedRunway: projectedRunway(months, input.availableCash),
      lowestBalance: lowestBalance(months),
      cashFlowPositiveMonth: months.find((m) => m.netBurn < 0)?.month ?? null,
      confidence: {
        historyMonths,
        anyRateCapped: months.some((m) => m.revenueRate.capped || m.costRate.capped),
        financingPerMonth: from.financingPerMonth,
      },
    };
  };
  let scenarios: ForecastRun['scenarios'] = null;
  if (start !== null) {
    const firstMonth = addMonths(history[historyMonths - 1]!.month, 1);
    scenarios = {
      base: scenario('base', start, firstMonth),
      best: scenario('best', start, firstMonth),
      worst: scenario('worst', start, firstMonth),
    };
  }
  return {
    status: ready ? 'ready' : 'insufficient_data',
    currentRunway: currentRunway(input.availableCash, history),
    historyMonths,
    windows,
    baseChanges: ready ? baseChangesOf(historyMonths) : null,
    start,
    scenarios,
  };
}

/** A hire line for Custom (L19): how many people, the monthly cost of each, and the start month. */
export interface HireLine {
  people: number;
  /** Whole cents a month, each person. */
  monthlyCostCents: number;
  startMonth: IsoMonth;
}

/** The founder's what-if: rates (Base's when left out), caps (the standard ones when left out) and hire lines
 * (rules.md sections 11 and 19). */
export interface CustomInputs {
  /** In ppm; Base's revenue rate when left out. */
  revenueRatePpm?: number;
  /** In ppm; Base's cost rate when left out. */
  costRatePpm?: number;
  /** The largest monthly growth used in months 1–12, both ways, in ppm; the standard 20% when left out. */
  capFirstYearPpm?: number;
  /** The same for months 13–24; the standard 10% when left out. */
  capSecondYearPpm?: number;
  hires: readonly HireLine[];
}

/** Custom's forecast: chart only, never saved over Base, Best or Worst. */
export interface CustomForecast {
  rates: Scenario['rates'];
  months: ForecastMonth[];
  projectedRunway: ProjectedRunway;
  lowestBalance: Scenario['lowestBalance'];
  cashFlowPositiveMonth: IsoMonth | null;
  /** Each hire line, marked when it starts before the forecast (it may already be in the books) or after it. */
  hires: (HireLine & { startsBeforeForecast: boolean; startsAfterForecast: boolean })[];
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function checkHire(hire: HireLine): void {
  if (!Number.isInteger(hire.people) || hire.people < 1)
    throw new Error('A hire line needs whole people, 1 or more');
  if (!Number.isInteger(hire.monthlyCostCents) || hire.monthlyCostCents < 0)
    throw new Error('A hire line needs a monthly cost in whole cents, 0 or more');
  if (!MONTH.test(hire.startMonth)) throw new Error('A hire line needs a start month, YYYY-MM');
}

/**
 * S8.8.7, S10.2.1 · Custom (trial run) with hire lines: the same roll-forward as Base, from Base's rates
 * and the standard caps unless others are given, with each hire line's cost added to the net burn from its start month on (a start
 * before the forecast counts from month 1; Arnav, 30 Nov 2026: "Count it from next month"). Base, Best and
 * Worst never see it. Null under 6 complete months (ADR-0101).
 */
export function computeCustomForecast(input: ForecastInput, custom: CustomInputs): CustomForecast | null {
  custom.hires.forEach(checkHire);
  const cap = (given: number | undefined, standard: number): number => {
    if (given === undefined) return standard;
    if (!Number.isInteger(given) || given < 0) throw new Error('A Custom cap is whole ppm, 0 or more');
    return given;
  };
  const caps = capsOf(
    cap(custom.capFirstYearPpm, CAP_FIRST_YEAR_PPM),
    cap(custom.capSecondYearPpm, CAP_SECOND_YEAR_PPM),
  );
  const { history } = input;
  const historyMonths = history.length;
  if (historyMonths < MIN_FORECAST_MONTHS) return null;
  const start = startingValues(history);
  if (start === null) return null;
  const base = baseRates(
    windowRates(history.map((m) => m.income)),
    windowRates(history.map((m) => m.grossBurn)),
  );
  const given = (raw: number | undefined, fallback: ScenarioRate): ScenarioRate => {
    if (raw === undefined) return fallback;
    if (!Number.isInteger(raw)) throw new Error('A Custom rate is whole ppm');
    return { raw, window: null, month: null, bound: null, unavailable: false, overCap: overCap(raw) };
  };
  const rates = {
    revenue: given(custom.revenueRatePpm, base.revenue),
    cost: given(custom.costRatePpm, base.cost),
  };
  const firstMonth = addMonths(history[historyMonths - 1]!.month, 1);
  const lastMonth = addMonths(firstMonth, FORECAST_MONTHS - 1);
  const hireCostIn = (month: IsoMonth) =>
    custom.hires.reduce(
      (total, h) => (h.startMonth <= month ? total + h.people * h.monthlyCostCents : total),
      0,
    );
  const months = rollForward(
    steady(rates),
    start,
    firstMonth,
    input.asOf,
    input.availableCash,
    hireCostIn,
    caps,
  );
  return {
    rates,
    months,
    projectedRunway: projectedRunway(months, input.availableCash),
    lowestBalance: lowestBalance(months),
    cashFlowPositiveMonth: months.find((m) => m.netBurn < 0)?.month ?? null,
    hires: custom.hires.map((h) => ({
      ...h,
      startsBeforeForecast: h.startMonth < firstMonth,
      startsAfterForecast: h.startMonth > lastMonth,
    })),
  };
}
