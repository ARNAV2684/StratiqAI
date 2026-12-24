/**
 * A run flattened into rows: metric × period × scenario → value. This is the shape the saved
 * `engine_results` table holds and the shape of the answer key (docs/data/answer-key-format.md), so
 * the golden tests compare the two row for row.
 */
import type { CoreRun } from './core';
import { monthNumber } from './months';
import { INSIGHT_AREAS } from './facts';
import { computeCustomerYear, type AccountBalance, type BurnMonth } from './ledger';
import { GROWTH_WINDOWS, SCENARIOS, type Scenario } from './forecast';
import type { MrrSnapshot } from './mrr';
import { forecastLowerConfidence, mrrGrowth, runwayDangerCash } from './screen-figures';

export type Unit = 'cents' | 'bp' | 'ppm' | 'count' | 'flag' | 'months_x100' | 'yyyymm' | 'unavailable';

export interface ResultRow {
  /**
   * The metric name. A keyed metric carries, after the first colon, the ID of the row it is about, which
   * never repeats (`mrr_by_customer:stripe:customer:cus_…`, `expense_by_vendor:qb:vendor:56`;
   * `expense_by_vendor:none` for "no vendor"). Arnav, 29 Nov 2026: "By ID, name shown".
   */
  metric: string;
  /** A month `YYYY-MM`, or `as-of`. */
  period: string;
  /** Empty, or `base`, `best`, `worst`. */
  scenario: string;
  /** Null when the figure is unavailable. */
  value: number | null;
  unit: Unit;
  /** The canonical rows behind the figure (empty for figures derived from other figures). */
  sources: string[];
  /** The name a screen shows for a keyed metric (the customer, plan, account or vendor); empty otherwise. */
  label: string;
}

export const AS_OF = 'as-of';

export function row(
  metric: string,
  period: string,
  value: number | null,
  unit: Unit,
  sources: string[] = [],
  scenario = '',
  label = '',
): ResultRow {
  return { metric, period, scenario, value, unit: value === null ? 'unavailable' : unit, sources, label };
}

/** The ID a keyed "no vendor" row is filed under. */
const NO_VENDOR_KEY = 'none';

function mrrRows(period: string, snapshot: MrrSnapshot, core: CoreRun): ResultRow[] {
  const move = core.mrrMovements[period]!;
  return [
    row('mrr', period, snapshot.total, 'cents', snapshot.sources),
    row('arr', period, snapshot.arr, 'cents', snapshot.sources),
    ...snapshot.byCustomer
      .filter((c) => c.value !== 0)
      .map((c) => row(`mrr_by_customer:${c.id}`, period, c.value, 'cents', c.sources, '', c.name)),
    ...snapshot.byPlan
      .filter((p) => p.value !== 0)
      .map((p) => row(`mrr_by_plan:${p.id}`, period, p.value, 'cents', p.sources, '', p.name)),
    row('new_mrr', period, move.newMrr, 'cents'),
    row('expansion_mrr', period, move.expansionMrr, 'cents'),
    row('contraction_mrr', period, move.contractionMrr, 'cents'),
    row('churned_mrr', period, move.churnedMrr, 'cents'),
    row('active_customers', period, move.activeCustomers, 'count'),
    row('mrr_churn_rate', period, move.mrrChurnRateBp, 'bp'),
    row('customer_churn_rate', period, move.customerChurnRateBp, 'bp'),
    row('top_customer_concentration', period, move.topCustomerBp, 'bp'),
    row('top3_concentration', period, move.topThreeBp, 'bp'),
    row('top5_concentration', period, move.topFiveBp, 'bp'),
  ];
}

/** S8.6.2 · Income against MRR: the gap, the warning, and its reason in the months that warn. */
function revenueCheckRows(month: string, core: CoreRun): ResultRow[] {
  const c = core.revenueCheck[month]!;
  return [
    row('revenue_check_gap', month, c.gapCents, 'cents'),
    row('revenue_check_warn', month, c.warn ? 1 : 0, 'flag'),
    ...(c.reason === null
      ? []
      : [row(`revenue_check_reason:${c.reason}`, month, 1, 'flag', c.reasonSources)]),
  ];
}

/** A month as a `yyyymm` number, or null when there is none. */
const yyyymm = (m: string | null): number | null => (m === null ? null : monthNumber(m));

/** The rows for runway and the forecast (S8.3). Figures derived from other figures carry no sources. */
function forecastRows(core: CoreRun): ResultRow[] {
  const f = core.forecast;
  return [
    row('current_runway_average_net_cash_burn', AS_OF, f.currentRunway.averageNetCashBurn, 'cents'),
    row('current_runway_months', AS_OF, f.currentRunway.monthsX100, 'months_x100'),
    // ADR-0101 · `insufficient_data` under 6 complete months: then nothing below the windows is saved.
    row(`forecast_status:${f.status}`, AS_OF, 1, 'flag'),
    // S10 E0 · the runway chart's danger line: 3 months of that average; none when not burning cash.
    row('runway_danger_cash', AS_OF, runwayDangerCash(f.currentRunway), 'cents'),
    // S10 E0 · each forecast month's confidence, one rule for every case (1 = lower confidence).
    ...forecastLowerConfidence(f).map((m) =>
      row('forecast_lower_confidence', m.month, m.lower ? 1 : 0, 'flag'),
    ),
    ...GROWTH_WINDOWS.flatMap((w) => [
      row(`growth_revenue_window:${w}`, AS_OF, f.windows.revenue[w], 'ppm'),
      row(`growth_cost_window:${w}`, AS_OF, f.windows.cost[w], 'ppm'),
    ]),
    ...(f.start === null
      ? []
      : [
          // ADR-0111 · how many changes Base's growth averages: "the last 12 months", or a shorter history.
          row('growth_base_changes', AS_OF, f.baseChanges, 'count'),
          row('forecast_start_cash_revenue', AS_OF, f.start.cashRevenue, 'cents'),
          row('forecast_start_cash_burn', AS_OF, f.start.cashBurn, 'cents'),
          row('financing_in_baseline', AS_OF, f.start.financingPerMonth, 'cents'),
        ]),
    ...(f.scenarios === null ? [] : SCENARIOS.flatMap((name) => lineRows(name, f.scenarios![name]))),
    // S10.2.1 · The saved what-if's line, under its own scenario, with each month's hire cost.
    ...(core.custom === null ? [] : lineRows('custom', core.custom, true)),
  ];
}

/** One forecast line's rows: Base, Best, Worst, or the what-if (`custom`, which also carries the hire cost). */
function lineRows(name: string, s: Omit<Scenario, 'name' | 'confidence'>, hireCost = false): ResultRow[] {
  return [
    row('growth_revenue_raw', AS_OF, s.rates.revenue.raw, 'ppm', [], name),
    row('growth_cost_raw', AS_OF, s.rates.cost.raw, 'ppm', [], name),
    // Worst and Best (Spec section 8, polish item 15): the month each rate came from, and why Base's rate
    // was taken instead when it was.
    ...(name === 'best' || name === 'worst'
      ? (['revenue', 'cost'] as const).flatMap((kind) => {
          const r = s.rates[kind];
          return [
            row(`growth_${kind}_month`, AS_OF, yyyymm(r.month), 'yyyymm', [], name),
            ...(r.bound === null ? [] : [row(`growth_${kind}_bound:${r.bound}`, AS_OF, 1, 'flag', [], name)]),
          ];
        })
      : []),
    // ADR-0101 · a raw rate beyond 20% either way, named by scenario and series. Not for the what-if:
    // its rates are the founder's own, and its saved rows are a fixed list.
    ...(name === 'custom'
      ? []
      : (['revenue', 'cost'] as const).flatMap((kind) =>
          s.rates[kind].overCap ? [row(`growth_${kind}_over_cap`, AS_OF, 1, 'flag', [], name)] : [],
        )),
    row(`projected_runway_status:${s.projectedRunway.status}`, AS_OF, 1, 'flag', [], name),
    row('projected_runway_month', AS_OF, yyyymm(s.projectedRunway.month), 'yyyymm', [], name),
    row('projected_runway_months_from_now', AS_OF, s.projectedRunway.monthsFromNow, 'count', [], name),
    row('lowest_projected_balance', AS_OF, s.lowestBalance.cents, 'cents', [], name),
    row('lowest_projected_balance_month', AS_OF, yyyymm(s.lowestBalance.month), 'yyyymm', [], name),
    row('cash_flow_positive_month', AS_OF, yyyymm(s.cashFlowPositiveMonth), 'yyyymm', [], name),
    ...s.months.flatMap((m) => [
      row('forecast_cash_revenue', m.month, m.cashRevenue, 'cents', [], name),
      row('forecast_cash_burn', m.month, m.cashBurn, 'cents', [], name),
      row('forecast_net_burn', m.month, m.netBurn, 'cents', [], name),
      row('forecast_ending_cash', m.month, m.endingCash, 'cents', [], name),
      row('forecast_revenue_rate_used', m.month, m.revenueRate.used, 'ppm', [], name),
      row('forecast_cost_rate_used', m.month, m.costRate.used, 'ppm', [], name),
      row('forecast_revenue_capped', m.month, m.revenueRate.capped ? 1 : 0, 'flag', [], name),
      row('forecast_cost_capped', m.month, m.costRate.capped ? 1 : 0, 'flag', [], name),
      ...(hireCost ? [row('forecast_hire_cost', m.month, m.hireCost, 'cents', [], name)] : []),
    ]),
  ];
}

/** S8.8.4 · The two insights: totals in their month (the month before's total in that month), then the movers. */
function insightRows(core: CoreRun): ResultRow[] {
  return INSIGHT_AREAS.flatMap((area) => {
    const i = core.insights[area];
    if (i === null) return [];
    const p = `insight_${area}`;
    return [
      row(`${p}_total`, i.period, i.total, 'cents'),
      row(`${p}_previous_total`, i.previousPeriod, i.previousTotal, 'cents'),
      row(`${p}_change`, i.period, i.change, 'cents'),
      row(`${p}_change_bp`, i.period, i.changeBp, 'bp'),
      row(`${p}_in_flight`, i.period, i.inFlight ? 1 : 0, 'flag'),
      ...i.movers.flatMap((m) => [
        row(`${p}_mover:${m.id}`, i.period, m.change, 'cents', m.sources, '', m.name),
        row(`${p}_mover_rank:${m.id}`, i.period, m.rank, 'count', m.sources, '', m.name),
        row(`${p}_mover_bp:${m.id}`, i.period, m.changeBp, 'bp', m.sources, '', m.name),
        row(`${p}_mover_previous:${m.id}`, i.period, m.previous, 'cents', m.sources, '', m.name),
        row(`${p}_mover_current:${m.id}`, i.period, m.current, 'cents', m.sources, '', m.name),
      ]),
    ];
  });
}

/** S8.8.5 · Each good-news item, filed by its plan's, vendor's or customer's ID. */
function goodNewsRows(core: CoreRun): ResultRow[] {
  return core.goodNews.flatMap((g) =>
    g.items.flatMap((item) => [
      row(`good_news_${g.kind}:${item.id}`, g.period, item.amount, 'cents', item.sources, '', item.name),
      row(`good_news_${g.kind}_rank:${item.id}`, g.period, item.rank, 'count', item.sources, '', item.name),
      ...(g.kind === 'annual_cash_forward'
        ? []
        : [
            row(
              `good_news_${g.kind}_bp:${item.id}`,
              g.period,
              item.amountBp,
              'bp',
              item.sources,
              '',
              item.name,
            ),
          ]),
    ]),
  );
}

/** S8.8.6 · Each AI or cloud vendor's spend in a month, and the month's total of both groups. */
function aiCloudRows(core: CoreRun): ResultRow[] {
  return core.aiCloudSpend.flatMap((m) => [
    ...m.vendors.map((v) =>
      row(`${v.group}_spend:${v.id}`, m.month, v.value, 'cents', v.sources, '', v.name),
    ),
    row(
      'ai_cloud_spend_total',
      m.month,
      m.total,
      'cents',
      m.vendors.flatMap((v) => v.sources),
    ),
  ]);
}

/** S8.8.1 · Each past cash call in the month it was made, and how many hit. Worked out from other numbers. */
function trackRecordRows(core: CoreRun): ResultRow[] {
  const t = core.trackRecord;
  return [
    ...t.calls.flatMap((c) => [
      row('track_record_projected_cash', c.month, c.projectedCash, 'cents'),
      row('track_record_actual_cash', c.month, c.actualCash, 'cents'),
      row('track_record_hit', c.month, c.hit ? 1 : 0, 'flag'),
    ]),
    row('track_record_calls', AS_OF, t.calls.length, 'count'),
    row('track_record_hits', AS_OF, t.hits, 'count'),
  ];
}

/** Named facts (5 Dec 2026) · Each bank account's balance, by the account's ID with its name shown (rules.md section 21). */
function accountRows(metric: string, period: string, balances: AccountBalance[]): ResultRow[] {
  return balances.map((a) =>
    row(`${metric}:${a.account_id}`, period, a.balance_cents, 'cents', [a.line_id], '', a.name),
  );
}

/** Named facts (5 Dec 2026) · Money in by QuickBooks customer, "no customer" filed under `none` (rules.md section 21). */
function customerRows(
  metric: string,
  period: string,
  parts: BurnMonth['cashRevenueByCustomer'],
): ResultRow[] {
  return parts
    .filter((c) => c.value !== 0)
    .map((c) =>
      row(`${metric}:${c.counterparty_id ?? NO_VENDOR_KEY}`, period, c.value, 'cents', c.sources, '', c.name),
    );
}

/** Named facts (5 Dec 2026) · Each customer's money in over the latest 12 complete months, and how many months that is. */
function customerYearRows(core: CoreRun): ResultRow[] {
  const year = computeCustomerYear(core.months.complete, core.burns);
  return [
    row('cash_revenue_12m_months', AS_OF, year.months.length, 'count'),
    ...customerRows('cash_revenue_by_customer_12m', AS_OF, year.byCustomer),
  ];
}

/** Every row of a run: today's numbers, runway and the forecast (all but S8.6's revenue check). */
export function coreResultRows(core: CoreRun): ResultRow[] {
  const rows: ResultRow[] = [];
  for (const month of core.months.complete) {
    const p = core.pnl[month]!;
    const b = core.burns[month]!;
    const u = core.uncategorised[month]!;
    rows.push(
      row(
        'cash_month_end',
        month,
        core.cash.monthEnd[month]!.value,
        'cents',
        core.cash.monthEnd[month]!.sources,
      ),
      ...accountRows('cash_month_end_by_account', month, core.cash.monthEndByAccount[month]!),
      row('income', month, p.income.value, 'cents', p.income.sources),
      row('cogs', month, p.cogs.value, 'cents', p.cogs.sources),
      row('expenses', month, p.expenses.value, 'cents', p.expenses.sources),
      row('other_income', month, p.otherIncome.value, 'cents', p.otherIncome.sources),
      row('other_expenses', month, p.otherExpenses.value, 'cents', p.otherExpenses.sources),
      row('net_income', month, p.netIncome, 'cents'),
      ...p.byCategory
        .filter((c) => c.value !== 0)
        .map((c) =>
          row(`expense_by_category:${c.account_id}`, month, c.value, 'cents', c.sources, '', c.name),
        ),
      ...p.byVendor
        .filter((v) => v.value !== 0)
        .map((v) =>
          row(
            `expense_by_vendor:${v.counterparty_id ?? NO_VENDOR_KEY}`,
            month,
            v.value,
            'cents',
            v.sources,
            '',
            v.name,
          ),
        ),
      row('gross_burn', month, p.grossBurn.value, 'cents', p.grossBurn.sources),
      row('cash_burn', month, b.cashBurn.value, 'cents', b.cashBurn.sources),
      row('cash_revenue', month, b.cashRevenue.value, 'cents', b.cashRevenue.sources),
      ...customerRows('cash_revenue_by_customer', month, b.cashRevenueByCustomer),
      row('operating_net_burn', month, b.operatingNetBurn.value, 'cents', b.operatingNetBurn.sources),
      row('net_cash_burn', month, b.netCashBurn.value, 'cents', b.netCashBurn.sources),
      row(
        'operating_cash_outflows',
        month,
        b.operatingCashOutflows.value,
        'cents',
        b.operatingCashOutflows.sources,
      ),
      row(
        'operating_cash_inflows',
        month,
        b.operatingCashInflows.value,
        'cents',
        b.operatingCashInflows.sources,
      ),
      row('financing_outflows', month, b.financingOutflows.value, 'cents', b.financingOutflows.sources),
      row('financing_inflows', month, b.financingInflows.value, 'cents', b.financingInflows.sources),
      row('investing_outflows', month, b.investingOutflows.value, 'cents', b.investingOutflows.sources),
      row('investing_inflows', month, b.investingInflows.value, 'cents', b.investingInflows.sources),
      row('card_payments', month, b.cardPayments.value, 'cents', b.cardPayments.sources),
      ...mrrRows(month, core.mrr[month]!, core),
      row('uncategorised_share', month, u.shareBp, 'bp', u.sources),
      row('uncategorised_flag', month, u.flagged ? 1 : 0, 'flag', u.sources),
      ...revenueCheckRows(month, core),
    );
  }
  if (core.months.current !== null)
    rows.push(...mrrRows(core.months.current, core.mrr[core.months.current]!, core));
  // S10 E0 · MRR growth, complete months only (Arnav, 2 Dec 2026: "Complete months only").
  rows.push(...mrrGrowth(core.months.complete, core.mrr).map((g) => row('mrr_growth', g.month, g.bp, 'bp')));

  rows.push(
    row('available_cash', AS_OF, core.cash.available.value, 'cents', core.cash.available.sources),
    ...accountRows('available_cash_by_account', AS_OF, core.cash.byAccount),
    ...customerYearRows(core),
    row('history_months', AS_OF, core.months.complete.length, 'count'),
    row(
      'possible_duplicate_pairs',
      AS_OF,
      core.lookAlikes.length,
      'count',
      core.lookAlikes.flatMap((d) => d.sources),
    ),
    ...core.lookAlikes.map((d) =>
      row(
        `possible_duplicate:${d.txn_id.replace(/^qb:txn:/, '')}`,
        AS_OF,
        d.amount_cents,
        'cents',
        d.sources,
      ),
    ),
    row(
      'possible_double_refund_pairs',
      AS_OF,
      core.doubleRefunds.length,
      'count',
      core.doubleRefunds.flatMap((d) => d.sources),
    ),
    ...core.doubleRefunds.map((d) =>
      row(
        `possible_double_refund:${d.refund_id.replace(/^stripe:refund:/, '')}`,
        AS_OF,
        d.amount_cents,
        'cents',
        d.sources,
      ),
    ),
    row(
      'opening_balance_entries',
      AS_OF,
      core.notices.openingBalanceTxnIds.length,
      'count',
      core.notices.openingBalanceTxnIds,
    ),
    row(
      'non_usd_ledger_lines',
      AS_OF,
      core.notices.nonUsdLineIds.length,
      'count',
      core.notices.nonUsdLineIds,
    ),
    row(
      'non_usd_stripe_invoices',
      AS_OF,
      core.notices.nonUsdStripeInvoiceIds.length,
      'count',
      core.notices.nonUsdStripeInvoiceIds,
    ),
    // S13 chunk C · Stripe rows a live company left out as test mode (rules.md 1.9); always 0 for a test company.
    row('test_mode_records', AS_OF, core.notices.testModeRowsIgnored, 'count'),
    row(
      'rollforward_breaks',
      AS_OF,
      core.dataChecks.rollForwardBreaks.length,
      'count',
      core.dataChecks.rollForwardBreaks.map((x) => x.line_id),
    ),
    row(
      'pnl_tieout_mismatches',
      AS_OF,
      core.dataChecks.pnlMismatches.length,
      'count',
      core.dataChecks.pnlMismatches.map((x) => x.report_row_id),
    ),
    row(
      'cash_tieout_mismatches',
      AS_OF,
      core.dataChecks.cashMismatches.length,
      'count',
      core.dataChecks.cashMismatches.map((x) => x.report_row_id),
    ),
    row('stripe_style_mrr', AS_OF, core.stripeMrr.stripeStyleMrr, 'cents', core.stripeMrr.stripeStyleSources),
    row('stripe_mrr_gap', AS_OF, core.stripeMrr.gapCents, 'cents'),
    ...core.stripeMrr.parts.map((p) =>
      row(`stripe_mrr_gap_${p.reason}:${p.subscriptionId}`, AS_OF, p.cents, 'cents', p.sources, '', p.name),
    ),
    ...forecastRows(core),
    ...insightRows(core),
    ...goodNewsRows(core),
    ...aiCloudRows(core),
    ...trackRecordRows(core),
  );
  return rows;
}

/** Order rows the way the answer key is ordered: metric, then period, then scenario, by code point. */
export function sortRows(rows: ResultRow[]): ResultRow[] {
  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...rows].sort(
    (a, b) => cmp(a.metric, b.metric) || cmp(a.period, b.period) || cmp(a.scenario, b.scenario),
  );
}
