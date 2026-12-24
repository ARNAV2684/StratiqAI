import {
  drillDown,
  evidenceCounts,
  latestRun as readLatestRun,
  type EngineReadSource,
  type EngineRunInfo,
  type SavedResult,
} from '@stratiq/db/engine-runs';
import type { Period, Scenario } from '../facts/types';
import {
  matchesName,
  NAMED_MATCHES_MAX,
  NAMED_MONTHS_MAX,
  OUT_OF_CASH,
  runwayPastForecast,
  selectMetricRows,
  type NotYet,
  type RunReader,
} from './reader';
import type { TrialHire, WhatIfReads, WhatIfTrial } from './what-ifs';
import type {
  ActionItem,
  AssumptionRow,
  CappedGrowthFlag,
  DecisionEvent,
  DriverSet,
  EngineUnit,
  MetricRow,
  NamedFigure,
  NamedKind,
  NamedMatch,
  RuleConstants,
  RunHeader,
  RunKind,
  GrowthWindow,
  ScenarioRow,
  SeriesRow,
  SourceRow,
  SyncSource,
} from './types';

/**
 * S11.1.1 · Nova's tools on the engine's real read API (`@stratiq/db/engine-runs`, S8.7).
 *
 * This adapter only looks numbers up in a saved run and puts them in the AI's shape. It never adds,
 * subtracts or averages a value (plan phase 5, rule 1; ADR-0090): what the engine did not save is
 * said to be missing, never worked out here. On the server the source is
 * `supabaseEngineReadSource(<the signed-in person's client>)`, so the database's policies keep every
 * read inside that person's company (S8.7.3, pgTAP 0017); the toolset adds its own check (S11.1.2).
 */

/** The fixed numbers of the rules (plan L13, L14), the same for every run of this rules family. */
export const ENGINE_RULES: RuleConstants = {
  forecastHorizonMonths: 24,
  averageWindowMonths: 6,
  projectionBaseMonths: 3,
  growthCapEarlyPpm: 200_000,
  growthCapLatePpm: 100_000,
  lowerConfidenceFromMonth: 13,
  duplicateWindowDays: 10,
  monthsPerYear: 12,
  topCustomersCounted: 5,
  revenueMismatchThresholdBp: 1000,
};

/**
 * What the engine and the rest of the app don't give Nova yet. Each tool answers with this message
 * instead of a guess; `arrives` names the piece of work that brings it (docs/ai/tools.md).
 */
export const NOT_AVAILABLE_YET = {
  // Read through S10's read API, which the server passes in (`whatIfs`); listed only when it doesn't.
  get_assumptions: {
    message: 'Your saved what-ifs are not available yet.',
    arrives: 'S10 (the what-if store), once the chat route passes its reads in',
  },
  get_decisions: {
    message: 'Your record of past decisions is not available yet.',
    arrives: 'S10 (the decisions record), once the chat route passes its reads in',
  },
  try_hire: {
    message: 'Trying a hire on your numbers is not available yet.',
    arrives: "S10's trial run, once the chat route passes it in (S11.8.7)",
  },
  get_action_items: {
    message: 'Action items are not available yet.',
    arrives: 'S13 (Action required), once the chat route passes its list in',
  },
  get_sync_status: {
    message:
      'The time of your last sync is not available yet. Every number still carries its "data as of" date.',
    arrives: 'the app wiring of the connections status (S11 screens, Wave 3)',
  },
  change_from_last_month: {
    message:
      'What changed from the month before is not available yet for this number (only for spending and MRR), so I can only show this month.',
    // Since S11.8.1 Nova reads the engine's saved insights (S8.8.4): Gross Burn and MRR. The engine saves
    // no other month-to-month change, so any other metric says this.
    arrives: 'a later engine piece that saves more changes (none planned yet)',
  },
} as const satisfies Record<string, NotYet>;

export interface EngineRunReaderOptions {
  source: EngineReadSource;
  /** The connections' sync status (S6.5, S7.6), when the app passes it; otherwise "not available yet". */
  syncStatus?: (companyId: string) => Promise<SyncSource[]>;
  /**
   * S10's read API for what-ifs and decisions (`decisionReads(<the signed-in person's client>)`), when the
   * server passes it; otherwise the founder's what-ifs and decisions are "not available yet".
   */
  whatIfs?: WhatIfReads;
  /**
   * The engine's trial on the latest saved run (S10's `trialRun`, bound to the signed-in person's read
   * source), when the server passes it; otherwise the hire question is "not available yet" (S11.8.7).
   */
  tryWhatIf?: WhatIfTrial;
  /**
   * The saved Action required list (S13), read as the signed-in person, when the server passes it;
   * otherwise action items are "not available yet".
   */
  actionItems?: (companyId: string, q: { status: ActionItem['status'] }) => Promise<ActionItem[]>;
}

const AS_OF = 'as-of';
const SCENARIO_NAME = { base: 'Base', best: 'Best', worst: 'Worst' } as const;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
/** A saved number's key, so a fact can open the rows behind it (`get_source_rows`). */
const REF_PREFIX = 'run:';
export const encodeRowsRef = (r: { metric: string; period: string; scenario: string }): string =>
  `${REF_PREFIX}${r.metric}|${r.period}|${r.scenario}`;
export function decodeRowsRef(ref: string): { metric: string; period: string; scenario: string } | null {
  if (!ref.startsWith(REF_PREFIX)) return null;
  const parts = ref.slice(REF_PREFIX.length).split('|');
  if (parts.length !== 3) return null;
  const [metric, period, scenario] = parts as [string, string, string];
  if (!metric || !(period === AS_OF || MONTH.test(period))) return null;
  if (!['', 'base', 'best', 'worst'].includes(scenario)) return null;
  return { metric, period, scenario };
}

/** What a run's header needs, read once per run. */
interface RunContext {
  info: EngineRunInfo;
  header: RunHeader;
  /** The forecast months in order (month 1 first). */
  forecastMonths: string[];
}

const toScenario = (s: string): Scenario => (s === 'base' || s === 'best' || s === 'worst' ? s : 'actual');
/**
 * The scenarios a run's ordinary reads may hold: actuals and Base, Best and Worst. A saved what-if's line
 * (scenario `custom`) is read only through S10's read API, and only when the founder asks about their
 * what-if (S11.2.5, S10.5.1): it never becomes a number of today.
 */
const STANDARD = new Set(['', 'base', 'best', 'worst']);
const STANDARD_SCENARIOS = ['base', 'best', 'worst'] as const;
const fromScenario = (s: Scenario | undefined): string | undefined =>
  s === undefined ? undefined : s === 'actual' ? '' : s;

/** The breakdowns `get_drivers` can give: each metric's saved keyed family. */
const BREAKDOWNS: Record<string, { prefix: string; when: 'complete_month' | 'to_date' | 'as_of' }> = {
  gross_burn: { prefix: 'expense_by_category:', when: 'complete_month' },
  mrr: { prefix: 'mrr_by_customer:', when: 'to_date' },
  arr: { prefix: 'mrr_by_customer:', when: 'to_date' },
  stripe_mrr_gap: { prefix: 'stripe_mrr_gap_', when: 'as_of' },
  // Named facts (rules.md 21, 5 Dec 2026): who paid the money in, and which bank account holds the cash.
  cash_revenue: { prefix: 'cash_revenue_by_customer:', when: 'complete_month' },
  cash_month_end: { prefix: 'cash_month_end_by_account:', when: 'complete_month' },
  available_cash: { prefix: 'available_cash_by_account:', when: 'as_of' },
};

/**
 * The changes from the month before that the engine saves (S8.8.4, rules §15): the spending insight is
 * Gross Burn's, the revenue insight MRR's. No other metric has a saved change, so none is said.
 */
const INSIGHT_OF: Partial<Record<string, 'spending' | 'revenue'>> = {
  gross_burn: 'spending',
  mrr: 'revenue',
};
/** The metrics whose change from the month before the engine saves. */
export const INSIGHT_METRICS: readonly string[] = Object.keys(INSIGHT_OF);

/**
 * Named facts (5 Dec 2026) · the saved families a name is looked up in, by the row's ID with its name as
 * the label (rules.md 21, 3, 5). `toDate`: the month under way is a figure to date (MRR's snapshot).
 */
const NAMED_FAMILIES: readonly { family: string; kind: NamedKind; toDate?: true }[] = [
  { family: 'cash_revenue_by_customer', kind: 'customer_money_in' },
  { family: 'cash_revenue_by_customer_12m', kind: 'customer_money_in' },
  { family: 'cash_month_end_by_account', kind: 'bank_account' },
  { family: 'available_cash_by_account', kind: 'bank_account' },
  { family: 'mrr_by_customer', kind: 'subscription_customer', toDate: true },
  { family: 'mrr_by_plan', kind: 'subscription_plan', toDate: true },
  { family: 'expense_by_vendor', kind: 'vendor' },
  { family: 'expense_by_category', kind: 'spending_category' },
];
/** The keyed row for money that names no one ("no customer", "no vendor"): never a name to find. */
const NO_NAME_KEY = 'none';

/** Why a part of the Stripe gap exists (rules §12), in plain English. */
const GAP_REASON: Record<string, string> = {
  discount: 'a discount Stripe leaves out',
  price: 'a price change',
  no_invoice: 'a subscription with no invoice yet',
  ended: 'a subscription that has ended',
};

/**
 * Make one reader per question (as the app's route does): it reads the latest run once and reuses it
 * for that question's tool calls, so a "Refresh now" between questions is always seen.
 */
export function engineRunReader(options: EngineRunReaderOptions): RunReader {
  const { source } = options;
  const contexts = new Map<string, Promise<RunContext | null>>();

  async function buildContext(companyId: string): Promise<RunContext | null> {
    const info = await readLatestRun(source, companyId);
    if (!info) return null;
    const asOfRows = await source.results(companyId, info.id, { period: AS_OF });
    const value = (metric: string, scenario = ''): number | null =>
      asOfRows.find((r) => r.metric === metric && r.scenario === scenario)?.value ?? null;
    const dataAsOf = info.asOf ?? info.createdAt.slice(0, 10);
    const synced = options.syncStatus ? await options.syncStatus(companyId) : [];
    const newestSync =
      synced
        .map((s) => s.lastSyncedAt)
        .filter((t): t is string => t !== null)
        .sort()
        .at(-1) ?? null;

    const endingCash = await source.results(companyId, info.id, {
      metric: 'forecast_ending_cash',
      scenario: 'base',
    });
    const forecastMonths = endingCash
      .map((r) => r.period)
      .filter((p) => MONTH.test(p))
      .sort();

    // Capped growth: from the engine's saved per-month cap flags.
    const cappedGrowth: CappedGrowthFlag[] = [];
    for (const what of ['revenue', 'cost'] as const) {
      const flags = await source.results(companyId, info.id, { metric: `forecast_${what}_capped` });
      for (const scenario of ['base', 'best', 'worst'] as const) {
        const capped = flags
          .filter((r) => r.scenario === scenario && r.value === 1)
          .map((r) => forecastMonths.indexOf(r.period) + 1)
          .filter((i) => i > 0);
        const rawPpm = value(`growth_${what}_raw`, scenario);
        for (const months of ['early', 'late'] as const) {
          const inPart = capped.some((i) =>
            months === 'early'
              ? i < ENGINE_RULES.lowerConfidenceFromMonth
              : i >= ENGINE_RULES.lowerConfidenceFromMonth,
          );
          if (!inPart || rawPpm === null) continue;
          cappedGrowth.push({
            what,
            scenario,
            months,
            rawPpm,
            capPpm: months === 'early' ? ENGINE_RULES.growthCapEarlyPpm : ENGINE_RULES.growthCapLatePpm,
          });
        }
      }
    }

    // What the engine withheld on the as-of date, with the reason in plain English.
    const unavailable: RunHeader['unavailable'] = [];
    for (const r of asOfRows) {
      if (r.value !== null) continue;
      // ADR-0101: an empty cash-flow-positive month means the case runs out instead; the runway rows say so.
      if (r.metric === 'cash_flow_positive_month') continue;
      const scenario = r.scenario as keyof typeof SCENARIO_NAME;
      const runwayRow =
        r.metric === 'projected_runway_month' || r.metric === 'projected_runway_months_from_now';
      const runsOutLater =
        runwayRow && value(`projected_runway_status:more_than_24_months`, r.scenario) === 1;
      // ADR-0101 (Spec section 5): cash lasts the forecast and the company turns cash-flow positive.
      const positiveBy =
        runwayRow && value(`projected_runway_status:cash_flow_positive`, r.scenario) === 1
          ? value('cash_flow_positive_month', r.scenario)
          : null;
      const outNow = runwayRow && value(`projected_runway_status:out_of_cash_now`, r.scenario) === 1;
      unavailable.push({
        metric: r.metric,
        reason: outNow
          ? OUT_OF_CASH
          : positiveBy !== null
            ? runwayPastForecast(SCENARIO_NAME[scenario], positiveBy)
            : runsOutLater
              ? runwayPastForecast(SCENARIO_NAME[scenario])
              : 'The engine could not work this out from the data it has (for example, too little history).',
      });
    }

    const header: RunHeader = {
      // The run's own company: the toolset stops the question if it is not the signed-in one.
      companyId: info.companyId,
      runId: info.id,
      kind: 'standard',
      rulesVersion: info.rulesVersion,
      createdAt: info.createdAt,
      dataAsOf,
      // The connections' own newest sync, when the app passes it; never the run's own time.
      lastSyncedAt: newestSync,
      rules: ENGINE_RULES,
      flags: {
        // Unknown stays unknown: no short-history note is made from a missing count.
        historyMonths: value('history_months'),
        cappedGrowth,
        // A count the engine did not save makes no note and is never said (the note needs a count above 0).
        nonUsd: {
          ledgerLines: value('non_usd_ledger_lines') ?? 0,
          stripeInvoices: value('non_usd_stripe_invoices') ?? 0,
        },
      },
      unavailable,
    };
    return { info, header, forecastMonths };
  }

  /** The run a header names, read once and reused for the rest of the question. */
  async function contextFor(companyId: string, runId?: string): Promise<RunContext | null> {
    let found = contexts.get(companyId);
    if (!found) {
      found = buildContext(companyId);
      contexts.set(companyId, found);
    }
    const ctx = await found;
    if (!ctx || (runId !== undefined && ctx.info.id !== runId)) return null;
    return ctx;
  }

  /** A saved number as the AI's row: same value, same unit, its period and confidence named. */
  function toRow(ctx: RunContext, r: SavedResult): MetricRow | null {
    if (r.value === null || r.unit === 'unavailable' || !STANDARD.has(r.scenario)) return null;
    const scenario = toScenario(r.scenario);
    let period: Period;
    let confidence: MetricRow['confidence'];
    let toDate = false;
    if (r.period === AS_OF) {
      period =
        scenario === 'actual'
          ? { kind: 'as_of', date: ctx.header.dataAsOf }
          : { kind: 'forecast', months: ctx.header.rules.forecastHorizonMonths };
      // A forecast answer that lands in the second year (a cash-out month, or the months to it, which
      // count from the same first month) is lower confidence, like the months it is read from.
      if (scenario !== 'actual') {
        const lateFrom = ctx.header.rules.lowerConfidenceFromMonth;
        const index =
          r.unit === 'yyyymm' && typeof r.value === 'number'
            ? ctx.forecastMonths.indexOf(
                `${Math.trunc(r.value / 100)}-${String(r.value % 100).padStart(2, '0')}`,
              ) + 1
            : r.metric === 'projected_runway_months_from_now' && typeof r.value === 'number'
              ? r.value
              : 0;
        if (index >= lateFrom) confidence = 'lower';
      }
      if (
        r.metric === 'current_runway_months' &&
        ctx.header.flags.historyMonths !== null &&
        ctx.header.flags.historyMonths < ctx.header.rules.averageWindowMonths
      )
        confidence = 'lower';
    } else if (scenario !== 'actual') {
      const index = ctx.forecastMonths.indexOf(r.period) + 1;
      if (index === 0) return null;
      period = { kind: 'forecast_month', month: r.period, index };
      confidence = index >= ctx.header.rules.lowerConfidenceFromMonth ? 'lower' : 'normal';
    } else if (r.period === ctx.header.dataAsOf.slice(0, 7)) {
      // The month under way: a figure to date (the MRR family only).
      period = { kind: 'as_of', date: ctx.header.dataAsOf };
      toDate = true;
    } else {
      period = { kind: 'month', month: r.period };
    }
    return {
      metric: r.metric,
      unit: r.unit as EngineUnit,
      value: r.value,
      period,
      scenario,
      ...(confidence ? { confidence } : {}),
      ...(toDate ? { toDate: true as const } : {}),
      rowsRef: encodeRowsRef(r),
    };
  }

  /** The cleaned rows behind a number, in the AI's shape, with names looked up (never computed). */
  async function toSourceRows(
    companyId: string,
    rows: { id: string; table: string | null; rows: Record<string, unknown>[] }[],
  ): Promise<SourceRow[]> {
    const flat = rows.flatMap((g) => g.rows.map((row) => ({ table: g.table, row })));
    const ids = (column: string) => [
      ...new Set(flat.map((f) => f.row[column]).filter((v): v is string => typeof v === 'string')),
    ];
    const names = new Map<string, string>();
    const lookUp = async (table: string, idsOf: string[], name: string) => {
      if (idsOf.length === 0) return;
      for (const r of await source.sourceRows(companyId, table, 'id', idsOf))
        if (typeof r.id === 'string' && typeof r[name] === 'string') names.set(r.id, r[name] as string);
    };
    await lookUp('counterparties', ids('counterparty_id'), 'name');
    await lookUp('stripe_customers', ids('customer_id'), 'name');
    await lookUp('qb_accounts', ids('account_id'), 'fully_qualified_name');
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    const firstDate = (row: Record<string, unknown>) =>
      text(
        row.txn_date ??
          row.invoice_date ??
          row.charge_date ??
          row.refund_date ??
          row.period_start_date ??
          row.start_date ??
          row.arrival_date ??
          row.created_date ??
          (typeof row.month === 'string' ? `${row.month}-01` : ''),
      );
    return flat.map(({ table, row }) => {
      const stripe = (table ?? '').startsWith('stripe_');
      const who = text(row.counterparty_id ?? row.customer_id);
      const amount = row.amount_net_cents ?? row.amount_cents ?? row.total_cents;
      return {
        id: text(row.id),
        companyId,
        source: stripe ? ('stripe' as const) : ('quickbooks' as const),
        date: firstDate(row),
        description: text(row.memo ?? row.txn_type ?? row.line_type ?? row.status ?? row.report ?? ''),
        counterparty: names.get(who) ?? text(row.name),
        ...(typeof row.account_id === 'string' && names.has(row.account_id)
          ? { account: names.get(row.account_id) as string }
          : {}),
        // A record with no amount or currency shows none: never a made-up $0.00 or a guessed USD.
        amountCents: typeof amount === 'number' ? amount : null,
        currency: text(row.currency).toUpperCase(),
      };
    });
  }

  /**
   * What moved a metric from the month before: the engine's saved insight (S8.8.4) with its top movers,
   * each with the month before's figure, this month's and the change. Null when the engine saved no
   * insight for that month.
   */
  async function moversOf(
    ctx: RunContext,
    area: 'spending' | 'revenue',
    metric: string,
    month: string | undefined,
  ): Promise<DriverSet | null> {
    const { companyId, id: runId } = ctx.info;
    const p = `insight_${area}`;
    const one = async (name: string) =>
      (await source.results(companyId, runId, { metric: name, scenario: '' })).filter(
        (r) => r.value !== null,
      );
    const change = (await one(`${p}_change`)).find((r) => month === undefined || r.period === month);
    if (!change) return null;
    const previous = (await one(`${p}_previous_total`))[0];
    const all = await source.results(companyId, runId, {
      metricPrefix: `${p}_mover`,
      period: change.period,
      scenario: '',
    });
    const part = (kind: string, id: string) =>
      all.find((r) => r.metric === `${p}_mover${kind}:${id}`)?.value ?? undefined;
    const movers = all
      .filter((r) => r.metric.startsWith(`${p}_mover:`) && r.value !== null)
      .map((r) => ({ row: r, id: r.metric.slice(`${p}_mover:`.length) }))
      // A mover is always saved with this month's figure; one without it is left out, never zero-filled.
      .filter(({ id }) => part('_current', id) !== undefined)
      // By the engine's saved rank (1 is the biggest mover); every mover is saved with one.
      .sort((a, b) => (part('_rank', a.id) ?? Infinity) - (part('_rank', b.id) ?? Infinity));
    const asOfMonth = change.period === ctx.header.dataAsOf.slice(0, 7);
    return {
      metric,
      month: change.period,
      ...(asOfMonth ? { period: { kind: 'as_of', date: ctx.header.dataAsOf } as const } : {}),
      ...(previous ? { comparedTo: previous.period } : {}),
      totalDeltaCents: change.value as number,
      totalRowsRef: encodeRowsRef(change),
      items: movers.map(({ row, id }) => {
        const current = part('_current', id);
        const prior = part('_previous', id);
        return {
          name: row.label || 'no name in the books',
          currentCents: current as number,
          ...(prior !== undefined ? { priorCents: prior } : {}),
          deltaCents: row.value as number,
          rowsRef: encodeRowsRef(row),
        };
      }),
    };
  }

  const notAvailableYet: Partial<Record<string, NotYet>> = { ...NOT_AVAILABLE_YET };
  if (options.syncStatus) delete notAvailableYet.get_sync_status;
  if (options.actionItems) delete notAvailableYet.get_action_items;
  const { tryWhatIf } = options;
  if (tryWhatIf) delete notAvailableYet.try_hire;
  const { whatIfs } = options;
  if (whatIfs) {
    delete notAvailableYet.get_assumptions;
    delete notAvailableYet.get_decisions;
  }

  /** A scenario's forecast line from its saved as-of numbers; null when the run has no such line. */
  function scenarioRow(
    scenario: ScenarioRow['scenario'],
    asOf: { metric: string; value: number | null }[],
    windows: { metric: string; value: number | null }[],
    capped: boolean,
  ): ScenarioRow | null {
    const of = (metric: string) => asOf.find((r) => r.metric === metric)?.value ?? null;
    const revenue = of('growth_revenue_raw');
    const cost = of('growth_cost_raw');
    if (revenue === null || cost === null) return null;
    // Which window a rate was taken from: the one saved window holding exactly that rate (a lookup,
    // never a sum); null when none or more than one does. Base's own window comes first, since a history
    // under 13 months gives the last 12 changes and the whole history the same rate (ADR-0111).
    const windowOf = (what: 'revenue' | 'cost', rate: number) => {
      const holds = (w: GrowthWindow) =>
        windows.find((r) => r.metric === `growth_${what}_window:${w}`)?.value === rate;
      if (holds('last12')) return 'last12';
      const found = (['3m', '6m', 'full'] as const).filter(holds);
      return found.length === 1 ? (found[0] ?? null) : null;
    };
    return {
      scenario,
      revenueGrowthPpm: revenue,
      costGrowthPpm: cost,
      revenueWindow: scenario === 'custom' ? null : windowOf('revenue', revenue),
      costWindow: scenario === 'custom' ? null : windowOf('cost', cost),
      baseChanges: windows.find((r) => r.metric === 'growth_base_changes')?.value ?? null,
      revenueMonth: of('growth_revenue_month'),
      costMonth: of('growth_cost_month'),
      runwayMonthsFromNow: of('projected_runway_months_from_now'),
      runwayMonth: of('projected_runway_month'),
      outOfCashNow: of('projected_runway_status:out_of_cash_now') === 1,
      cashFlowPositiveMonth: of('cash_flow_positive_month'),
      lowestBalanceCents: of('lowest_projected_balance'),
      lowestBalanceMonth: of('lowest_projected_balance_month'),
      capped,
    };
  }

  return {
    notAvailableYet,

    async latestRun(companyId: string, kind: RunKind) {
      // A saved what-if's line is saved with every run (S10, "Redraw on new numbers"), so it is read
      // from the latest run, through S10's reads only.
      if (kind === 'custom' && !whatIfs) return null;
      return (await contextFor(companyId))?.header ?? null;
    },

    async metrics(companyId, runId, q) {
      const ctx = await contextFor(companyId, runId);
      if (!ctx || q.metric.includes('.')) return [];
      if (q.scenario === 'custom') return [];
      const scenario = fromScenario(q.scenario);
      const saved = await source.results(companyId, runId, {
        metric: q.metric,
        ...(scenario !== undefined ? { scenario } : {}),
      });
      const rows = saved.map((r) => toRow(ctx, r)).filter((r): r is MetricRow => r !== null);
      const area = INSIGHT_OF[q.metric];
      if (q.includeChange && area && (scenario === undefined || scenario === '')) {
        // The saved change and its share, filed under the metric they belong to; the rows they open
        // are the insight's own (S8.8.4).
        for (const [part, as] of [
          ['change', 'change_mom'],
          ['change_bp', 'change_mom_pct'],
        ] as const)
          for (const r of await source.results(companyId, runId, {
            metric: `insight_${area}_${part}`,
            scenario: '',
          })) {
            const row = toRow(ctx, r);
            if (row) rows.push({ ...row, metric: `${q.metric}.${as}` });
          }
      }
      return selectMetricRows(rows, q);
    },

    async series(companyId, runId, q) {
      const ctx = await contextFor(companyId, runId);
      if (!ctx || q.scenario === 'custom') return null;
      const wanted = fromScenario(q.scenario);
      const saved = await source.results(companyId, runId, { metric: q.metric });
      const tryScenario = (s: string) =>
        saved
          .filter((r) => r.scenario === s && r.period !== AS_OF)
          .map((r) => toRow(ctx, r))
          .filter((r): r is MetricRow => r !== null);
      let scenario = wanted ?? '';
      let rows = tryScenario(scenario);
      if (rows.length === 0 && wanted === undefined) rows = tryScenario((scenario = 'base'));
      const monthOf = (p: Period) =>
        p.kind === 'month' || p.kind === 'forecast_month'
          ? p.month
          : p.kind === 'as_of'
            ? p.date.slice(0, 7)
            : '';
      rows = rows
        .filter(
          (r) =>
            (!q.fromMonth || monthOf(r.period) >= q.fromMonth) &&
            (!q.toMonth || monthOf(r.period) <= q.toMonth),
        )
        .sort((a, b) => monthOf(a.period).localeCompare(monthOf(b.period)));
      const unit = rows[0]?.unit;
      if (!unit || !['cents', 'bp', 'ppm', 'months_x100', 'count'].includes(unit)) return null;
      return {
        metric: q.metric,
        scenario: toScenario(scenario),
        unit: unit as SeriesRow['unit'],
        points: rows.map((r) => ({
          period: r.period,
          value: Number(r.value),
          ...(r.confidence ? { confidence: r.confidence } : {}),
        })),
      };
    },

    async drivers(companyId, runId, q): Promise<DriverSet | null> {
      const ctx = await contextFor(companyId, runId);
      const area = INSIGHT_OF[q.metric];
      if (ctx && q.includeChange && area) {
        const movers = await moversOf(ctx, area, q.metric, q.month);
        if (movers) return movers;
      }
      const breakdown = BREAKDOWNS[q.metric];
      if (!ctx || !breakdown) return null;
      let period: string;
      if (breakdown.when === 'as_of') period = AS_OF;
      else if (q.month) period = q.month;
      else if (breakdown.when === 'to_date') period = ctx.header.dataAsOf.slice(0, 7);
      else {
        const months = (await source.results(companyId, runId, { metric: q.metric, scenario: '' }))
          .map((r) => r.period)
          .filter((p) => MONTH.test(p))
          .sort();
        period = months.at(-1) ?? '';
      }
      if (!period) return null;
      const parts = (
        await source.results(companyId, runId, { metricPrefix: breakdown.prefix, period, scenario: '' })
      )
        .filter((r) => r.value !== null && r.value !== 0)
        .sort(
          (a, b) =>
            Math.abs(b.value as number) - Math.abs(a.value as number) || a.label.localeCompare(b.label),
        )
        .slice(0, 10);
      if (parts.length === 0) return null;
      const asOfDate = period === AS_OF || period === ctx.header.dataAsOf.slice(0, 7);
      return {
        metric: q.metric,
        month: period === AS_OF ? ctx.header.dataAsOf.slice(0, 7) : period,
        ...(asOfDate ? { period: { kind: 'as_of', date: ctx.header.dataAsOf } as const } : {}),
        items: parts.map((r) => {
          const reason =
            breakdown.prefix === 'stripe_mrr_gap_'
              ? GAP_REASON[r.metric.slice(breakdown.prefix.length).split(':')[0] ?? '']
              : undefined;
          return {
            name: r.label || 'no name in the books',
            currentCents: r.value as number,
            ...(reason ? { reason } : {}),
            rowsRef: encodeRowsRef(r),
          };
        }),
      };
    },

    async sourceRows(companyId, runId, q) {
      const ctx = await contextFor(companyId, runId);
      const key = decodeRowsRef(q.rowsRef);
      if (!ctx || !key) return { rows: [], totalRows: 0 };
      const found = await drillDown(source, ctx.info, key, { page: q.page - 1, pageSize: q.pageSize });
      return { rows: await toSourceRows(companyId, found.sources.rows), totalRows: found.sources.total };
    },

    async evidence(companyId, runId, rowsRef) {
      const ctx = await contextFor(companyId, runId);
      const key = decodeRowsRef(rowsRef);
      if (!ctx || !key) return null;
      const counts = await evidenceCounts(source, ctx.info, key);
      return {
        quickbooksRows: counts.quickbooksRows,
        stripeRows: counts.stripeRows,
        stripeInvoices: counts.stripeInvoices,
      };
    },

    async scenarios(companyId, runId) {
      const ctx = await contextFor(companyId, runId);
      if (!ctx) return [];
      const asOf = await source.results(companyId, runId, { period: AS_OF });
      const windows = asOf.filter((r) => r.scenario === '');
      const rows: ScenarioRow[] = [];
      for (const s of STANDARD_SCENARIOS) {
        const capped = ctx.header.flags.cappedGrowth.some((c) => c.scenario === s);
        const row = scenarioRow(
          s,
          asOf.filter((r) => r.scenario === s),
          windows,
          capped,
        );
        if (row) rows.push(row);
      }
      if (whatIfs) {
        const line = await whatIfs.customSeries(companyId, runId);
        const row = scenarioRow('custom', line.asOf, [], false);
        if (row) rows.push(row);
      }
      return rows;
    },

    async assumptions(companyId, q): Promise<AssumptionRow[]> {
      if (!whatIfs) return [];
      const versions = await whatIfs.assumptionVersions(companyId, { limit: q.limit });
      return versions.map((v) => ({ ...v, companyId }));
    },

    async decisions(companyId, q): Promise<DecisionEvent[]> {
      if (!whatIfs) return [];
      const { events } = await whatIfs.decisionEvents(companyId, {
        ...(q.kind ? { kinds: [q.kind] } : {}),
        limit: q.limit,
      });
      return events.map((e) => ({ ...e, companyId }));
    },

    ...(whatIfs?.decisionOutcomes
      ? {
          decisionOutcomes: async (companyId: string, q: { limit: number }) =>
            (await whatIfs.decisionOutcomes!(companyId, { limit: q.limit })).outcomes.map((o) => ({
              ...o,
              companyId,
            })),
        }
      : {}),

    ...(tryWhatIf
      ? { tryWhatIf: (companyId: string, whatIf: { hires: TrialHire[] }) => tryWhatIf(companyId, whatIf) }
      : {}),

    async actionItems(companyId, q) {
      return options.actionItems ? options.actionItems(companyId, { status: q.status ?? 'open' }) : [];
    },

    async syncStatus(companyId) {
      return options.syncStatus ? options.syncStatus(companyId) : [];
    },

    async named(companyId, runId, q): Promise<NamedMatch[]> {
      const ctx = await contextFor(companyId, runId);
      if (!ctx) return [];
      const asOfMonth = ctx.header.dataAsOf.slice(0, 7);
      const matches = new Map<string, NamedMatch>();
      for (const { family, kind, toDate } of NAMED_FAMILIES) {
        const rows = (
          await source.results(companyId, runId, { metricPrefix: `${family}:`, scenario: '' })
        ).filter((r) => {
          const id = r.metric.slice(family.length + 1);
          if (id === NO_NAME_KEY || r.value === null || !matchesName(r.label, q.name)) return false;
          if (r.period === AS_OF) return true;
          return (!q.fromMonth || r.period >= q.fromMonth) && (!q.toMonth || r.period <= q.toMonth);
        });
        const byId = new Map<string, SavedResult[]>();
        for (const r of rows) {
          const id = r.metric.slice(family.length + 1);
          byId.set(id, [...(byId.get(id) ?? []), r]);
        }
        for (const [id, list] of byId) {
          const key = `${kind}|${id}`;
          const match = matches.get(key) ?? { kind, name: list[0]!.label, id, figures: [] };
          // The latest months only, oldest first; a figure on the as-of date is always kept.
          const monthly = list
            .filter((r) => MONTH.test(r.period))
            .sort((a, b) => a.period.localeCompare(b.period))
            .slice(-NAMED_MONTHS_MAX);
          for (const r of [...monthly, ...list.filter((x) => x.period === AS_OF)]) {
            const period: Period =
              r.period === AS_OF || (toDate && r.period === asOfMonth)
                ? { kind: 'as_of', date: ctx.header.dataAsOf }
                : { kind: 'month', month: r.period };
            const figure: NamedFigure = {
              family,
              metric: r.metric,
              period,
              valueCents: r.value as number,
              rowsRef: encodeRowsRef(r),
            };
            match.figures.push(figure);
          }
          matches.set(key, match);
        }
      }
      const found = [...matches.values()].slice(0, NAMED_MATCHES_MAX);
      if (found.some((m) => m.figures.some((f) => f.family === 'cash_revenue_by_customer_12m'))) {
        const [count] = await source.results(companyId, runId, {
          metric: 'cash_revenue_12m_months',
          period: AS_OF,
          scenario: '',
        });
        if (count?.value != null)
          for (const m of found)
            if (m.figures.some((f) => f.family === 'cash_revenue_by_customer_12m'))
              m.yearMonths = count.value;
      }
      return found;
    },
  };
}
