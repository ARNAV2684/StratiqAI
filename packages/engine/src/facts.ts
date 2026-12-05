/**
 * S8.8 · The facts the competitor-study screens need, worked out from numbers the core already has
 * (rules.md sections 15–18). Pure, like the rest of the engine; nothing here changes a number.
 */
import { driverChanges, type DriverChange } from './drivers';
import { computeForecast, type ForecastHistoryMonth } from './forecast';
import { guardRows } from './guard';
import { compareIds, type PnlMonth } from './ledger';
import { divRound, mulDivRound } from './money';
import { lastDay, monthOf } from './months';
import { intervalMonths, type MrrPart, type MrrSnapshot } from './mrr';
import { countedStripeRows } from './stripe-rows';
import type { EngineInputs, IsoMonth } from './types';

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

/** A change as a share of the month before, in bp; null when the month before is zero. */
export const shareBp = (change: number, before: number): number | null =>
  before === 0 ? null : mulDivRound(change, 10_000, Math.abs(before));

const vendorParts = (p: PnlMonth): MrrPart[] =>
  p.byVendor
    .filter((v) => v.counterparty_id !== null)
    .map((v) => ({ id: v.counterparty_id!, name: v.name, value: v.value, sources: v.sources }));

/** The vendors whose spend changed between two months; "no vendor" is never one. */
const vendorChanges = (pnl: Record<IsoMonth, PnlMonth>, before: IsoMonth, last: IsoMonth): DriverChange[] =>
  driverChanges(vendorParts(pnl[before]!), vendorParts(pnl[last]!));

/**
 * The months revenue compares (rules.md section 15): the month under way against the last complete
 * month, or the last two complete months; null with nothing to compare.
 */
function revenueMonths(
  complete: readonly IsoMonth[],
  current: IsoMonth | null,
): { period: IsoMonth; previous: IsoMonth } | null {
  const last = complete.at(-1);
  if (last === undefined) return null;
  if (current !== null) return { period: current, previous: last };
  const before = complete.at(-2);
  return before === undefined ? null : { period: last, previous: before };
}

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
          vendorChanges(pnl, before, last),
          false,
        )
      : null;
  const r = revenueMonths(complete, current);
  const revenue =
    r === null
      ? null
      : insight(
          'revenue',
          r.period,
          r.previous,
          mrr[r.period]!.total,
          mrr[r.previous]!.total,
          driverChanges(mrr[r.previous]!.byCustomer, mrr[r.period]!.byCustomer),
          r.period === current,
        );
  return { spending, revenue };
}

/** One good-news item (rules.md section 16): a positive amount, ranked within its kind. */
export interface GoodNewsItem {
  id: string;
  name: string;
  /** Positive: the rise, the fall, or the cash brought forward. */
  amount: number;
  rank: number;
  /** The move over |the month before|, in bp; null when there is none (and for cash brought forward). */
  amountBp: number | null;
  sources: string[];
}

export type GoodNewsKind = 'plan_growing' | 'cost_falling' | 'annual_cash_forward';
export const GOOD_NEWS_KINDS: readonly GoodNewsKind[] = [
  'plan_growing',
  'cost_falling',
  'annual_cash_forward',
];

export interface GoodNews {
  kind: GoodNewsKind;
  period: IsoMonth;
  items: GoodNewsItem[];
}

const ranked = (items: Omit<GoodNewsItem, 'rank'>[]): GoodNewsItem[] =>
  items
    .sort((a, b) => b.amount - a.amount || compareIds(a.id, b.id))
    .map((item, i) => ({ ...item, rank: i + 1 }));

/** S8.8.5 · Every positive move, biggest first within its kind (Arnav, 30 Nov 2026: "All of them, biggest first"). */
export function computeGoodNews(
  inputs: Pick<EngineInputs, 'company' | 'stripeInvoices' | 'stripeInvoiceLines' | 'stripeCustomers'>,
  complete: readonly IsoMonth[],
  current: IsoMonth | null,
  pnl: Record<IsoMonth, PnlMonth>,
  mrr: Record<IsoMonth, MrrSnapshot>,
): GoodNews[] {
  const out: GoodNews[] = [];
  const last = complete.at(-1);
  const before = complete.at(-2);
  const r = revenueMonths(complete, current);
  if (r !== null)
    out.push({
      kind: 'plan_growing',
      period: r.period,
      items: ranked(
        driverChanges(mrr[r.previous]!.byPlan, mrr[r.period]!.byPlan)
          .filter((m) => m.change > 0)
          .map((m) => ({
            id: m.id,
            name: m.name,
            amount: m.change,
            amountBp: shareBp(m.change, m.previous),
            sources: m.sources,
          })),
      ),
    });
  if (last !== undefined && before !== undefined)
    out.push({
      kind: 'cost_falling',
      period: last,
      items: ranked(
        vendorChanges(pnl, before, last)
          .filter((m) => m.change < 0)
          .map((m) => ({
            id: m.id,
            name: m.name,
            amount: -m.change,
            amountBp: shareBp(-m.change, m.previous),
            sources: m.sources,
          })),
      ),
    });
  if (last !== undefined) {
    const { company } = inputs;
    const paidThatMonth = new Set(
      countedStripeRows(company, guardRows('good_news', 'stripe_invoices', inputs.stripeInvoices))
        .filter((i) => i.status === 'paid' && monthOf(i.invoice_date) === last)
        .map((i) => i.id),
    );
    const names = new Map(
      guardRows('good_news', 'stripe_customers', inputs.stripeCustomers).map((c) => [c.id, c.name]),
    );
    const byCustomer = new Map<string, Omit<GoodNewsItem, 'rank'>>();
    for (const line of countedStripeRows(
      company,
      guardRows('good_news', 'stripe_invoice_lines', inputs.stripeInvoiceLines),
    )) {
      if (!paidThatMonth.has(line.invoice_id) || !line.is_recurring || line.interval !== 'year') continue;
      const months = intervalMonths(line.interval, line.interval_count)!;
      const item = byCustomer.get(line.customer_id) ?? {
        id: line.customer_id,
        name: names.get(line.customer_id) ?? line.customer_id,
        amount: 0,
        amountBp: null,
        sources: [],
      };
      item.amount += line.amount_net_cents - divRound(line.amount_net_cents, months);
      item.sources.push(line.id);
      byCustomer.set(line.customer_id, item);
    }
    out.push({
      kind: 'annual_cash_forward',
      period: last,
      items: ranked([...byCustomer.values()].filter((i) => i.amount > 0)),
    });
  }
  return out;
}

export type SpendGroup = 'ai' | 'cloud';

/** The vendor names in the group (rules.md section 17; Arnav, 30 Nov 2026: "The five plus common ones"). */
export const AI_VENDOR_NAMES: readonly string[] = [
  'openai',
  'anthropic',
  'mistral',
  'cohere',
  'hugging face',
  'replicate',
  'perplexity',
  'elevenlabs',
];
export const CLOUD_VENDOR_NAMES: readonly string[] = [
  'aws',
  'amazon web services',
  'google cloud',
  'gcp',
  'azure',
  'vercel',
  'cloudflare',
  'supabase',
  'digitalocean',
  'heroku',
  'netlify',
  // Review fix 10 (Arnav, 6 Dec 2026: "Cloudstack Hosting should count"), rules 2026.12.06-1.
  'cloudstack',
  'hosting',
];

/** Which group a vendor's name puts it in: whole words, letters and digits only; AI wins a tie. */
export function spendGroup(name: string): SpendGroup | null {
  const words = ` ${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;
  const has = (term: string) => words.includes(` ${term} `);
  if (AI_VENDOR_NAMES.some(has)) return 'ai';
  if (CLOUD_VENDOR_NAMES.some(has)) return 'cloud';
  return null;
}

/** One month of AI and cloud spend (rules.md section 17). */
export interface AiCloudMonth {
  month: IsoMonth;
  /** Each group vendor with spend that month, by ID. */
  vendors: { id: string; name: string; group: SpendGroup; value: number; sources: string[] }[];
  total: number;
}

/** S8.8.6 · A view inside the vendor drivers (ADR-0047). It changes no number. */
export function computeAiCloudSpend(
  complete: readonly IsoMonth[],
  pnl: Record<IsoMonth, PnlMonth>,
): AiCloudMonth[] {
  return complete.map((month) => {
    const vendors = vendorParts(pnl[month]!)
      .filter((v) => v.value !== 0)
      .flatMap((v) => {
        const group = spendGroup(v.name);
        return group === null ? [] : [{ ...v, group }];
      });
    return { month, vendors, total: vendors.reduce((a, v) => a + v.value, 0) };
  });
}

/** One past cash call (rules.md section 18). */
export interface TrackRecordCall {
  /** The month the call was made at the end of. */
  month: IsoMonth;
  /** The month it called: three months on. */
  targetMonth: IsoMonth;
  /** Base's ending cash in its third forecast month, worked out as of the end of `month`. */
  projectedCash: number;
  /** The cash at the end of `targetMonth`. */
  actualCash: number;
  /** Within 10% of what happened (exactly 10% counts). */
  hit: boolean;
}

export interface TrackRecord {
  calls: TrackRecordCall[];
  hits: number;
}

/** Within 10% of what happened (exactly 10% counts), worked exactly (rules.md 1, fine print). */
export function withinTenPercent(projected: number, actual: number): boolean {
  return Math.abs(projected - actual) * 10 <= Math.abs(actual);
}

/** A call is judged this many months on. */
export const TRACK_RECORD_HORIZON = 3;

/**
 * S8.8.1 · The track record: Base replayed as of the end of each past month, its cash three months on
 * against what the bank then held (Arnav, 30 Nov 2026: "Real cash 3 months on").
 */
export function computeTrackRecord(
  complete: readonly IsoMonth[],
  history: readonly ForecastHistoryMonth[],
  cashAtMonthEnd: (month: IsoMonth) => number,
): TrackRecord {
  const calls: TrackRecordCall[] = [];
  for (let i = 0; i + TRACK_RECORD_HORIZON < complete.length; i += 1) {
    const month = complete[i]!;
    const targetMonth = complete[i + TRACK_RECORD_HORIZON]!;
    const replay = computeForecast({
      asOf: lastDay(month),
      availableCash: cashAtMonthEnd(month),
      history: history.slice(0, i + 1),
    });
    // Under 6 complete months there was no forecast to call with (ADR-0101).
    if (replay.scenarios === null) continue;
    const projectedCash = replay.scenarios.base.months[TRACK_RECORD_HORIZON - 1]!.endingCash;
    const actualCash = cashAtMonthEnd(targetMonth);
    const hit = withinTenPercent(projectedCash, actualCash);
    calls.push({ month, targetMonth, projectedCash, actualCash, hit });
  }
  return { calls, hits: calls.filter((c) => c.hit).length };
}
