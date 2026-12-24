import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Period } from '../facts/types';
import type { CompanyData } from '../run/reader';
import { runwayPastForecast } from '../run/reader';
import type {
  AssumptionRow,
  ActionItem,
  CappedGrowthFlag,
  DecisionEvent,
  DriverSet,
  EngineUnit,
  GrowthWindow,
  MetricRow,
  RuleConstants,
  RunFacts,
  ScenarioRow,
  SeriesRow,
  SourceRow,
  SyncSource,
} from '../run/types';

/**
 * The practice company (Fernhollow Software) as a saved run, for the AI CFO's tests and the eval.
 * Stabilization ST5, 19 Nov 2026: this replaces the hand-written run whose numbers (MRR $54.6k)
 * were not the practice company's.
 *
 * Every number comes from `docs/data/answer-key.csv`, the independently worked expected output of
 * the engine (the engine core matches it to the cent: packages/engine golden test). Records come
 * from the practice company's canonical files in `fixtures/practice-company/canonical/`. Two things
 * are stand-ins until the engine saves them, and say so where they are made:
 *   - `<metric>.change_mom` and `.change_mom_pct` (S8 adds them; docs/ai/engine-contract.md);
 *   - the Custom run (Custom scenarios arrive in S10).
 * Test-only: not exported from the package index.
 */

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const CANONICAL = join(REPO_ROOT, 'fixtures', 'practice-company', 'canonical');

interface KeyRow {
  metric: string;
  period: string;
  scenario: string;
  value: number | null;
  unit: string;
  /** The name a screen shows, for a keyed row (keys are IDs since 29 Nov 2026: "By ID, name shown"). */
  label: string;
}

function readAnswerKey(): KeyRow[] {
  const text = readFileSync(join(REPO_ROOT, 'docs', 'data', 'answer-key.csv'), 'utf8').replace(/\r\n/g, '\n');
  const [, ...lines] = text.trimEnd().split('\n');
  return lines.map((line) => {
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i] as string;
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') {
        cells.push(cell);
        cell = '';
      } else cell += ch;
    }
    cells.push(cell);
    const [metric, period, scenario, value, unit, label = ''] = cells as [
      string,
      string,
      string,
      string,
      string,
      string?,
    ];
    return { metric, period, scenario, value: value === '' ? null : Number(value), unit, label };
  });
}

const KEY = readAnswerKey();
const KEY_INDEX = new Map(KEY.map((r) => [`${r.metric}|${r.period}|${r.scenario}`, r]));

/** One value from the answer key; throws when the key has no such row (a broken fixture must be loud). */
function key(metric: string, period: string, scenario = ''): number {
  const row = KEY_INDEX.get(`${metric}|${period}|${scenario}`);
  if (!row || row.value === null)
    throw new Error(`answer key has no value for ${metric} ${period} ${scenario}`);
  return row.value;
}
const keyOrNull = (metric: string, period: string, scenario = ''): number | null =>
  KEY_INDEX.get(`${metric}|${period}|${scenario}`)?.value ?? null;

/** The shown name of a keyed family member (`mrr_by_customer:<id>`), from any of its rows. */
const nameOf = (metric: string): string =>
  KEY.find((r) => r.metric === metric && r.label !== '')?.label ?? '';

const readCanonical = <T>(file: string): T[] =>
  JSON.parse(readFileSync(join(CANONICAL, `${file}.json`), 'utf8')) as T[];

export const FIXTURE_COMPANY_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_COMPANY_ID = '22222222-2222-4222-8222-222222222222';
export const FIXTURE_RUN_ID = 'run_0042';
export const FIXTURE_CUSTOM_RUN_ID = 'run_0043';
export const FIXTURE_NOW = new Date('2026-11-19T09:00:00Z');

/** The as-of date, the latest complete month and the one before it. */
export const AS_OF = '2026-11-19';
export const LATEST = '2026-10';
export const PREVIOUS = '2026-09';
export const CURRENT = '2026-11';

export const FIXTURE_RULES: RuleConstants = {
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

const MONTHS = ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'] as const;
const HISTORY_METRICS = [
  'cash_revenue',
  'cash_burn',
  'net_cash_burn',
  'gross_burn',
  'operating_net_burn',
  'income',
  'mrr',
  'arr',
] as const;

const month = (m: string): Period => ({ kind: 'month', month: m });
const asOf: Period = { kind: 'as_of', date: AS_OF };
const forecast: Period = { kind: 'forecast', months: 24 };
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Half away from zero, as the engine rounds (ADR-0057). Test data construction only. */
const roundHalfAway = (x: number) => Math.sign(x) * Math.round(Math.abs(x));

function historyRows(): MetricRow[] {
  const rows: MetricRow[] = [];
  for (const metric of HISTORY_METRICS) {
    for (const m of MONTHS)
      rows.push({
        metric,
        unit: 'cents',
        value: key(metric, m),
        period: month(m),
        scenario: 'actual',
        rowsRef: `${metric}:${m}`,
      });
    // STAND-IN until S8 saves change facts (docs/ai/engine-contract.md). Made here, in test data,
    // from two answer-key values; the AI package itself never subtracts.
    const now = key(metric, LATEST);
    const before = key(metric, PREVIOUS);
    rows.push(
      {
        metric: `${metric}.change_mom`,
        unit: 'cents',
        value: now - before,
        period: month(LATEST),
        scenario: 'actual',
      },
      {
        metric: `${metric}.change_mom_pct`,
        unit: 'bp',
        value: before === 0 ? 0 : roundHalfAway(((now - before) * 10_000) / Math.abs(before)),
        period: month(LATEST),
        scenario: 'actual',
      },
    );
  }
  return rows;
}

const pointUnit = (unit: string): EngineUnit => unit as EngineUnit;

function asOfRows(): MetricRow[] {
  const one = (metric: string, period: string, p: Period, rowsRef?: string): MetricRow => {
    const row = KEY_INDEX.get(`${metric}|${period}|`);
    if (!row || row.value === null) throw new Error(`answer key has no ${metric} ${period}`);
    return {
      metric,
      unit: pointUnit(row.unit),
      value: row.value,
      period: p,
      scenario: 'actual',
      ...(rowsRef ? { rowsRef } : {}),
    };
  };
  return [
    one('available_cash', 'as-of', asOf, `available_cash:${AS_OF}`),
    one('current_runway_average_net_cash_burn', 'as-of', asOf),
    one('current_runway_months', 'as-of', asOf),
    one('stripe_style_mrr', 'as-of', asOf),
    one('history_months', 'as-of', asOf),
    // The current month to date: two customers paid on 16 November and cancelled.
    one('mrr', CURRENT, asOf),
    one('arr', CURRENT, asOf),
    one('churned_mrr', CURRENT, asOf, `churned_mrr:${CURRENT}`),
    one('mrr_churn_rate', CURRENT, asOf),
    one('customer_churn_rate', CURRENT, asOf),
    one('new_mrr', CURRENT, asOf),
    one('expansion_mrr', CURRENT, asOf),
    one('contraction_mrr', CURRENT, asOf),
    one('active_customers', CURRENT, asOf),
    one('top_customer_concentration', CURRENT, asOf),
    one('top5_concentration', CURRENT, asOf),
  ];
}

/**
 * Which window gave a scenario's rate (ADR-0054): the window whose rate equals it, Base's own `last12` first (ADR-0111).
 * Worst and Best from a single month of the last 6 (rules.md section 11, since 4 Dec 2026) record `6m`,
 * as the engine does; when they took Base's rate, Base's window.
 */
function windowOf(kind: 'revenue' | 'cost', rate: number, scenario: string): GrowthWindow {
  if (scenario !== 'base' && keyOrNull(`growth_${kind}_month`, 'as-of', scenario) !== null) return '6m';
  const order: GrowthWindow[] = ['last12', '6m', '3m', 'full'];
  const found = order.find((w) => keyOrNull(`growth_${kind}_window:${w}`, 'as-of') === rate);
  if (!found) throw new Error(`no growth window gives ${kind} ${rate} for ${scenario}`);
  return found;
}

const SCENARIOS = ['base', 'best', 'worst'] as const;

function scenarioRows(): ScenarioRow[] {
  return SCENARIOS.map((s) => {
    const revenue = key('growth_revenue_raw', 'as-of', s);
    const cost = key('growth_cost_raw', 'as-of', s);
    const capped = KEY.some(
      (r) => r.scenario === s && /^forecast_(revenue|cost)_capped$/.test(r.metric) && r.value === 1,
    );
    return {
      scenario: s,
      revenueGrowthPpm: revenue,
      costGrowthPpm: cost,
      revenueWindow: windowOf('revenue', revenue, s),
      costWindow: windowOf('cost', cost, s),
      baseChanges: key('growth_base_changes', 'as-of'),
      revenueMonth: s === 'base' ? null : keyOrNull('growth_revenue_month', 'as-of', s),
      costMonth: s === 'base' ? null : keyOrNull('growth_cost_month', 'as-of', s),
      runwayMonthsFromNow: keyOrNull('projected_runway_months_from_now', 'as-of', s),
      runwayMonth: keyOrNull('projected_runway_month', 'as-of', s),
      cashFlowPositiveMonth: keyOrNull('cash_flow_positive_month', 'as-of', s),
      lowestBalanceCents: keyOrNull('lowest_projected_balance', 'as-of', s),
      lowestBalanceMonth: keyOrNull('lowest_projected_balance_month', 'as-of', s),
      capped,
    };
  });
}

const SCENARIO_WORD = { base: 'Base', best: 'Best', worst: 'Worst', custom: 'Custom' } as const;

/** ADR-0101: the run-out rows a cash-flow-positive scenario leaves empty, with the database reader's reason. */
function runwayWithheld(): { metric: string; reason: string }[] {
  return scenarioRows().flatMap((s) =>
    s.cashFlowPositiveMonth == null
      ? []
      : ['projected_runway_months_from_now', 'projected_runway_month'].map((metric) => ({
          metric,
          reason: runwayPastForecast(SCENARIO_WORD[s.scenario], s.cashFlowPositiveMonth!),
        })),
  );
}

function scenarioMetricRows(): MetricRow[] {
  const rows: MetricRow[] = [];
  for (const s of scenarioRows()) {
    const x = { period: forecast, scenario: s.scenario } as const;
    rows.push(
      { metric: 'growth_revenue_raw', unit: 'ppm', value: s.revenueGrowthPpm, ...x },
      { metric: 'growth_cost_raw', unit: 'ppm', value: s.costGrowthPpm, ...x },
    );
    if (s.runwayMonthsFromNow !== null && s.runwayMonth !== null)
      rows.push(
        { metric: 'projected_runway_months_from_now', unit: 'count', value: s.runwayMonthsFromNow, ...x },
        { metric: 'projected_runway_month', unit: 'yyyymm', value: s.runwayMonth, ...x },
      );
    if (s.cashFlowPositiveMonth != null)
      rows.push({ metric: 'cash_flow_positive_month', unit: 'yyyymm', value: s.cashFlowPositiveMonth, ...x });
    if (s.lowestBalanceCents !== null)
      rows.push({ metric: 'lowest_projected_balance', unit: 'cents', value: s.lowestBalanceCents, ...x });
    if (s.lowestBalanceMonth !== null)
      rows.push({
        metric: 'lowest_projected_balance_month',
        unit: 'yyyymm',
        value: s.lowestBalanceMonth,
        ...x,
      });
  }
  return rows;
}

/** Months the forecast covers, in order, from the answer key's own rows. */
const FORECAST_MONTHS = [
  ...new Set(
    KEY.filter((r) => r.metric === 'forecast_ending_cash' && r.scenario === 'base').map((r) => r.period),
  ),
].sort();

function forecastSeries(): SeriesRow[] {
  return SCENARIOS.map((s) => ({
    metric: 'forecast_ending_cash',
    scenario: s,
    unit: 'cents',
    points: FORECAST_MONTHS.map((m, i) => ({
      period: { kind: 'forecast_month', month: m, index: i + 1 } as const,
      value: key('forecast_ending_cash', m, s),
      confidence: i + 1 >= FIXTURE_RULES.lowerConfidenceFromMonth ? ('lower' as const) : ('normal' as const),
    })),
  }));
}

function historySeries(): SeriesRow[] {
  return HISTORY_METRICS.map((metric) => ({
    metric,
    scenario: 'actual',
    unit: 'cents',
    points: MONTHS.map((m) => ({ period: month(m), value: key(metric, m) })),
  }));
}

/** Capped-growth flags from the answer key's per-month cap flags. */
function cappedFlags(): CappedGrowthFlag[] {
  const flags: CappedGrowthFlag[] = [];
  for (const s of SCENARIOS)
    for (const what of ['revenue', 'cost'] as const) {
      const capped = KEY.filter(
        (r) => r.metric === `forecast_${what}_capped` && r.scenario === s && r.value === 1,
      ).map((r) => FORECAST_MONTHS.indexOf(r.period) + 1);
      for (const part of ['early', 'late'] as const) {
        const inPart = capped.filter((i) => (part === 'early' ? i <= 12 : i > 12));
        if (inPart.length === 0) continue;
        flags.push({
          what,
          scenario: s,
          months: part,
          rawPpm: key(`growth_${what}_raw`, 'as-of', s),
          capPpm: part === 'early' ? FIXTURE_RULES.growthCapEarlyPpm : FIXTURE_RULES.growthCapLatePpm,
        });
      }
    }
  return flags;
}

// ---------------------------------------------------------------------------------------------
// Drivers and the records behind them
// ---------------------------------------------------------------------------------------------

interface Account {
  id: string;
  fully_qualified_name: string;
}
interface LedgerLine {
  id: string;
  account_id: string;
  txn_date: string;
  amount_cents: number;
  counterparty_id: string | null;
  memo: string | null;
  currency: string;
}
interface Counterparty {
  id: string;
  name: string;
}
interface Subscription {
  id: string;
  customer_id: string;
  ended_date: string | null;
}
interface Customer {
  id: string;
  name: string;
}

/** The gross-burn driver categories whose records are loaded (the top movers, by size of change). */
function categoryChanges() {
  const metrics = [
    ...new Set(
      KEY.filter(
        (r) => r.metric.startsWith('expense_by_category:') && (r.period === LATEST || r.period === PREVIOUS),
      ).map((r) => r.metric),
    ),
  ];
  return metrics
    .map((metric) => {
      const current = keyOrNull(metric, LATEST) ?? 0;
      const prior = keyOrNull(metric, PREVIOUS) ?? 0;
      return { name: nameOf(metric), current, prior, delta: current - prior };
    })
    .filter((c) => c.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.name.localeCompare(b.name))
    .slice(0, 4);
}

/** The drill-down every test plants rows into: the gross-burn category with the most records in October. */
export const FIXTURE_DRILL_CATEGORY = 'Advertising & Marketing';
export const FIXTURE_DRILL_REF = `gross_burn:${LATEST}:${slug(FIXTURE_DRILL_CATEGORY)}`;

function ledgerRows(category: string): SourceRow[] {
  const account = readCanonical<Account>('qb_accounts').find((a) => a.fully_qualified_name === category);
  if (!account) return [];
  const names = new Map(readCanonical<Counterparty>('counterparties').map((c) => [c.id, c.name]));
  return readCanonical<LedgerLine>('qb_ledger_lines')
    .filter((l) => l.account_id === account.id && l.txn_date.startsWith(LATEST))
    .map((l) => ({
      id: l.id,
      companyId: FIXTURE_COMPANY_ID,
      source: 'quickbooks' as const,
      date: l.txn_date,
      description: l.memo ?? '',
      counterparty: (l.counterparty_id && names.get(l.counterparty_id)) || '',
      account: category,
      amountCents: l.amount_cents,
      currency: l.currency.toUpperCase(),
    }));
}

function churnRows(): SourceRow[] {
  const names = new Map(readCanonical<Customer>('stripe_customers').map((c) => [c.id, c.name]));
  return readCanonical<Subscription>('stripe_subscriptions')
    .filter((s) => s.ended_date?.startsWith(CURRENT))
    .map((s) => {
      const name = names.get(s.customer_id) ?? '';
      return {
        id: s.id,
        companyId: FIXTURE_COMPANY_ID,
        source: 'stripe' as const,
        date: s.ended_date as string,
        description: 'Subscription ended',
        counterparty: name,
        amountCents: key(`mrr_by_customer:${s.customer_id}`, LATEST),
        currency: 'USD',
      };
    });
}

function drivers(): DriverSet[] {
  const cats = categoryChanges();
  const mrrMovers = [
    ...new Set(KEY.filter((r) => r.metric.startsWith('mrr_by_customer:')).map((r) => r.metric)),
  ]
    .map((metric) => {
      const current = keyOrNull(metric, CURRENT) ?? 0;
      const prior = keyOrNull(metric, LATEST) ?? 0;
      return { name: nameOf(metric), current, prior, delta: current - prior };
    })
    .filter((c) => c.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.name.localeCompare(b.name));
  return [
    {
      metric: 'gross_burn',
      month: LATEST,
      comparedTo: PREVIOUS,
      totalDeltaCents: key('gross_burn', LATEST) - key('gross_burn', PREVIOUS),
      items: cats.map((c) => ({
        name: c.name,
        currentCents: c.current,
        priorCents: c.prior,
        deltaCents: c.delta,
        ...(c.name === FIXTURE_DRILL_CATEGORY ? { rowsRef: FIXTURE_DRILL_REF } : {}),
      })),
    },
    {
      metric: 'mrr',
      month: CURRENT,
      comparedTo: LATEST,
      totalDeltaCents: key('mrr', CURRENT) - key('mrr', LATEST),
      items: mrrMovers.map((c) => ({
        name: c.name,
        currentCents: c.current,
        priorCents: c.prior,
        deltaCents: c.delta,
        rowsRef: `churned_mrr:${CURRENT}`,
      })),
    },
  ];
}

export function buildFixtureRun(): RunFacts {
  return {
    companyId: FIXTURE_COMPANY_ID,
    runId: FIXTURE_RUN_ID,
    kind: 'standard',
    rulesVersion: '2026.11.20-1',
    createdAt: '2026-11-19T02:15:00Z',
    dataAsOf: AS_OF,
    lastSyncedAt: '2026-11-19T02:12:00Z',
    rules: FIXTURE_RULES,
    flags: {
      historyMonths: key('history_months', 'as-of'),
      cappedGrowth: cappedFlags(),
      nonUsd: {
        ledgerLines: key('non_usd_ledger_lines', 'as-of'),
        stripeInvoices: key('non_usd_stripe_invoices', 'as-of'),
        currencies: ['EUR'],
      },
    },
    unavailable: [
      { metric: 'stripe_mrr_gap', reason: 'The engine does not save this number yet.' },
      ...runwayWithheld(),
    ],
    metrics: [...historyRows(), ...asOfRows(), ...scenarioMetricRows()],
    series: [...historySeries(), ...forecastSeries()],
    drivers: drivers(),
    sourceRows: {
      [FIXTURE_DRILL_REF]: ledgerRows(FIXTURE_DRILL_CATEGORY),
      [`churned_mrr:${CURRENT}`]: churnRows(),
    },
    scenarios: scenarioRows(),
  };
}

/**
 * The Custom run: saved after the founder changed the growth inputs. STAND-IN until S10 builds Custom
 * scenarios; its result numbers are made up for the tests and are not the engine's.
 */
export function buildFixtureCustomRun(): RunFacts {
  const base = buildFixtureRun();
  const custom: ScenarioRow = {
    scenario: 'custom',
    revenueGrowthPpm: 50_000,
    costGrowthPpm: 20_000,
    revenueWindow: null,
    costWindow: null,
    runwayMonthsFromNow: 16,
    runwayMonth: 202803,
    lowestBalanceCents: null,
    lowestBalanceMonth: null,
    capped: false,
  };
  return {
    ...base,
    runId: FIXTURE_CUSTOM_RUN_ID,
    kind: 'custom',
    createdAt: '2026-11-19T03:40:00Z',
    metrics: [
      {
        metric: 'projected_runway_months_from_now',
        unit: 'count',
        value: 16,
        period: forecast,
        scenario: 'custom',
      },
      {
        metric: 'projected_runway_month',
        unit: 'yyyymm',
        value: 202803,
        period: forecast,
        scenario: 'custom',
      },
      { metric: 'growth_revenue_raw', unit: 'ppm', value: 50_000, period: forecast, scenario: 'custom' },
      { metric: 'growth_cost_raw', unit: 'ppm', value: 20_000, period: forecast, scenario: 'custom' },
    ],
    series: [],
    drivers: [],
    sourceRows: {},
    scenarios: [custom],
  };
}

export const FIXTURE_SYNC: SyncSource[] = [
  {
    source: 'quickbooks',
    status: 'ok',
    lastSyncedAt: '2026-11-19T02:10:00Z',
    unlocks: 'your spending, cash and runway',
  },
  {
    source: 'stripe',
    status: 'ok',
    lastSyncedAt: '2026-11-19T02:12:00Z',
    unlocks: 'your subscription revenue, churn and customers',
  },
];

/** The look-alike pair the practice company plants: two $6,000 checks to Brightline Media, 9 days apart. */
/** The fixture's saved what-if versions, newest first (S10's shape). Made up for the tests. */
export const FIXTURE_ASSUMPTIONS: AssumptionRow[] = [
  {
    id: 'a-v2',
    companyId: FIXTURE_COMPANY_ID,
    version: 2,
    effectiveAt: '2026-11-12T16:20:00Z',
    reason: 'Two enterprise deals are closing in December',
    choices: {
      revenueGrowthPpm: 50_000,
      costGrowthPpm: 20_000,
      capFirstYearPpm: null,
      capSecondYearPpm: null,
      hires: [{ people: 2, monthlyCostCents: 1_200_000, startMonth: '2027-03' }],
    },
  },
  {
    id: 'a-v1',
    companyId: FIXTURE_COMPANY_ID,
    version: 1,
    effectiveAt: '2026-11-05T11:00:00Z',
    reason: 'Hiring freeze until the raise',
    choices: {
      revenueGrowthPpm: null,
      costGrowthPpm: 20_000,
      capFirstYearPpm: null,
      capSecondYearPpm: null,
      hires: [],
    },
  },
];

export const FIXTURE_DECISIONS: DecisionEvent[] = [
  {
    id: 'd-103',
    companyId: FIXTURE_COMPANY_ID,
    kind: 'assumptions_saved',
    occurredAt: '2026-11-12T16:20:00Z',
    reason: 'Two enterprise deals are closing in December',
    changes: ['revenue_growth', 'hires'],
    answer: null,
    assumptionSetId: 'a-v2',
  },
  {
    id: 'd-102',
    companyId: FIXTURE_COMPANY_ID,
    kind: 'item_dismissed',
    occurredAt: '2026-11-05T10:05:00Z',
    reason: 'Two separate Brightline Media campaigns',
    changes: null,
    answer: null,
    assumptionSetId: null,
  },
  {
    id: 'd-101',
    companyId: FIXTURE_COMPANY_ID,
    kind: 'bank_account_confirmed',
    occurredAt: '2026-10-02T09:30:00Z',
    reason: null,
    changes: null,
    answer: true,
    assumptionSetId: null,
  },
];

export const FIXTURE_ACTION_ITEMS: ActionItem[] = [
  {
    id: 'ai-9',
    companyId: FIXTURE_COMPANY_ID,
    priority: 'medium',
    check: 'possible_duplicate',
    message: 'Two payments to the same vendor look alike',
    status: 'open',
    createdAt: '2026-11-18T02:20:00Z',
    count: 2,
  },
  {
    id: 'ai-7',
    companyId: FIXTURE_COMPANY_ID,
    priority: 'low',
    check: 'uncategorised',
    message: 'Some transactions are uncategorised',
    status: 'open',
    createdAt: '2026-11-15T02:20:00Z',
    count: 7,
  },
];

export interface FixtureOptions {
  stripeNotConnected?: boolean;
  staleSync?: boolean;
  shortHistory?: boolean;
  /** Clear the run's flags (no capped growth, no non-USD records), for tests of a "clean" pack. */
  cleanFlags?: boolean;
  noRun?: boolean;
  /** Extra rows to plant in the drill-down at `FIXTURE_DRILL_REF` (used by the injection tests). */
  plantedRows?: RunFacts['sourceRows'][string];
}

const STRIPE_METRICS =
  /^(mrr|arr|stripe_style_mrr|stripe_mrr_gap|churned_mrr|new_mrr|mrr_churn_rate|customer_churn_rate|expansion_mrr|contraction_mrr|active_customers|top_customer_concentration|top5_concentration)(\.|$)/;

/** The fixture company, with switches for each "what's missing" case. */
export function fixtureCompany(o: FixtureOptions = {}): CompanyData {
  if (o.noRun)
    return {
      runs: [],
      decisions: [],
      sync: FIXTURE_SYNC.map((s) => ({ ...s, status: 'not_connected', lastSyncedAt: null })),
      actionItems: [],
    };
  const run = buildFixtureRun();
  let sync = FIXTURE_SYNC.map((s) => ({ ...s }));
  if (o.stripeNotConnected) {
    sync = sync.map((s) =>
      s.source === 'stripe' ? { ...s, status: 'not_connected', lastSyncedAt: null } : s,
    );
    const gone = [
      ...new Set(
        run.metrics.filter((m) => STRIPE_METRICS.test(m.metric)).map((m) => m.metric.split('.')[0] as string),
      ),
    ];
    run.metrics = run.metrics.filter((m) => !STRIPE_METRICS.test(m.metric));
    run.series = run.series.filter((s) => !STRIPE_METRICS.test(s.metric));
    run.drivers = run.drivers.filter((d) => !STRIPE_METRICS.test(d.metric));
    run.unavailable = gone.map((metric) => ({
      metric,
      reason: 'Stripe is not connected, so this number is not available yet.',
    }));
  }
  if (o.staleSync) {
    sync = sync.map((s) =>
      s.source === 'quickbooks' ? { ...s, status: 'stale', lastSyncedAt: '2026-11-14T02:10:00Z' } : s,
    );
    run.lastSyncedAt = '2026-11-14T02:10:00Z';
  }
  if (o.shortHistory) run.flags = { ...run.flags, historyMonths: 4 };
  if (o.cleanFlags)
    run.flags = { ...run.flags, cappedGrowth: [], nonUsd: { ledgerLines: 0, stripeInvoices: 0 } };
  if (o.plantedRows)
    run.sourceRows[FIXTURE_DRILL_REF] = [...(run.sourceRows[FIXTURE_DRILL_REF] ?? []), ...o.plantedRows];
  return {
    runs: [run, buildFixtureCustomRun()],
    assumptions: FIXTURE_ASSUMPTIONS,
    decisions: FIXTURE_DECISIONS,
    sync,
    actionItems: FIXTURE_ACTION_ITEMS,
  };
}
