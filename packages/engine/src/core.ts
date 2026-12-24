/**
 * Today's numbers (S8.2): one pass over the canonical rows that works out cash, the profit and loss
 * view, the four burns, MRR and its movements, drivers, and the notices and data checks.
 * Pure: the same inputs and as-of date always give the same result.
 */
import { driverChanges, type DriverChange } from './drivers';
import {
  computeAiCloudSpend,
  computeGoodNews,
  computeInsights,
  computeTrackRecord,
  type AiCloudMonth,
  type GoodNews,
  type Insights,
  type TrackRecord,
} from './facts';
import {
  computeCustomForecast,
  computeForecast,
  type CustomForecast,
  type CustomInputs,
  type ForecastHistoryMonth,
  type ForecastRun,
} from './forecast';
import { guardRows } from './guard';
import {
  compareIds,
  computeBurns,
  computeCash,
  computeDataChecks,
  computeLedgerNotices,
  computePnl,
  computeUncategorised,
  findDoubleRefunds,
  findLookAlikes,
  type BurnMonth,
  type CashResult,
  type DataChecks,
  type DoubleRefund,
  type LedgerNotices,
  type LookAlike,
  type PnlMonth,
  type UncategorisedMonth,
} from './ledger';
import {
  computeRevenueCheck,
  computeStripeMrrComparison,
  type RevenueCheckMonth,
  type StripeMrrComparison,
} from './matching';
import { lastDay, monthWindow, type MonthWindow } from './months';
import {
  mrrCalculator,
  mrrMovement,
  testModeIgnored,
  type MrrMovement,
  type MrrPart,
  type MrrSnapshot,
} from './mrr';
import type { EngineInputs, IsoDate, IsoMonth } from './types';

/** The version of the written rules (docs/engine/rules.md) this code implements. Saved with every run. */
export const RULES_VERSION = '2026.12.24-1';

export type { DriverChange } from './drivers';

/** The biggest movers against the month before, largest change first (rules.md section 7). */
export interface Drivers {
  revenueByCustomer: DriverChange[];
  revenueByPlan: DriverChange[];
  costByCategory: DriverChange[];
  costByVendor: DriverChange[];
}

export interface CoreRun {
  rulesVersion: string;
  companyId: string;
  asOf: IsoDate;
  months: MonthWindow;
  cash: CashResult;
  /** Per complete month. */
  pnl: Record<IsoMonth, PnlMonth>;
  burns: Record<IsoMonth, BurnMonth>;
  /** Per complete month (month-end snapshot), plus the current month to date when there is one. */
  mrr: Record<IsoMonth, MrrSnapshot>;
  mrrMovements: Record<IsoMonth, MrrMovement>;
  /** Per complete month, from the second one on. */
  drivers: Record<IsoMonth, Drivers>;
  lookAlikes: LookAlike[];
  /** Stripe refunds a bank payment repeats (rules.md section 14). Flagged and still counted. */
  doubleRefunds: DoubleRefund[];
  uncategorised: Record<IsoMonth, UncategorisedMonth>;
  notices: LedgerNotices & {
    /** Stripe invoices in a currency other than USD. */
    nonUsdStripeInvoiceIds: string[];
    /** How many Stripe rows a live company ignored because they are test mode. */
    testModeRowsIgnored: number;
  };
  dataChecks: DataChecks;
  /** Per complete month: QuickBooks Income against MRR, with the reason when they are over 10% apart (S8.6.2). */
  revenueCheck: Record<IsoMonth, RevenueCheckMonth>;
  /** On the as-of date: our MRR against Stripe's own figure, every cent of the gap with its reason (S8.6.1). */
  stripeMrr: StripeMrrComparison;
  /** Current runway, the growth windows, Base, Best and Worst over 24 months (S8.3, rules.md 10–11). */
  forecast: ForecastRun;
  /**
   * The company's saved what-if, redrawn on this run's numbers (S10.2.1; Arnav, 30 Nov 2026: "Redraw on
   * new numbers"). Null when no what-if is saved or there is no complete month. Chart only: nothing else
   * in the run reads it.
   */
  custom: CustomForecast | null;
  /** Spending and revenue against the month before, with their top movers (S8.8.4, rules.md 15). */
  insights: Insights;
  /** Every positive move, ranked within its kind, for S13's good-news items (S8.8.5, rules.md 16). */
  goodNews: GoodNews[];
  /** Per complete month, the AI and cloud vendors' spend (S8.8.6, rules.md 17). A view only. */
  aiCloudSpend: AiCloudMonth[];
  /** Base's past cash calls against what happened (S8.8.1, rules.md 18). */
  trackRecord: TrackRecord;
}

/** Rows dated after the as-of date do not exist yet. This is what lets the back-test run "as of" a past day. */
function asOfView(inputs: EngineInputs, asOf: IsoDate): EngineInputs {
  const invoices = inputs.stripeInvoices.filter((i) => i.invoice_date <= asOf);
  const invoiceIds = new Set(invoices.map((i) => i.id));
  return {
    ...inputs,
    ledgerLines: inputs.ledgerLines.filter((l) => l.txn_date <= asOf),
    reportTotals: inputs.reportTotals.filter((t) => lastDay(t.month) <= asOf),
    stripeSubscriptions: inputs.stripeSubscriptions.filter((s) => s.start_date <= asOf),
    stripeInvoices: invoices,
    stripeInvoiceLines: inputs.stripeInvoiceLines.filter((l) => invoiceIds.has(l.invoice_id)),
    stripeCharges: inputs.stripeCharges.filter((c) => c.charge_date <= asOf),
    stripeRefunds: inputs.stripeRefunds.filter((r) => r.refund_date <= asOf),
    stripePayouts: inputs.stripePayouts.filter((p) => p.created_date <= asOf),
    stripeBalanceTransactions: inputs.stripeBalanceTransactions.filter((b) => b.created_date <= asOf),
  };
}

const asParts = (
  rows: readonly { name: string; value: number; sources: string[] }[],
  ids: readonly string[],
): MrrPart[] => rows.map((r, i) => ({ id: ids[i]!, name: r.name, value: r.value, sources: r.sources }));

export function computeCore(
  rawInputs: EngineInputs,
  options: { asOf: IsoDate; custom?: CustomInputs },
): CoreRun {
  const { asOf } = options;
  const inputs = asOfView(rawInputs, asOf);
  const months = monthWindow(inputs.company.covered_from, asOf);
  const complete = months.complete;

  const cash = computeCash(inputs.accounts, inputs.ledgerLines, asOf, complete);
  const pnl = computePnl(inputs.accounts, inputs.ledgerLines, inputs.counterparties, complete);
  const burns = computeBurns(inputs.accounts, inputs.ledgerLines, complete, inputs.counterparties);

  const snapshot = mrrCalculator(inputs);
  const mrr: Record<IsoMonth, MrrSnapshot> = {};
  const mrrMovements: Record<IsoMonth, MrrMovement> = {};
  let previous: MrrSnapshot | null = null;
  for (const month of complete) {
    const current = snapshot(lastDay(month));
    mrr[month] = current;
    mrrMovements[month] = mrrMovement(previous, current);
    previous = current;
  }
  if (months.current !== null) {
    const toDate = snapshot(asOf);
    mrr[months.current] = toDate;
    mrrMovements[months.current] = mrrMovement(previous, toDate);
  }

  const drivers: Record<IsoMonth, Drivers> = {};
  for (let i = 1; i < complete.length; i += 1) {
    const a = complete[i - 1]!;
    const b = complete[i]!;
    drivers[b] = {
      revenueByCustomer: driverChanges(mrr[a]!.byCustomer, mrr[b]!.byCustomer),
      revenueByPlan: driverChanges(mrr[a]!.byPlan, mrr[b]!.byPlan),
      costByCategory: driverChanges(
        asParts(
          pnl[a]!.byCategory,
          pnl[a]!.byCategory.map((c) => c.account_id),
        ),
        asParts(
          pnl[b]!.byCategory,
          pnl[b]!.byCategory.map((c) => c.account_id),
        ),
      ),
      costByVendor: driverChanges(
        asParts(
          pnl[a]!.byVendor,
          pnl[a]!.byVendor.map((v) => v.counterparty_id ?? 'none'),
        ),
        asParts(
          pnl[b]!.byVendor,
          pnl[b]!.byVendor.map((v) => v.counterparty_id ?? 'none'),
        ),
      ),
    };
  }

  const history: ForecastHistoryMonth[] = complete.map((month) => ({
    month,
    income: pnl[month]!.income.value,
    grossBurn: pnl[month]!.grossBurn.value,
    cashRevenue: burns[month]!.cashRevenue.value,
    cashBurn: burns[month]!.cashBurn.value,
    financingOutflows: burns[month]!.financingOutflows.value,
  }));

  return {
    rulesVersion: RULES_VERSION,
    companyId: inputs.company.company_id,
    asOf,
    months,
    cash,
    pnl,
    burns,
    mrr,
    mrrMovements,
    drivers,
    lookAlikes: findLookAlikes(inputs.accounts, inputs.ledgerLines),
    doubleRefunds: findDoubleRefunds(
      inputs.company,
      inputs.accounts,
      inputs.ledgerLines,
      inputs.stripeRefunds,
    ),
    uncategorised: computeUncategorised(inputs.accounts, inputs.ledgerLines, complete),
    notices: {
      ...computeLedgerNotices(inputs.accounts, inputs.ledgerLines),
      nonUsdStripeInvoiceIds: guardRows('non_usd_notice', 'stripe_invoices', inputs.stripeInvoices)
        .filter((i) => i.deleted_at === null && i.currency !== 'usd')
        .map((i) => i.id)
        .sort(compareIds),
      testModeRowsIgnored: testModeIgnored(inputs),
    },
    dataChecks: computeDataChecks(
      inputs.accounts,
      inputs.ledgerLines,
      inputs.reportTotals,
      pnl,
      cash,
      complete,
    ),
    revenueCheck: computeRevenueCheck(inputs, complete, mrr, pnl),
    stripeMrr: computeStripeMrrComparison(inputs, snapshot(asOf)),
    insights: computeInsights(complete, months.current, pnl, mrr),
    goodNews: computeGoodNews(inputs, complete, months.current, pnl, mrr),
    aiCloudSpend: computeAiCloudSpend(complete, pnl),
    trackRecord: computeTrackRecord(complete, history, (m) => cash.monthEnd[m]!.value),
    forecast: computeForecast({ asOf, availableCash: cash.available.value, history }),
    custom:
      options.custom === undefined
        ? null
        : computeCustomForecast({ asOf, availableCash: cash.available.value, history }, options.custom),
  };
}
