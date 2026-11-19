import type { Period } from '../facts/types';
import type { CompanyData } from '../run/reader';
import type {
  ActionItem,
  DecisionEvent,
  MetricRow,
  RuleConstants,
  RunFacts,
  SeriesRow,
  SyncSource,
} from '../run/types';

/**
 * A fixture run for tests, the eval and local use without a database.
 *
 * THIS FILE STANDS IN FOR THE ENGINE. Its numbers are written by hand (or rolled forward by the
 * small loop below) so the AI package has a saved run to read before the engine lane's practice
 * company lands on `main`. Once `fixtures/practice-company/` and `docs/data/answer-key.csv` exist,
 * the eval re-derives its expectations from the answer key (see `eval/answer-key.ts`).
 * Nothing outside `src/fixtures/` may calculate a number.
 */

export const FIXTURE_COMPANY_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_COMPANY_ID = '22222222-2222-4222-8222-222222222222';
export const FIXTURE_RUN_ID = 'run_0042';
export const FIXTURE_CUSTOM_RUN_ID = 'run_0043';
export const FIXTURE_NOW = new Date('2026-11-19T09:00:00Z');

export const FIXTURE_RULES: RuleConstants = {
  forecastHorizonMonths: 24,
  averageWindowMonths: 6,
  projectionBaseMonths: 3,
  growthCapEarlyBps: 2000,
  growthCapLateBps: 1000,
  lowerConfidenceFromMonth: 13,
  duplicateWindowDays: 10,
  monthsPerYear: 12,
  topCustomersCounted: 5,
  recurringMinActiveMonths: 3,
  revenueMismatchThresholdBps: 1000,
};

const MONTHS = ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'] as const;
const LATEST = '2026-10';
const month = (m: string): Period => ({ kind: 'month', month: m });
const usd = (dollars: number) => Math.round(dollars * 100);

/** Monthly history, in dollars, May to October 2026. */
const HISTORY: Record<string, number[]> = {
  cash_revenue: [52_000, 54_500, 55_200, 57_800, 58_400, 61_000],
  cash_burn: [98_000, 101_500, 99_200, 104_800, 108_400, 115_000],
  net_cash_burn: [46_000, 47_000, 44_000, 47_000, 50_000, 54_000],
  gross_burn: [96_400, 99_000, 97_800, 102_300, 106_100, 111_900],
  operating_net_burn: [44_500, 45_200, 42_900, 45_600, 48_700, 52_400],
  monthly_gross_revenue: [51_000, 53_800, 54_900, 57_000, 58_900, 60_300],
  mrr: [48_000, 49_500, 50_400, 52_000, 53_100, 54_600],
  arr: [576_000, 594_000, 604_800, 624_000, 637_200, 655_200],
};

/** Changes from September to October 2026, as the engine would save them. */
const CHANGES: Record<string, { cents: number; bps: number }> = {
  cash_revenue: { cents: usd(2_600), bps: 445 },
  cash_burn: { cents: usd(6_600), bps: 609 },
  net_cash_burn: { cents: usd(4_000), bps: 800 },
  gross_burn: { cents: usd(5_800), bps: 547 },
  operating_net_burn: { cents: usd(3_700), bps: 760 },
  monthly_gross_revenue: { cents: usd(1_400), bps: 238 },
  mrr: { cents: usd(1_500), bps: 282 },
  arr: { cents: usd(18_000), bps: 282 },
};

function historyRows(): MetricRow[] {
  const rows: MetricRow[] = [];
  for (const [metric, values] of Object.entries(HISTORY)) {
    values.forEach((v, i) => {
      const m = MONTHS[i] as string;
      rows.push({
        metric,
        unit: 'cents',
        value: usd(v),
        period: month(m),
        scenario: 'actual',
        rowsRef: `${metric}:${m}`,
      });
    });
    const change = CHANGES[metric];
    if (change) {
      rows.push(
        {
          metric: `${metric}.change_mom`,
          unit: 'cents',
          value: change.cents,
          period: month(LATEST),
          scenario: 'actual',
        },
        {
          metric: `${metric}.change_mom_pct`,
          unit: 'bps',
          value: change.bps,
          period: month(LATEST),
          scenario: 'actual',
        },
      );
    }
  }
  return rows;
}

const asOf: Period = { kind: 'as_of', date: '2026-10-31' };
const forecast: Period = { kind: 'forecast', months: 24 };

function pointRows(): MetricRow[] {
  const oct = month(LATEST);
  return [
    {
      metric: 'available_cash',
      unit: 'cents',
      value: usd(412_800),
      period: asOf,
      scenario: 'actual',
      rowsRef: 'available_cash:2026-10-31',
    },
    { metric: 'net_cash_burn_6mo_avg', unit: 'cents', value: usd(48_000), period: oct, scenario: 'actual' },
    { metric: 'current_runway_months', unit: 'months', value: 8.6, period: asOf, scenario: 'actual' },
    { metric: 'stripe_reported_mrr', unit: 'cents', value: usd(56_100), period: oct, scenario: 'actual' },
    {
      metric: 'mrr_gap_vs_stripe',
      unit: 'cents',
      value: usd(-1_500),
      period: oct,
      scenario: 'actual',
      rowsRef: 'mrr_gap:2026-10',
    },
    {
      metric: 'churned_mrr',
      unit: 'cents',
      value: usd(1_200),
      period: oct,
      scenario: 'actual',
      rowsRef: 'churned_mrr:2026-10',
    },
    { metric: 'mrr_churn_rate', unit: 'bps', value: 226, period: oct, scenario: 'actual' },
    { metric: 'customer_churn_rate', unit: 'bps', value: 238, period: oct, scenario: 'actual' },
    { metric: 'expansion_mrr', unit: 'cents', value: usd(2_100), period: oct, scenario: 'actual' },
    { metric: 'contraction_mrr', unit: 'cents', value: usd(400), period: oct, scenario: 'actual' },
    { metric: 'active_customers', unit: 'count', value: 86, period: oct, scenario: 'actual' },
    { metric: 'top_customer_concentration', unit: 'bps', value: 1200, period: oct, scenario: 'actual' },
    { metric: 'top5_concentration', unit: 'bps', value: 3850, period: oct, scenario: 'actual' },
    { metric: 'recurring_expense', unit: 'cents', value: usd(88_300), period: oct, scenario: 'actual' },
    // Forecast headline numbers, one per fixed scenario.
    { metric: 'projected_runway_months', unit: 'months', value: 7, period: forecast, scenario: 'base' },
    { metric: 'cash_out_month', unit: 'date', value: '2027-05', period: forecast, scenario: 'base' },
    { metric: 'projected_runway_months', unit: 'months', value: 9, period: forecast, scenario: 'best' },
    { metric: 'cash_out_month', unit: 'date', value: '2027-07', period: forecast, scenario: 'best' },
    { metric: 'projected_runway_months', unit: 'months', value: 6, period: forecast, scenario: 'worst' },
    { metric: 'cash_out_month', unit: 'date', value: '2027-04', period: forecast, scenario: 'worst' },
    { metric: 'revenue_growth_rate', unit: 'bps', value: 290, period: forecast, scenario: 'base' },
    { metric: 'burn_growth_rate', unit: 'bps', value: 310, period: forecast, scenario: 'base' },
  ];
}

const nextMonth = (m: string): string => {
  const [y, mo] = m.split('-').map(Number) as [number, number];
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
};

/** Stand-in for the engine's roll-forward: projected month-end cash, Base. */
function projectedCashBase(): SeriesRow {
  const points: SeriesRow['points'] = [];
  let cash = 412_800;
  let m = LATEST;
  for (let i = 1; i <= 24; i++) {
    m = nextMonth(m);
    cash -= 56_000 + 1_500 * (i - 1);
    points.push({
      period: { kind: 'forecast_month', month: m, index: i },
      value: usd(cash),
      confidence: i >= 13 ? 'lower' : 'normal',
    });
  }
  return { metric: 'projected_cash', scenario: 'base', unit: 'cents', points };
}

function historySeries(): SeriesRow[] {
  return Object.entries(HISTORY).map(([metric, values]) => ({
    metric,
    scenario: 'actual',
    unit: 'cents',
    points: values.map((v, i) => ({ period: month(MONTHS[i] as string), value: usd(v) })),
  }));
}

export function buildFixtureRun(): RunFacts {
  const companyId = FIXTURE_COMPANY_ID;
  return {
    companyId,
    runId: FIXTURE_RUN_ID,
    kind: 'standard',
    rulesVersion: 'rules-2026.11.1',
    createdAt: '2026-11-19T02:15:00Z',
    dataAsOf: '2026-10-31',
    lastSyncedAt: '2026-11-19T02:12:00Z',
    rules: FIXTURE_RULES,
    flags: { historyMonths: 24, cappedGrowth: [], nonUsd: { rows: 0, currencies: [] } },
    unavailable: [],
    metrics: [...historyRows(), ...pointRows()],
    series: [...historySeries(), projectedCashBase()],
    drivers: [
      {
        metric: 'cash_burn',
        month: LATEST,
        comparedTo: '2026-09',
        totalDeltaCents: usd(6_600),
        items: [
          {
            name: 'Payroll',
            currentCents: usd(64_200),
            priorCents: usd(60_600),
            deltaCents: usd(3_600),
            rowsRef: 'cash_burn:2026-10:payroll',
          },
          {
            name: 'Cloud hosting',
            currentCents: usd(11_300),
            priorCents: usd(9_400),
            deltaCents: usd(1_900),
            rowsRef: 'cash_burn:2026-10:cloud-hosting',
          },
          { name: 'Contractors', currentCents: usd(7_500), priorCents: usd(6_000), deltaCents: usd(1_500) },
          {
            name: 'Software subscriptions',
            currentCents: usd(5_100),
            priorCents: usd(5_500),
            deltaCents: usd(-400),
          },
        ],
      },
      {
        metric: 'net_cash_burn',
        month: LATEST,
        comparedTo: '2026-09',
        totalDeltaCents: usd(4_000),
        items: [
          {
            name: 'Payroll',
            currentCents: usd(64_200),
            priorCents: usd(60_600),
            deltaCents: usd(3_600),
            rowsRef: 'cash_burn:2026-10:payroll',
          },
          {
            name: 'Customer payments',
            currentCents: usd(-61_000),
            priorCents: usd(-58_400),
            deltaCents: usd(-2_600),
          },
          {
            name: 'Cloud hosting',
            currentCents: usd(11_300),
            priorCents: usd(9_400),
            deltaCents: usd(1_900),
            rowsRef: 'cash_burn:2026-10:cloud-hosting',
          },
          { name: 'Contractors', currentCents: usd(7_500), priorCents: usd(6_000), deltaCents: usd(1_500) },
        ],
      },
      {
        metric: 'mrr',
        month: LATEST,
        comparedTo: '2026-09',
        totalDeltaCents: usd(1_500),
        items: [
          {
            name: 'Upgrades from existing customers',
            currentCents: usd(2_100),
            priorCents: usd(1_300),
            deltaCents: usd(2_100),
          },
          {
            name: 'Cancellations',
            currentCents: usd(-1_200),
            priorCents: usd(-900),
            deltaCents: usd(-1_200),
          },
          {
            name: 'New subscriptions',
            currentCents: usd(1_000),
            priorCents: usd(1_400),
            deltaCents: usd(1_000),
          },
          { name: 'Downgrades', currentCents: usd(-400), priorCents: usd(-300), deltaCents: usd(-400) },
        ],
      },
    ],
    sourceRows: {
      'cash_burn:2026-10:cloud-hosting': [
        {
          id: 'qb-7741',
          companyId,
          source: 'quickbooks',
          date: '2026-10-03',
          description: 'Monthly compute and storage',
          counterparty: 'Amazon Web Services',
          account: 'Cloud hosting',
          amountCents: usd(6_800),
          currency: 'USD',
        },
        {
          id: 'qb-7802',
          companyId,
          source: 'quickbooks',
          date: '2026-10-11',
          description: 'Analytics cluster',
          counterparty: 'Google Cloud',
          account: 'Cloud hosting',
          amountCents: usd(3_100),
          currency: 'USD',
        },
        {
          id: 'qb-7850',
          companyId,
          source: 'quickbooks',
          date: '2026-10-19',
          description: 'Monitoring, annual seats true-up',
          counterparty: 'Datadog',
          account: 'Cloud hosting',
          amountCents: usd(1_400),
          currency: 'USD',
        },
      ],
      'churned_mrr:2026-10': [
        {
          id: 'st-sub-311',
          companyId,
          source: 'stripe',
          date: '2026-10-08',
          description: 'Subscription ended',
          counterparty: 'Harbor Analytics',
          amountCents: usd(700),
          currency: 'USD',
        },
        {
          id: 'st-sub-298',
          companyId,
          source: 'stripe',
          date: '2026-10-21',
          description: 'Subscription ended',
          counterparty: 'Pine Street Studio',
          amountCents: usd(500),
          currency: 'USD',
        },
      ],
    },
    scenarios: [
      {
        scenario: 'base',
        revenueGrowthBps: 290,
        burnGrowthBps: 310,
        runwayMonths: 7,
        cashOutMonth: '2027-05',
        lowestBalanceCents: null,
        capped: false,
      },
      {
        scenario: 'best',
        revenueGrowthBps: 420,
        burnGrowthBps: 180,
        runwayMonths: 9,
        cashOutMonth: '2027-07',
        lowestBalanceCents: null,
        capped: false,
      },
      {
        scenario: 'worst',
        revenueGrowthBps: 150,
        burnGrowthBps: 460,
        runwayMonths: 6,
        cashOutMonth: '2027-04',
        lowestBalanceCents: null,
        capped: false,
      },
    ],
    assumptions: [],
  };
}

/** The Custom run: saved after the founder changed the growth inputs. Chart only. */
export function buildFixtureCustomRun(): RunFacts {
  const base = buildFixtureRun();
  return {
    ...base,
    runId: FIXTURE_CUSTOM_RUN_ID,
    kind: 'custom',
    createdAt: '2026-11-19T03:40:00Z',
    metrics: [
      { metric: 'projected_runway_months', unit: 'months', value: 10, period: forecast, scenario: 'custom' },
      { metric: 'cash_out_month', unit: 'date', value: '2027-08', period: forecast, scenario: 'custom' },
      { metric: 'revenue_growth_rate', unit: 'bps', value: 500, period: forecast, scenario: 'custom' },
      { metric: 'burn_growth_rate', unit: 'bps', value: 200, period: forecast, scenario: 'custom' },
    ],
    series: [],
    drivers: [],
    sourceRows: {},
    scenarios: [
      {
        scenario: 'custom',
        revenueGrowthBps: 500,
        burnGrowthBps: 200,
        runwayMonths: 10,
        cashOutMonth: '2027-08',
        lowestBalanceCents: null,
        capped: false,
      },
    ],
    assumptions: [
      {
        id: 'a-rev',
        name: 'revenue_growth',
        valueBps: 500,
        version: 2,
        reason: 'Two enterprise deals are closing in December',
        author: 'Maya',
        savedAt: '2026-11-12T16:20:00Z',
      },
      {
        id: 'a-exp',
        name: 'expense_growth',
        valueBps: 200,
        version: 1,
        reason: 'Hiring freeze until the raise',
        author: 'Maya',
        savedAt: '2026-11-12T16:22:00Z',
      },
    ],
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

export const FIXTURE_DECISIONS: DecisionEvent[] = [
  {
    id: 'd-103',
    companyId: FIXTURE_COMPANY_ID,
    kind: 'assumption_saved',
    at: '2026-11-12T16:20:00Z',
    summary: 'Custom revenue growth saved',
    reason: 'Two enterprise deals are closing in December',
    author: 'Maya',
    valueBps: 500,
    runId: FIXTURE_CUSTOM_RUN_ID,
  },
  {
    id: 'd-102',
    companyId: FIXTURE_COMPANY_ID,
    kind: 'action_dismissed',
    at: '2026-11-05T10:05:00Z',
    summary: 'Possible duplicate dismissed',
    reason: 'Two separate invoices from the same vendor',
    author: 'Maya',
    amountCents: usd(2_400),
  },
  {
    id: 'd-101',
    companyId: FIXTURE_COMPANY_ID,
    kind: 'bank_account_confirmed',
    at: '2026-10-02T09:30:00Z',
    summary: 'Operating account confirmed as a company bank account',
    author: 'Maya',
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
    count: 14,
  },
];

export interface FixtureOptions {
  stripeNotConnected?: boolean;
  staleSync?: boolean;
  shortHistory?: boolean;
  cappedGrowth?: boolean;
  nonUsd?: boolean;
  noRun?: boolean;
  /** Extra rows to plant in the cloud-hosting drill-down (used by the injection tests). */
  plantedRows?: RunFacts['sourceRows'][string];
}

const STRIPE_METRICS =
  /^(mrr|arr|stripe_reported_mrr|mrr_gap_vs_stripe|churned_mrr|mrr_churn_rate|customer_churn_rate|expansion_mrr|contraction_mrr|active_customers|top_customer_concentration|top5_concentration)(\.|$)/;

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
  if (o.cappedGrowth)
    run.flags = {
      ...run.flags,
      cappedGrowth: [{ what: 'revenue', months: 'early', rawBps: 2340, capBps: 2000 }],
    };
  if (o.nonUsd) run.flags = { ...run.flags, nonUsd: { rows: 3, currencies: ['EUR'] } };
  if (o.plantedRows) {
    const key = 'cash_burn:2026-10:cloud-hosting';
    run.sourceRows[key] = [...(run.sourceRows[key] ?? []), ...o.plantedRows];
  }
  return {
    runs: [run, buildFixtureCustomRun()],
    decisions: FIXTURE_DECISIONS,
    sync,
    actionItems: FIXTURE_ACTION_ITEMS,
  };
}
