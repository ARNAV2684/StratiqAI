/**
 * The redesign, step 8 · The Visual Lab's six charts, "When to start raising" and "customers to break even", from a
 * saved run: the saved rows looked up, handed to the engine (`visual-lab.ts`, rules.md section 22), and said in
 * words. A chart whose rows the run doesn't hold comes back null, and its card says "Not ready yet".
 *
 * Pure. No sums here (rule 6): they are the engine's. In a sentence, `*stars*` mark the words shown in bold.
 */
import {
  burnMultiple,
  cashToLast,
  customerLayers,
  customersToBreakEven,
  leftSinceMidnight,
  MAP_REVENUE_PCT,
  revenueCover,
  runwayMap,
  spendingDay,
  startRaising,
  thousandFutures,
  type BurnMultiple,
  type BurnZone,
  type ForecastInput,
  type Futures,
  type RunwayMap,
  type SpendingDay,
} from '@stratiq/engine';
import { AS_OF, findResult, keyedResults, seriesOf, type SavedRun, type Scenario } from '@stratiq/mock-run';
import { cents, count, monthCount, monthLong, type Case } from '@stratiq/ui/nova';
import { exactCents } from '@/lib/alerts/alerts';
import { outOfCash } from '@/lib/format/month-words';
import { lastCompleteMonth, monthsBetween, previousMonth } from '@/lib/shell/date-range';

const saved = (run: SavedRun, metric: string, period = AS_OF as string, scenario: Scenario = '') => {
  const row = findResult(run, metric, period, scenario);
  return row && row.unit !== 'unavailable' ? row.value : null;
};
const known = (values: readonly (number | null)[]): values is number[] => values.every((v) => v !== null);

/** `202708` → '2027-08'; null stays null. */
const iso = (yyyymm: number | null): string | null =>
  yyyymm === null ? null : `${String(yyyymm).slice(0, 4)}-${String(yyyymm).slice(4)}`;

/** The month a case's money runs out, as saved; null when it doesn't. */
const runsOut = (run: SavedRun, c: Case): string | null =>
  iso(saved(run, 'projected_runway_month', AS_OF, c));

const forecastMonths = (run: SavedRun): string[] =>
  seriesOf(run, 'forecast_ending_cash', 'base').map((r) => r.period);

/** What the run's own forecast started from, or null when the run has no forecast or is missing a figure. */
export function forecastInput(run: SavedRun): ForecastInput | null {
  const first = forecastMonths(run)[0];
  const availableCash = saved(run, 'available_cash');
  if (first === undefined || availableCash === null) return null;
  const months = seriesOf(run, 'income')
    .map((r) => r.period)
    .filter((m) => m < first);
  const history = months.map((month) => {
    const figures = ['income', 'gross_burn', 'cash_revenue', 'cash_burn'].map((m) => saved(run, m, month));
    if (!known(figures)) return null;
    const [income, grossBurn, cashRevenue, cashBurn] = figures as [number, number, number, number];
    return { month, income, grossBurn, cashRevenue, cashBurn, financingOutflows: 0 };
  });
  const whole = history.filter((m) => m !== null);
  if (whole.length !== months.length || whole.length !== saved(run, 'history_months')) return null;
  return { asOf: run.company.data_as_of, availableCash, history: whole };
}

// ── A thousand futures ──────────────────────────────────────────────────────────────────────────────────────

export interface FuturesView {
  futures: Futures;
  cash: number;
  say: string;
}

export function futuresView(run: SavedRun): FuturesView | null {
  const input = forecastInput(run);
  const futures = input && thousandFutures(input);
  if (!futures) return null;
  const all = count(futures.count);
  const often = `most often in *${monthLong(futures.mostOften)}*`;
  const say =
    futures.mostOften === null
      ? `In all ${all} replays, the money lasts the whole 24 months.`
      : futures.last === 0
        ? `In all ${all} replays the money runs out, ${often}.`
        : `In *${count(futures.runOut)} of ${all}* replays the money runs out, ${often}. In the other *${count(futures.last)}* it lasts all 24 months.`;
  return { futures, cash: input.availableCash, say };
}

// ── The runway map ──────────────────────────────────────────────────────────────────────────────────────────

export interface MapView {
  map: RunwayMap;
  /** The forecast's months, so "9 months" can also say which month that is. */
  months: string[];
  say: string;
}

export function mapView(run: SavedRun): MapView | null {
  const input = forecastInput(run);
  const map = input && runwayMap(input);
  if (!map) return null;
  const left = saved(run, 'projected_runway_months_from_now', AS_OF, 'base');
  const say = outOfCash(run, 'base')
    ? 'You are *out of cash now*.'
    : left === null || runsOut(run, 'base') === null
      ? 'You are in the blue: at today’s growth the cash lasts *all 24 months*.'
      : `You sit at *${monthCount(left)}*. ` +
        (map.toLast === null
          ? `Keep spending growth where it is and even *${MAP_REVENUE_PCT}% a month* more money in wouldn’t make the cash last all 24 months.`
          : `Keep spending growth where it is and money in would need to grow *${map.toLast}% a month* for the cash to last all 24 months.`);
  return { map, months: forecastMonths(run), say };
}

/** How long a square's cash lasts, in words. */
export const lastsOnMap = (months: number | null): string =>
  months === null ? 'Lasts all 24 months' : monthCount(months);

// ── The race to break-even ──────────────────────────────────────────────────────────────────────────────────

export interface RaceView {
  /** The past months, then the forecast's. */
  months: string[];
  /** How much of money out money in pays for, in bp: the past, then each case. */
  past: number[];
  cases: Record<Case, number[]>;
  /** Where each case's cash runs out, and where a case passes break-even, as forecast months (0 first). */
  out: Record<Case, number | null>;
  /** The bank is at zero or below today, so no case has a month where it runs out. */
  outNow: boolean;
  even: Record<'base' | 'best', number | null>;
  say: string;
}

const whole = (bp: number): string => `${Math.round(bp / 100)}%`;
const RACE_MONTHS = 12;

export function raceView(run: SavedRun): RaceView | null {
  const ahead = forecastMonths(run);
  const first = ahead[0];
  if (first === undefined) return null;
  const behind = seriesOf(run, 'cash_burn')
    .map((r) => r.period)
    .filter((m) => m < first)
    .slice(-RACE_MONTHS);
  const cover = (months: string[], moneyIn: string, moneyOut: string, scenario: Scenario) =>
    months.map((m) => {
      const [a, b] = [saved(run, moneyIn, m, scenario), saved(run, moneyOut, m, scenario)];
      return a === null || b === null ? null : revenueCover(a, b);
    });
  const past = cover(behind, 'cash_revenue', 'cash_burn', '');
  const of = (c: Case) => cover(ahead, 'forecast_cash_revenue', 'forecast_cash_burn', c);
  const [base, best, worst] = [of('base'), of('best'), of('worst')];
  if (past.length === 0 || !known(past) || !known(base) || !known(best) || !known(worst)) return null;

  const place = (month: string | null) =>
    month !== null && ahead.includes(month) ? ahead.indexOf(month) : null;
  const positive = (c: Case) => place(iso(saved(run, 'cash_flow_positive_month', AS_OF, c)));
  const ends = (c: Case) => place(runsOut(run, c));
  const out = ends('base');
  const outNow = outOfCash(run, 'base');
  const gone = ', but the cash has run out already.';
  const even = { base: positive('base'), best: positive('best') };
  const [now, end] = [past.at(-1)!, base.at(-1)!];
  const heading = end > now ? 'climbs' : end < now ? 'slips' : 'stays';
  const lowest = saved(run, 'lowest_projected_balance', AS_OF, 'base');
  const need = lowest === null ? null : cashToLast(lowest);
  const at = (i: number) => monthLong(ahead[i]);
  const say = [
    `In ${monthLong(behind.at(-1))} money in paid for *${whole(now)}* of what went out.`,
    even.base !== null
      ? `On the base case it pays for all of it from *${at(even.base)}*${outNow ? gone : out === null ? '.' : `, but the cash runs out in ${at(out)}${out < even.base ? ' first' : ''}.`}`
      : `On the base case that ${heading} ${end === now ? 'at' : 'to'} *${whole(end)}* by ${at(ahead.length - 1)}${outNow ? gone : out === null ? ', and the cash lasts that long.' : `, but the cash runs out in ${at(out)}, at *${whole(base[out]!)}*.`}`,
    even.base === null && even.best !== null && `Only the best case passes break-even, in ${at(even.best)}.`,
    out !== null &&
      need !== null &&
      `To last the full 24 months on the base case you would need about *${cents(need)}* more in the bank.`,
  ]
    .filter(Boolean)
    .join(' ');
  return {
    months: [...behind, ...ahead],
    past,
    cases: { base, best, worst },
    out: { base: out, best: ends('best'), worst: ends('worst') },
    outNow,
    even,
    say,
  };
}

// ── The burn multiple ───────────────────────────────────────────────────────────────────────────────────────

export const ZONE_WORDS: Record<BurnZone, string> = {
  very_good: 'Very good',
  good: 'Good',
  watch: 'Watch it',
  hot: 'Too hot',
};

/** 0.85×, or why there isn't one. */
export function multipleWords(m: BurnMultiple): string {
  if (m.status === 'not_burning') return 'No cash burned';
  if (m.status === 'not_growing') return 'MRR didn’t grow';
  return `${(m.x100 / 100).toFixed(2)}×`;
}

export interface MultipleView {
  six: BurnMultiple;
  months: { month: string; multiple: BurnMultiple }[];
  /** The latest month, and the five before it: the pins on the gauge. */
  latest: { label: string; multiple: BurnMultiple };
  before: { label: string; multiple: BurnMultiple };
  say: string;
  note: string | null;
}

const MULTIPLE_MONTHS = 6;

export function multipleView(run: SavedRun): MultipleView | null {
  const last = lastCompleteMonth(run.company.data_as_of);
  const upTo = seriesOf(run, 'mrr')
    .map((r) => r.period)
    .filter((m) => m <= last)
    .slice(-MULTIPLE_MONTHS - 1);
  if (upTo.length <= MULTIPLE_MONTHS || upTo.at(-1) !== last) return null;
  const months = upTo.slice(1);
  const mrr = upTo.map((m) => saved(run, 'mrr', m));
  const burned = months.map((m) => saved(run, 'net_cash_burn', m));
  if (!known(mrr) || !known(burned)) return null;
  // Months `from` to `to` of the six; `mrr[i]` is the MRR the month before month `i` ended with.
  const over = (from: number, to: number) => burnMultiple(burned.slice(from, to), mrr[from]!, mrr[to]!);
  const six = over(0, MULTIPLE_MONTHS);
  const latest = { label: monthLong(last), multiple: over(MULTIPLE_MONTHS - 1, MULTIPLE_MONTHS) };
  const before = {
    label: `${monthLong(months[0])} to ${monthLong(previousMonth(last))}`,
    multiple: over(0, MULTIPLE_MONTHS - 1),
  };
  const say =
    six.status === 'multiple'
      ? `For every *$1* of new yearly revenue you added in the last six months, *$${(six.x100 / 100).toFixed(2)}* left the bank.`
      : six.status === 'not_burning'
        ? 'You *didn’t burn cash* over the last six months, so there is nothing to measure. That is the best place to be.'
        : 'Your MRR *didn’t grow* over the last six months, so there is no new yearly revenue to set the burn against.';
  return {
    six,
    months: months.map((month, i) => ({ month, multiple: over(i, i + 1) })),
    latest,
    before,
    say,
    note:
      latest.multiple.status === 'multiple' && before.multiple.status === 'multiple'
        ? `${latest.label} on its own was ${multipleWords(latest.multiple)}; ${before.label} ran at ${multipleWords(before.multiple)}.`
        : null,
  };
}

// ── The burn clock ──────────────────────────────────────────────────────────────────────────────────────────

export interface ClockView {
  month: string;
  day: SpendingDay;
  /** The month's Net Cash Burn, in cents: what the counter runs at. */
  netCashBurn: number;
}

export function clockView(run: SavedRun): ClockView | null {
  const month = lastCompleteMonth(run.company.data_as_of);
  const [spent, netCashBurn] = [saved(run, 'gross_burn', month), saved(run, 'net_cash_burn', month)];
  if (spent === null || netCashBurn === null) return null;
  const vendors = keyedResults(run, 'expense_by_vendor', month).flatMap(({ key, label, row }) =>
    row.value === null || key === 'none' ? [] : [{ name: label, cents: row.value }],
  );
  const day = spendingDay(month, spent, netCashBurn, vendors);
  return day && { month, day, netCashBurn };
}

/** Who the hand is pointing at; null for everyone who isn't named. */
export const payingNow = (day: SpendingDay, seconds: number): string | null =>
  (day.parts.find((p) => seconds / 86_400 < p.toPpm / 1_000_000) ?? day.parts.at(-1))?.name ?? null;

/** "$812.43": what has left the bank since midnight, at the month's pace. */
export function leftToday(clock: ClockView, seconds: number): string {
  const amount = leftSinceMidnight(clock.month, clock.netCashBurn, seconds);
  const words = exactCents(amount);
  return words.includes('.') ? words : `${words}.00`;
}

/** "7.6 hours", "48 minutes": a part of the day. */
export const partOfDay = (minutes: number): string =>
  minutes >= 60 ? `${(minutes / 60).toFixed(1).replace(/\.0$/, '')} h` : `${minutes} min`;

// ── Customer layers ─────────────────────────────────────────────────────────────────────────────────────────

export interface LayerView {
  joined: string;
  /** "Joined in March 2026"; the first month of the books can only say "by then". */
  title: string;
  mrr: number[];
  now: number;
  customers: string;
  names: string;
  /** "All still with you in November 2026", or who has left. */
  stayed: string;
}

export interface LayersView {
  months: string[];
  layers: LayerView[];
  mrr: number;
  say: string;
}

const NAMES = 4;
const few = (names: readonly string[]): string =>
  names.slice(0, NAMES).join(', ') + (names.length > NAMES ? ` and ${names.length - NAMES} more` : '');
const customersWord = (n: number): string => `${count(n)} ${n === 1 ? 'customer' : 'customers'}`;

export function layersView(run: SavedRun): LayersView | null {
  const last = lastCompleteMonth(run.company.data_as_of);
  const series = seriesOf(run, 'mrr').filter((r) => r.period <= last);
  const firstPaid = series.find((r) => (r.value ?? 0) > 0)?.period;
  const mrr = saved(run, 'mrr', last);
  if (firstPaid === undefined || mrr === null) return null;
  const months = monthsBetween(firstPaid, last);
  if (months.length < 2) return null;
  const names = new Map<string, string>();
  const rows = months.flatMap((month) =>
    keyedResults(run, 'mrr_by_customer', month).map(({ key, label, row }) => {
      names.set(key, label);
      return { customer: key, month, mrr: row.value ?? 0 };
    }),
  );
  const named = (ids: readonly string[]) => ids.map((id) => names.get(id) ?? '');
  const layers = customerLayers(rows, months);
  if (layers.length === 0) return null;
  const fromTheStart = series[0]?.period === firstPaid;
  const gone = layers.flatMap((l) => l.left);
  // The month under way isn't drawn, so the sentence says how far it goes.
  const span = `from ${monthLong(firstPaid)} to ${monthLong(last)}`;
  const say = `Each layer is the customers who joined in one month. ${gone.length === 0 ? '*No one left*' : `*${customersWord(gone.length)} left*`} ${span}.`;
  return {
    months,
    mrr,
    say,
    layers: layers.map((l) => ({
      joined: l.joined,
      title:
        fromTheStart && l.joined === firstPaid
          ? `With you by ${monthLong(l.joined)}`
          : `Joined in ${monthLong(l.joined)}`,
      mrr: l.mrr,
      now: l.mrr.at(-1)!,
      customers: customersWord(l.customers.length),
      names: few(named(l.customers)),
      stayed:
        l.left.length === 0
          ? `All still with you in ${monthLong(last)}`
          : `${l.left.length === 1 ? 'One has' : `${count(l.left.length)} have`} left: ${few(named(l.left))}`,
    })),
  };
}

// ── When to start raising, and customers to break even ──────────────────────────────────────────────────────

export interface RaiseView {
  headline: string;
  text: string;
  urgent: boolean;
}

/** When to start raising on a case; null when the run has no forecast. */
export function raiseView(run: SavedRun, c: Case): RaiseView | null {
  if (forecastMonths(run).length === 0) return null;
  if ((saved(run, 'available_cash') ?? 0) <= 0)
    return { headline: 'Now', text: 'There is no cash left to wait on.', urgent: true };
  const out = runsOut(run, c);
  if (out === null)
    return {
      headline: 'No rush',
      text: 'The money lasts the whole forecast on this case, so a raise would be for growth, not survival.',
      urgent: false,
    };
  const start = startRaising(out, run.company.data_as_of);
  return start.now
    ? {
        headline: 'Now',
        text: `The money runs out in ${monthLong(out)}, and a round can take six months to close. Start talking to investors this month.`,
        urgent: true,
      }
    : {
        headline: monthLong(start.month),
        text: `Six months before the money runs out in ${monthLong(out)}, so a round has time to close.`,
        urgent: false,
      };
}

/** "To break even you need $30,000 more a month: about 12 more customers at today’s average."; null when there's no gap. */
export function breakEvenWords(run: SavedRun, month: string): string | null {
  const [burn, mrr, customers] = ['net_cash_burn', 'mrr', 'active_customers'].map((m) =>
    saved(run, m, month),
  );
  if (burn == null || mrr == null || customers == null) return null;
  const more = customersToBreakEven(burn, mrr, customers);
  return more === null
    ? null
    : `To break even you need *${cents(burn)}* more a month: about *${customersWord(more).replace(' ', ' more ')}* at today’s average.`;
}
