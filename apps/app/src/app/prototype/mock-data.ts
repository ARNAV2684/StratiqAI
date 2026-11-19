/**
 * ============================================================================================
 * MOCK DATA · PROTOTYPE ONLY · NOT REAL NUMBERS
 * ============================================================================================
 * Every figure the clickable prototype (S2.6.1) shows lives in this one file.
 *
 * - The company, "Northwind Labs", is fictional. Its customers and plans echo the Stripe
 *   practice sandbox (docs/decisions/spikes/S0.5.5-stripe-sandbox-inventory.md): 12 customers,
 *   10 active, plans Starter / Growth / Scale / Annual Growth, MRR $17,200, ARR $206,400.
 * - Nothing here comes from the engine, QuickBooks or Stripe. The series were typed in so the
 *   screens look plausible and agree with each other. The real screens (S9) read a saved
 *   engine run instead and never calculate.
 * - Screens import from here and only format and draw. The one exception is the Custom
 *   scenario editor, whose toy maths is labelled "prototype only" on screen.
 * ============================================================================================
 */

export const company = {
  name: 'Northwind Labs',
  legalName: 'Northwind Labs, Inc.',
  description: 'Fictional US SaaS company',
  currency: 'USD',
  timezone: 'America/New_York',
  fiscalYearStart: 'January',
  dataAsOf: '2026-10-31',
  lastSynced: '19 Nov 2026, 6:04 am',
  runId: '#R-0412',
  previousRunId: '#R-0398',
  rulesVersion: 'rules v1.0',
} as const;

export const dataAgeLine = 'Data as of 31 Oct 2026 · Last synced 19 Nov 2026, 6:04 am';

/* ------------------------------------------------------------------------------------------
 * 24 months of history, Nov 2024 to Oct 2026 (the first load is 24 months).
 * ---------------------------------------------------------------------------------------- */

export const historyMonths = [
  '2024-11',
  '2024-12',
  '2025-01',
  '2025-02',
  '2025-03',
  '2025-04',
  '2025-05',
  '2025-06',
  '2025-07',
  '2025-08',
  '2025-09',
  '2025-10',
  '2025-11',
  '2025-12',
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
] as const;

export const history = {
  /** Month-end cash. A $1,000,000 seed round landed in Feb 2025. */
  cash: [
    119500, 93600, 67200, 1040100, 1012200, 983900, 955000, 925400, 895300, 864500, 833300, 801400, 769000,
    750100, 717000, 683400, 651600, 619000, 585100, 550500, 517300, 484600, 448800, 412600,
  ],
  mrr: [
    1800, 2700, 2700, 4500, 5400, 5400, 8900, 8900, 10700, 10700, 11600, 11600, 11600, 14600, 14600, 14600,
    18100, 18100, 18100, 18100, 18100, 18100, 16300, 17200,
  ],
  /** P&L income (accrual). */
  revenue: [
    3200, 4400, 4200, 6300, 7600, 7500, 11300, 11000, 12600, 12900, 13600, 13900, 13400, 16700, 17100, 16300,
    20300, 20200, 20100, 20000, 20500, 20200, 18300, 19400,
  ],
  /** Money in, excluding transfers and financing. Dec 2025 includes an annual plan paid at once. */
  cashRevenue: [
    3700, 4800, 4500, 6800, 8000, 7800, 11800, 11400, 12900, 13400, 14000, 14200, 13900, 30300, 16200, 15600,
    19500, 19300, 19400, 19200, 19600, 19500, 17500, 18700,
  ],
  grossBurn: [
    28900, 30400, 31500, 33400, 36100, 36800, 40300, 38200, 39300, 41600, 41900, 43400, 43500, 45400, 46800,
    45800, 48400, 48400, 50700, 50100, 50000, 49800, 50000, 52300,
  ],
  cashBurn: [
    28500, 30700, 30900, 33900, 35900, 36100, 40700, 41000, 43000, 44200, 45200, 46100, 46300, 49200, 49300,
    49200, 51300, 51900, 53300, 53800, 52800, 52200, 53300, 54900,
  ],
  operatingNetBurn: [
    24800, 25900, 26400, 27100, 27900, 28300, 28900, 26500, 27000, 27700, 28100, 28800, 29300, 15800, 30000,
    30500, 28700, 29500, 30800, 31500, 30100, 29600, 32700, 33100,
  ],
  netCashBurn: [
    24800, 25900, 26400, 27100, 27900, 28300, 28900, 29600, 30100, 30800, 31200, 31900, 32400, 18900, 33100,
    33600, 31800, 32600, 33900, 34600, 33200, 32700, 35800, 36200,
  ],
} as const;

/* ------------------------------------------------------------------------------------------
 * Headline numbers for October 2026 (the latest complete month).
 * ---------------------------------------------------------------------------------------- */

export const headline = {
  cash: 412600,
  cashPrevious: 448800,
  cashChange: -36200,

  /** Projected runway is the headline: the month projected cash first goes below zero. */
  projectedRunwayMonth: '2027-11',
  projectedRunwayMonths: 13,
  projectedRunwayBest: '2028-08',
  projectedRunwayWorst: '2027-05',
  /** Current runway sits beside it: cash ÷ 6-month average Net Cash Burn. */
  currentRunwayMonths: 12.0,
  currentRunwayPrevious: 13.3,
  currentRunwayChange: -1.3,
  sixMonthAverageNetCashBurn: 34400,
  lowestProjectedBalance: -286500,
  lowestProjectedBalanceMonth: '2028-10',

  grossBurn: 52300,
  cashBurn: 54900,
  cashRevenue: 18700,
  operatingNetBurn: 33100,
  netCashBurn: 36200,
  netCashBurnPrevious: 35800,
  netCashBurnChangePct: 0.011,

  mrr: 17200,
  mrrPrevious: 16300,
  mrrChange: 900,
  mrrGrowthPct: 0.055,
  arr: 206400,
  activeSubscribers: 10,
  totalCustomers: 12,
  churnedMrrLast3Months: 3600,
  mrrChurnRate: 0,
  mrrChurnRateSeptember: 0.199,
  customerChurnRate: 0,
  customerChurnRateSeptember: 0.2,
  topCustomerShare: 0.203,
  topFiveShare: 0.721,

  revenue: 19400,
  costOfGoodsSold: 4100,
  operatingExpenses: 48200,
  netIncome: -32900,
  recurringExpense: 46900,
  uncategorisedShare: 0.12,
} as const;

export const confidence = {
  label: 'Normal confidence',
  monthsOfHistory: 24,
  growthCapped: false,
  financingInBaseline: 'Loan repayments of $3,100 a month are included.',
  note: 'Built from 24 months of history. No growth rate was capped. Months 13–24 are lower confidence.',
} as const;

/* ------------------------------------------------------------------------------------------
 * The forecast: 24 months, Nov 2026 to Oct 2028. Base, Best and Worst.
 * ---------------------------------------------------------------------------------------- */

export const forecastMonths = [
  '2026-11',
  '2026-12',
  '2027-01',
  '2027-02',
  '2027-03',
  '2027-04',
  '2027-05',
  '2027-06',
  '2027-07',
  '2027-08',
  '2027-09',
  '2027-10',
  '2027-11',
  '2027-12',
  '2028-01',
  '2028-02',
  '2028-03',
  '2028-04',
  '2028-05',
  '2028-06',
  '2028-07',
  '2028-08',
  '2028-09',
  '2028-10',
] as const;

/** Base forecast rows: [projected receipts, projected outflows, projected net burn, ending cash]. */
export const baseForecastRows: ReadonlyArray<readonly [number, number, number, number]> = [
  [18900, 53400, 34500, 378100],
  [19300, 53400, 34100, 344000],
  [19700, 53400, 33700, 310300],
  [20100, 53400, 33300, 277100],
  [20500, 53300, 32800, 244200],
  [20900, 53300, 32400, 211800],
  [21300, 53300, 32000, 179900],
  [21800, 53300, 31500, 148400],
  [22200, 53200, 31000, 117300],
  [22600, 53200, 30600, 86800],
  [23100, 53200, 30100, 56700],
  [23500, 53100, 29600, 27100],
  [24000, 53100, 29100, -2000],
  [24500, 53100, 28600, -30600],
  [25000, 53100, 28100, -58700],
  [25500, 53000, 27600, -86200],
  [26000, 53000, 27000, -113300],
  [26500, 53000, 26500, -139700],
  [27000, 53000, 25900, -165600],
  [27600, 52900, 25300, -191000],
  [28100, 52900, 24800, -215800],
  [28700, 52900, 24200, -239900],
  [29300, 52900, 23600, -263500],
  [29900, 52800, 23000, -286500],
];

export const forecast = {
  base: baseForecastRows.map((row) => row[3]),
  best: [
    379000, 346800, 315900, 286400, 258200, 231400, 206000, 181900, 159300, 138000, 118200, 99800, 82800,
    67300, 53300, 40800, 29800, 20300, 12300, 5900, 1100, -2100, -3700, -3600,
  ],
  worst: [
    372500, 326800, 275100, 216700, 151200, 78000, -3600, -94400, -195000, -306400, -429500, -565300, -715000,
    -879600, -1060700, -1259500, -1477700, -1717000, -1979300, -2266600, -2581000, -2925100, -3301500,
    -3713100,
  ],
} as const;

/** The starting point and growth rates behind each scenario (shown read-only on Scenarios). */
export const scenarios = {
  startingReceipts: 18567,
  startingOutflows: 53467,
  startingNote: 'Starts from the average of the last 3 complete months (Aug–Oct 2026).',
  caps: { months1to12: 0.2, months13to24: 0.1 },
  base: {
    name: 'Base',
    revenueGrowth: 0.02,
    expenseGrowth: -0.0005,
    runsOut: '2027-11',
    how: 'Your own history, refreshed after every sync. The cards and the AI CFO always use Base.',
  },
  best: {
    name: 'Best',
    revenueGrowth: 0.03,
    expenseGrowth: -0.0145,
    runsOut: '2028-08',
    how: 'The most favourable growth from three windows: last 3 months, last 6 months and full history.',
  },
  worst: {
    name: 'Worst',
    revenueGrowth: -0.02,
    expenseGrowth: 0.09,
    runsOut: '2027-05',
    how: 'The least favourable growth from the same three windows.',
  },
} as const;

/* ------------------------------------------------------------------------------------------
 * Cash & runway
 * ---------------------------------------------------------------------------------------- */

export const bankAccounts = [
  { id: 'ba1', name: 'Mercury Checking ··4821', balance: 212600, status: 'Confirmed' },
  { id: 'ba2', name: 'Mercury Savings ··7730', balance: 200000, status: 'To confirm' },
] as const;

export const burns = [
  {
    id: 'gross-burn',
    name: 'Gross Burn',
    value: 52300,
    plain: 'What it cost to run the company last month, from your profit and loss.',
    basis: 'Accrual · from the P&L',
    formula: 'Cost of goods sold plus operating expenses. Other Expenses is left out.',
    maths: [
      { label: 'Cost of goods sold', value: 4100 },
      { label: 'Operating expenses', value: 48200, operator: '+' },
      { label: 'Gross Burn', value: 52300, operator: '=' },
    ],
  },
  {
    id: 'cash-burn',
    name: 'Cash Burn',
    value: 54900,
    plain: 'All the money that left your bank accounts last month.',
    basis: 'Cash · everything out',
    formula:
      'All money out, including loan repayments and interest. Card payments and transfers between your own accounts are left out.',
    maths: [
      { label: 'Operating payments', value: 51800 },
      { label: 'Loan repayment and interest', value: 3100, operator: '+' },
      { label: 'Cash Burn', value: 54900, operator: '=' },
    ],
  },
  {
    id: 'operating-net-burn',
    name: 'Operating Net Burn',
    value: 33100,
    plain:
      'How much more the business itself spent than it brought in, leaving out loans and investor money.',
    basis: 'Cash · operations only',
    formula: 'Operating cash out minus operating cash in, with all financing left out.',
    maths: [
      { label: 'Operating cash out', value: 51800 },
      { label: 'Operating cash in', value: 18700, operator: '−' },
      { label: 'Operating Net Burn', value: 33100, operator: '=' },
    ],
  },
  {
    id: 'net-cash-burn',
    name: 'Net Cash Burn',
    value: 36200,
    plain: 'How much more cash left your bank than came in last month. Runway uses this one.',
    basis: 'Cash · everything',
    formula: 'Cash Burn minus Cash Revenue.',
    maths: [
      { label: 'Cash Burn', value: 54900 },
      { label: 'Cash Revenue', value: 18700, operator: '−' },
      { label: 'Net Cash Burn', value: 36200, operator: '=' },
    ],
  },
] as const;

/* ------------------------------------------------------------------------------------------
 * Revenue (from the founder's own Stripe: the DATA side, never billing)
 * ---------------------------------------------------------------------------------------- */

export const plans = [
  { name: 'Starter', price: '$900 a month', subscribers: 4, mrr: 3600 },
  { name: 'Growth', price: '$1,800 a month', subscribers: 3, mrr: 5400 },
  { name: 'Scale', price: '$3,500 a month', subscribers: 2, mrr: 7000 },
  { name: 'Annual Growth', price: '$14,400 a year', subscribers: 1, mrr: 1200 },
] as const;

export interface Customer {
  id: string;
  name: string;
  plan: 'Starter' | 'Growth' | 'Scale' | 'Annual Growth';
  status: 'Active' | 'Cancelled';
  mrr: number;
  since: string;
  ended?: string;
}

export const customers: Customer[] = [
  { id: 'cus_juniper', name: 'Juniper Bio', plan: 'Scale', status: 'Active', mrr: 3500, since: '2025-05' },
  { id: 'cus_forge', name: 'Forge Mobility', plan: 'Scale', status: 'Active', mrr: 3500, since: '2026-03' },
  {
    id: 'cus_granite',
    name: 'Granite Fintech',
    plan: 'Growth',
    status: 'Active',
    mrr: 1800,
    since: '2024-11',
  },
  { id: 'cus_delta', name: 'Delta Commerce', plan: 'Growth', status: 'Active', mrr: 1800, since: '2025-02' },
  { id: 'cus_atlas', name: 'Atlas Robotics', plan: 'Growth', status: 'Active', mrr: 1800, since: '2026-09' },
  {
    id: 'cus_lumen',
    name: 'Lumen Education',
    plan: 'Annual Growth',
    status: 'Active',
    mrr: 1200,
    since: '2025-12',
  },
  { id: 'cus_keystone', name: 'Keystone Ops', plan: 'Starter', status: 'Active', mrr: 900, since: '2024-12' },
  { id: 'cus_harbor', name: 'Harbor Climate', plan: 'Starter', status: 'Active', mrr: 900, since: '2025-03' },
  {
    id: 'cus_evergreen',
    name: 'Evergreen Labs',
    plan: 'Starter',
    status: 'Active',
    mrr: 900,
    since: '2025-09',
  },
  {
    id: 'cus_beacon',
    name: 'Beacon Health AI',
    plan: 'Starter',
    status: 'Active',
    mrr: 900,
    since: '2026-10',
  },
  {
    id: 'cus_ion',
    name: 'Ion Analytics',
    plan: 'Growth',
    status: 'Cancelled',
    mrr: 0,
    since: '2025-07',
    ended: '2026-08',
  },
  {
    id: 'cus_cobalt',
    name: 'Cobalt Security',
    plan: 'Growth',
    status: 'Cancelled',
    mrr: 0,
    since: '2025-12',
    ended: '2026-08',
  },
];

/** MRR movement, last 6 months: new, expansion, contraction, churned. */
export const mrrMovement = [
  { month: '2026-05', newMrr: 0, expansion: 0, contraction: 0, churned: 0, net: 0 },
  { month: '2026-06', newMrr: 0, expansion: 0, contraction: 0, churned: 0, net: 0 },
  { month: '2026-07', newMrr: 0, expansion: 0, contraction: 0, churned: 0, net: 0 },
  { month: '2026-08', newMrr: 0, expansion: 0, contraction: 0, churned: 0, net: 0 },
  { month: '2026-09', newMrr: 1800, expansion: 0, contraction: 0, churned: 3600, net: -1800 },
  { month: '2026-10', newMrr: 900, expansion: 0, contraction: 0, churned: 0, net: 900 },
] as const;

export const reconciliationNote = {
  title: 'Why this can differ from your Stripe dashboard',
  lines: [
    'Ion Analytics and Cobalt Security cancelled, but each has a paid $1,800 invoice. We do not count cancelled subscriptions, so MRR is $17,200, not $20,800.',
    'Lumen Education pays $14,400 once a year. We count it as $1,200 a month.',
    'Refunds and failed payments are cash events. They do not change MRR.',
  ],
} as const;

/* ------------------------------------------------------------------------------------------
 * Spending (from QuickBooks)
 * ---------------------------------------------------------------------------------------- */

export const expenseCategories = [
  { id: 'payroll', name: 'Payroll', value: 31400, previous: 30200 },
  { id: 'cloud', name: 'Cloud & software', value: 7900, previous: 7400 },
  { id: 'contractors', name: 'Contractors', value: 5600, previous: 5600 },
  { id: 'rent', name: 'Rent & office', value: 3200, previous: 3200 },
  { id: 'marketing', name: 'Marketing', value: 2700, previous: 2100 },
  { id: 'other', name: 'Other', value: 1500, previous: 1500 },
] as const;

export const profitAndLoss = [
  { label: 'Income', value: 19400, previous: 18300 },
  { label: 'Cost of goods sold', value: -4100, previous: -3900 },
  { label: 'Expenses', value: -48200, previous: -46100 },
  { label: 'Net', value: -32900, previous: -31700, total: true },
] as const;

export const vendors = [
  { id: 'v1', name: 'Gusto (payroll)', category: 'Payroll', amount: 31400, recurring: true },
  { id: 'v2', name: 'Amazon Web Services', category: 'Cloud & software', amount: 3660, recurring: true },
  { id: 'v3', name: 'Brightline Design Co.', category: 'Contractors', amount: 3600, recurring: true },
  { id: 'v4', name: 'WeWork', category: 'Rent & office', amount: 3200, recurring: true },
  { id: 'v5', name: 'Halden Consulting', category: 'Contractors', amount: 2000, recurring: false },
  { id: 'v6', name: 'LinkedIn Ads', category: 'Marketing', amount: 1900, recurring: false },
  { id: 'v7', name: 'GitHub', category: 'Cloud & software', amount: 2480, recurring: true },
  { id: 'v8', name: 'Datadog', category: 'Cloud & software', amount: 980, recurring: true },
  { id: 'v9', name: 'Google Workspace', category: 'Cloud & software', amount: 780, recurring: true },
  { id: 'v10', name: 'Podium Events', category: 'Marketing', amount: 800, recurring: false },
] as const;

export const spendingDrivers = [
  'Payroll rose $1,200: one engineer moved from part time to full time.',
  'Marketing rose $600: a one-off event sponsorship (Podium Events).',
  'Cloud & software rose $500: AWS usage grew with two new customers.',
] as const;

/* ------------------------------------------------------------------------------------------
 * The rows behind the numbers (drill-down)
 * ---------------------------------------------------------------------------------------- */

export interface SourceRow {
  id: string;
  date: string;
  description: string;
  source: 'Stripe' | 'QuickBooks';
  group: string;
  amount: number;
}

const invoiceRows: SourceRow[] = customers
  .filter((c) => c.status === 'Active')
  .map((c, i) => ({
    id: `in_${c.id}`,
    date: `2026-10-${String(2 + i * 2).padStart(2, '0')}`,
    description:
      c.plan === 'Annual Growth'
        ? `${c.name} · Annual Growth · $14,400 a year counted as $1,200 a month`
        : `${c.name} · ${c.plan} · subscription invoice line`,
    source: 'Stripe' as const,
    group: c.plan,
    amount: c.mrr,
  }));

const expenseRows: SourceRow[] = [
  {
    id: 't01',
    date: '2026-10-01',
    description: 'WeWork · October membership',
    source: 'QuickBooks',
    group: 'Rent & office',
    amount: 3200,
  },
  {
    id: 't02',
    date: '2026-10-02',
    description: 'GitHub · Team plan',
    source: 'QuickBooks',
    group: 'Cloud & software',
    amount: 1240,
  },
  {
    id: 't03',
    date: '2026-10-03',
    description: 'Amazon Web Services · September usage',
    source: 'QuickBooks',
    group: 'Cloud & software',
    amount: 3660,
  },
  {
    id: 't04',
    date: '2026-10-05',
    description: 'Google Workspace',
    source: 'QuickBooks',
    group: 'Cloud & software',
    amount: 780,
  },
  {
    id: 't05',
    date: '2026-10-06',
    description: 'GitHub · Team plan',
    source: 'QuickBooks',
    group: 'Cloud & software',
    amount: 1240,
  },
  {
    id: 't06',
    date: '2026-10-08',
    description: 'Datadog',
    source: 'QuickBooks',
    group: 'Cloud & software',
    amount: 980,
  },
  {
    id: 't07',
    date: '2026-10-09',
    description: 'LinkedIn Ads',
    source: 'QuickBooks',
    group: 'Marketing',
    amount: 1900,
  },
  {
    id: 't08',
    date: '2026-10-12',
    description: 'Brightline Design Co. · invoice 2291',
    source: 'QuickBooks',
    group: 'Contractors',
    amount: 3600,
  },
  {
    id: 't09',
    date: '2026-10-15',
    description: 'Gusto · payroll, first half',
    source: 'QuickBooks',
    group: 'Payroll',
    amount: 15700,
  },
  {
    id: 't10',
    date: '2026-10-16',
    description: 'Podium Events · sponsorship',
    source: 'QuickBooks',
    group: 'Marketing',
    amount: 800,
  },
  {
    id: 't11',
    date: '2026-10-19',
    description: 'Halden Consulting · pricing study',
    source: 'QuickBooks',
    group: 'Contractors',
    amount: 2000,
  },
  {
    id: 't12',
    date: '2026-10-21',
    description: 'Office supplies',
    source: 'QuickBooks',
    group: 'Other',
    amount: 260,
  },
  {
    id: 't13',
    date: '2026-10-23',
    description: 'Uncategorised expense · card ending 4417',
    source: 'QuickBooks',
    group: 'Other',
    amount: 640,
  },
  {
    id: 't14',
    date: '2026-10-27',
    description: 'Uncategorised expense · card ending 4417',
    source: 'QuickBooks',
    group: 'Other',
    amount: 600,
  },
  {
    id: 't15',
    date: '2026-10-30',
    description: 'Gusto · payroll, second half',
    source: 'QuickBooks',
    group: 'Payroll',
    amount: 15700,
  },
];

const cashOutRows: SourceRow[] = [
  ...expenseRows.map((r) =>
    r.id === 't11'
      ? {
          ...r,
          id: 'c_t11',
          description: 'Halden Consulting · pricing study, first instalment',
          amount: 1500,
        }
      : { ...r, id: `c_${r.id}` },
  ),
  {
    id: 'c_loan',
    date: '2026-10-28',
    description: 'Term loan · repayment and interest',
    source: 'QuickBooks',
    group: 'Financing',
    amount: 3100,
  },
];

const bankRows: SourceRow[] = bankAccounts.map((a) => ({
  id: a.id,
  date: '2026-10-31',
  description: `${a.name} · closing balance${a.status === 'To confirm' ? ' · to confirm' : ''}`,
  source: 'QuickBooks' as const,
  group: 'Bank account',
  amount: a.balance,
}));

const cashInRows: SourceRow[] = [
  {
    id: 'ci1',
    date: '2026-10-07',
    description: 'Stripe payout',
    source: 'QuickBooks',
    group: 'Customer receipts',
    amount: 5200,
  },
  {
    id: 'ci2',
    date: '2026-10-14',
    description: 'Stripe payout',
    source: 'QuickBooks',
    group: 'Customer receipts',
    amount: 3500,
  },
  {
    id: 'ci3',
    date: '2026-10-21',
    description: 'Stripe payout',
    source: 'QuickBooks',
    group: 'Customer receipts',
    amount: 5400,
  },
  {
    id: 'ci4',
    date: '2026-10-28',
    description: 'Stripe payout',
    source: 'QuickBooks',
    group: 'Customer receipts',
    amount: 1900,
  },
  {
    id: 'ci5',
    date: '2026-10-31',
    description: 'Mercury Savings · interest',
    source: 'QuickBooks',
    group: 'Other receipts',
    amount: 2700,
  },
];

export interface MathsLineData {
  label: string;
  /** A finished figure as text. */
  value: string;
  operator?: string;
}

export interface Drill {
  id: string;
  /** The metric's exact name. */
  title: string;
  /** The finished value as text. */
  value: string;
  plain: string;
  formula: string;
  maths: MathsLineData[];
  rowsCaption: string;
  rows: SourceRow[];
  /** What the AI CFO is asked when "Ask about this" is pressed. */
  question: string;
}

const meta = 'October 2026';

export const drills: Record<string, Drill> = {
  'projected-runway': {
    id: 'projected-runway',
    title: 'Projected runway',
    value: 'November 2027',
    plain: 'The month your cash is projected to run out if the business keeps growing the way it has.',
    formula: "The first month the Base forecast's ending cash goes below zero.",
    maths: [
      { label: 'Cash today', value: '$412,600' },
      { label: 'Projected ending cash, October 2027', value: '$27,100' },
      { label: 'Projected ending cash, November 2027', value: '−$2,000' },
      { label: 'Cash runs out in', value: 'November 2027', operator: '=' },
    ],
    rowsCaption: 'Bank balances the forecast starts from',
    rows: bankRows,
    question: 'Why does my cash run out in November 2027?',
  },
  'current-runway': {
    id: 'current-runway',
    title: 'Current runway',
    value: '12.0 months',
    plain: 'How long your cash lasts if you keep spending like the last six months.',
    formula: 'Available Cash ÷ 6-month average Net Cash Burn.',
    maths: [
      { label: 'Available Cash', value: '$412,600' },
      { label: '6-month average Net Cash Burn (May–Oct 2026)', value: '$34,400', operator: '÷' },
      { label: 'Current runway', value: '12.0 months', operator: '=' },
    ],
    rowsCaption: 'Bank balances',
    rows: bankRows,
    question: 'Why is my current runway 12 months when projected runway says November 2027?',
  },
  cash: {
    id: 'cash',
    title: 'Available Cash',
    value: '$412,600',
    plain: 'The money in your bank accounts at the end of October.',
    formula: 'The closing balance of each bank account, added up. Credit cards and loans are never cash.',
    maths: [
      { label: 'Mercury Checking ··4821', value: '$212,600' },
      { label: 'Mercury Savings ··7730', value: '$200,000', operator: '+' },
      { label: 'Available Cash', value: '$412,600', operator: '=' },
    ],
    rowsCaption: 'Bank accounts',
    rows: bankRows,
    question: 'What changed my cash balance in October?',
  },
  'net-cash-burn': {
    id: 'net-cash-burn',
    title: 'Net Cash Burn',
    value: '$36,200',
    plain: 'How much more cash left your bank than came in last month. Runway uses this one.',
    formula: 'Cash Burn minus Cash Revenue.',
    maths: [
      { label: 'Cash Burn', value: '$54,900' },
      { label: 'Cash Revenue', value: '$18,700', operator: '−' },
      { label: 'Net Cash Burn', value: '$36,200', operator: '=' },
    ],
    rowsCaption: 'Money out of the bank in October',
    rows: cashOutRows,
    question: 'Why did Net Cash Burn go up in October?',
  },
  'cash-burn': {
    id: 'cash-burn',
    title: 'Cash Burn',
    value: '$54,900',
    plain: 'All the money that left your bank accounts last month.',
    formula:
      'All money out, including loan repayments and interest. Card payments and own-account transfers are left out.',
    maths: [
      { label: 'Operating payments', value: '$51,800' },
      { label: 'Loan repayment and interest', value: '$3,100', operator: '+' },
      { label: 'Cash Burn', value: '$54,900', operator: '=' },
    ],
    rowsCaption: 'Money out of the bank in October',
    rows: cashOutRows,
    question: 'What made up Cash Burn in October?',
  },
  'gross-burn': {
    id: 'gross-burn',
    title: 'Gross Burn',
    value: '$52,300',
    plain: 'What it cost to run the company last month, from your profit and loss.',
    formula: 'Cost of goods sold plus operating expenses. Other Expenses is left out.',
    maths: [
      { label: 'Cost of goods sold', value: '$4,100' },
      { label: 'Operating expenses', value: '$48,200', operator: '+' },
      { label: 'Gross Burn', value: '$52,300', operator: '=' },
    ],
    rowsCaption: 'Expense transactions in October',
    rows: expenseRows,
    question: 'What is the difference between Gross Burn and Cash Burn?',
  },
  'operating-net-burn': {
    id: 'operating-net-burn',
    title: 'Operating Net Burn',
    value: '$33,100',
    plain:
      'How much more the business itself spent than it brought in, leaving out loans and investor money.',
    formula: 'Operating cash out minus operating cash in, with all financing left out.',
    maths: [
      { label: 'Operating cash out', value: '$51,800' },
      { label: 'Operating cash in', value: '$18,700', operator: '−' },
      { label: 'Operating Net Burn', value: '$33,100', operator: '=' },
    ],
    rowsCaption: 'Operating payments in October',
    rows: expenseRows,
    question: 'Why is Operating Net Burn lower than Net Cash Burn?',
  },
  'cash-revenue': {
    id: 'cash-revenue',
    title: 'Cash Revenue',
    value: '$18,700',
    plain: 'The money that came into your bank last month, leaving out transfers and financing.',
    formula: 'Money in, excluding transfers and financing inflows.',
    maths: [
      { label: 'Customer receipts (Stripe payouts)', value: '$16,000' },
      { label: 'Other receipts', value: '$2,700', operator: '+' },
      { label: 'Cash Revenue', value: '$18,700', operator: '=' },
    ],
    rowsCaption: 'Money into the bank in October',
    rows: cashInRows,
    question: 'What made up Cash Revenue in October?',
  },
  mrr: {
    id: 'mrr',
    title: 'MRR',
    value: '$17,200',
    plain: 'What your subscribers are billed each month, after discounts.',
    formula: 'Recurring subscription invoice lines, net of discounts. Annual plans ÷ 12.',
    maths: [
      { label: '4 × Starter at $900', value: '$3,600' },
      { label: '3 × Growth at $1,800', value: '$5,400', operator: '+' },
      { label: '2 × Scale at $3,500', value: '$7,000', operator: '+' },
      { label: '1 × Annual Growth ($14,400 ÷ 12)', value: '$1,200', operator: '+' },
      { label: 'MRR', value: '$17,200', operator: '=' },
    ],
    rowsCaption: 'Subscription invoice lines behind MRR',
    rows: invoiceRows,
    question: 'Why did MRR change in October?',
  },
  arr: {
    id: 'arr',
    title: 'ARR',
    value: '$206,400',
    plain: 'Your monthly recurring revenue, as a yearly figure.',
    formula: '12 × MRR.',
    maths: [
      { label: 'MRR', value: '$17,200' },
      { label: 'Months', value: '12', operator: '×' },
      { label: 'ARR', value: '$206,400', operator: '=' },
    ],
    rowsCaption: 'Subscription invoice lines behind MRR',
    rows: invoiceRows,
    question: 'How is ARR worked out?',
  },
  subscribers: {
    id: 'subscribers',
    title: 'Active subscribers',
    value: '10 of 12',
    plain: 'Customers with a subscription that is still running.',
    formula: 'Customers with at least one active subscription.',
    maths: [
      { label: 'Customers', value: '12' },
      { label: 'Cancelled (Ion Analytics, Cobalt Security)', value: '2', operator: '−' },
      { label: 'Active subscribers', value: '10', operator: '=' },
    ],
    rowsCaption: 'Active subscriptions',
    rows: invoiceRows,
    question: 'Which customers cancelled, and when?',
  },
  expenses: {
    id: 'expenses',
    title: 'Expenses by category',
    value: '$52,300',
    plain: 'Where the money went last month, in your own QuickBooks categories.',
    formula: 'Each expense transaction, grouped by its QuickBooks category.',
    maths: [
      ...expenseCategories.map((c, i) => ({
        label: c.name,
        value: `$${c.value.toLocaleString('en-US')}`,
        operator: i === 0 ? undefined : '+',
      })),
      { label: 'Total', value: '$52,300', operator: '=' },
    ],
    rowsCaption: 'Expense transactions in October',
    rows: expenseRows,
    question: 'What is my biggest cost, and is it growing?',
  },
};

export const drillMeta = `${meta} · Run ${company.runId} · Data as of 31 Oct 2026`;

/* ------------------------------------------------------------------------------------------
 * Home: the "since yesterday" brief
 * ---------------------------------------------------------------------------------------- */

export const sinceYesterday = [
  { id: 'b1', text: 'Beacon Health AI started a Starter plan. MRR is up $900 to $17,200.', drill: 'mrr' },
  { id: 'b2', text: 'Payroll went out: $15,700. Cash is $412,600.', drill: 'cash' },
  {
    id: 'b3',
    text: 'Projected runway is unchanged: cash runs out in November 2027.',
    drill: 'projected-runway',
  },
  { id: 'b4', text: 'One new item needs you: a bank account to confirm.', drill: undefined },
] as const;

/* ------------------------------------------------------------------------------------------
 * Action required
 * ---------------------------------------------------------------------------------------- */

export interface ActionItem {
  id: string;
  priority: 'High' | 'Medium' | 'Low';
  title: string;
  message: string;
  firstSeen: string;
  status: 'Open' | 'Dismissed' | 'Resolved';
  drill?: string;
  canDismiss: boolean;
  reason?: string;
}

export const actionItems: ActionItem[] = [
  {
    id: 'a1',
    priority: 'High',
    title: "Last night's Stripe sync failed",
    message:
      'We could not read Stripe at 2:00 am. Revenue is from 30 Oct 2026. Reconnect Stripe or refresh now.',
    firstSeen: '2026-11-19',
    status: 'Open',
    canDismiss: false,
  },
  {
    id: 'a2',
    priority: 'Medium',
    title: 'A bank account to confirm',
    message:
      'Is "Mercury Savings ··7730" a bank account? It holds $200,000 of your cash. Confirming keeps Available Cash right.',
    firstSeen: '2026-11-18',
    status: 'Open',
    drill: 'cash',
    canDismiss: true,
  },
  {
    id: 'a3',
    priority: 'Medium',
    title: 'Two payments look like duplicates',
    message: 'GitHub was paid $1,240 on 2 Oct and again on 6 Oct, 4 days apart. Check that both are real.',
    firstSeen: '2026-11-12',
    status: 'Open',
    drill: 'expenses',
    canDismiss: true,
  },
  {
    id: 'a4',
    priority: 'Medium',
    title: 'Add a card for your StratiqAI plan',
    message: 'You skipped the card during setup. Add one in Settings, under Billing, before your trial ends.',
    firstSeen: '2026-11-05',
    status: 'Open',
    canDismiss: true,
  },
  {
    id: 'a5',
    priority: 'Low',
    title: '12% of transactions are uncategorised',
    message: "12% of October's transactions are uncategorised. Totals are right; categories are incomplete.",
    firstSeen: '2026-11-02',
    status: 'Open',
    drill: 'expenses',
    canDismiss: true,
  },
  {
    id: 'a6',
    priority: 'Medium',
    title: 'Growth rate capped at 20%',
    message: 'August revenue growth was 31%. The forecast used the 20% cap instead.',
    firstSeen: '2026-09-03',
    status: 'Dismissed',
    canDismiss: true,
    reason: 'One-off: an annual plan was paid at once. Priya, 4 Sep 2026.',
  },
  {
    id: 'a7',
    priority: 'High',
    title: 'QuickBooks connection expired',
    message: 'QuickBooks was reconnected on 14 Oct 2026. Nothing more to do.',
    firstSeen: '2026-10-13',
    status: 'Resolved',
    canDismiss: false,
  },
];

/* ------------------------------------------------------------------------------------------
 * Scenarios: saved Custom versions and the Decisions history
 * ---------------------------------------------------------------------------------------- */

export const customVersions = [
  {
    id: 'v3',
    label: 'Version 3',
    saved: '2026-11-12',
    author: 'Priya Raman',
    revenueGrowth: 0.035,
    expenseGrowth: 0.02,
    reason: 'Hiring two engineers in January; expect faster growth from the Scale plan.',
    runsOut: '2027-09',
  },
  {
    id: 'v2',
    label: 'Version 2',
    saved: '2026-10-02',
    author: 'Priya Raman',
    revenueGrowth: 0.04,
    expenseGrowth: 0,
    reason: 'What if we freeze hiring until the next round?',
    runsOut: '2028-03',
  },
  {
    id: 'v1',
    label: 'Version 1',
    saved: '2026-08-20',
    author: 'Sam Okafor',
    revenueGrowth: 0.01,
    expenseGrowth: 0.01,
    reason: 'A cautious case for the board deck.',
    runsOut: '2027-10',
  },
] as const;

export interface DecisionEvent {
  id: string;
  date: string;
  type: 'Assumptions' | 'Dismissals' | 'Confirmations';
  who: string;
  what: string;
  why: string;
}

export const decisions: DecisionEvent[] = [
  {
    id: 'd1',
    date: '2026-11-12',
    type: 'Assumptions',
    who: 'Priya Raman',
    what: 'Saved Custom scenario, version 3: revenue growth 3.5% a month, expense growth 2.0% a month.',
    why: 'Hiring two engineers in January; expect faster growth from the Scale plan.',
  },
  {
    id: 'd2',
    date: '2026-10-14',
    type: 'Confirmations',
    who: 'Sam Okafor',
    what: 'Confirmed "Mercury Checking ··4821" as a bank account.',
    why: 'Our main operating account.',
  },
  {
    id: 'd3',
    date: '2026-10-02',
    type: 'Assumptions',
    who: 'Priya Raman',
    what: 'Saved Custom scenario, version 2: revenue growth 4.0% a month, expense growth 0.0% a month.',
    why: 'What if we freeze hiring until the next round?',
  },
  {
    id: 'd4',
    date: '2026-09-04',
    type: 'Dismissals',
    who: 'Priya Raman',
    what: 'Dismissed "Growth rate capped at 20%".',
    why: 'One-off: an annual plan was paid at once.',
  },
  {
    id: 'd5',
    date: '2026-08-20',
    type: 'Assumptions',
    who: 'Sam Okafor',
    what: 'Saved Custom scenario, version 1: revenue growth 1.0% a month, expense growth 1.0% a month.',
    why: 'A cautious case for the board deck.',
  },
  {
    id: 'd6',
    date: '2026-07-09',
    type: 'Dismissals',
    who: 'Sam Okafor',
    what: 'Dismissed "Two payments look like duplicates" (AWS, 1 and 3 Jul).',
    why: 'Two real invoices: June usage and a reserved-instance fee.',
  },
];

/* ------------------------------------------------------------------------------------------
 * Ask (AI CFO): a sample conversation, suggested questions and "What I remember"
 * ---------------------------------------------------------------------------------------- */

export const suggestedQuestions = [
  'Why did Net Cash Burn go up in October?',
  'What is my biggest cost, and is it growing?',
  'When does my cash run out?',
  'Which customers cancelled, and when?',
] as const;

export interface ChatMessage {
  id: string;
  role: 'founder' | 'assistant';
  text: string;
  sources?: { label: string; drill: string }[];
  memories?: string[];
  footer?: string;
  customScenario?: boolean;
}

export const conversations = [
  { id: 'conv1', title: 'Why did burn go up in October?', date: '2026-11-19' },
  { id: 'conv2', title: 'Can we afford two engineers in January?', date: '2026-11-12' },
  { id: 'conv3', title: 'Board deck numbers for Q3', date: '2026-10-03' },
] as const;

export const sampleConversation: ChatMessage[] = [
  { id: 'm1', role: 'founder', text: 'Why did Net Cash Burn go up in October?' },
  {
    id: 'm2',
    role: 'assistant',
    text: 'Net Cash Burn was $36,200 in October, up $400 from September. Cash Burn rose $1,600, mostly payroll (up $1,200) and a one-off event sponsorship ($800). Cash Revenue rose $1,200, which covered most of it.',
    sources: [
      { label: 'Net Cash Burn · Oct 2026', drill: 'net-cash-burn' },
      { label: 'Expenses · Oct 2026', drill: 'expenses' },
      { label: 'Cash Revenue · Oct 2026', drill: 'cash-revenue' },
    ],
    footer: 'Data as of 31 Oct 2026 · Run #R-0412',
  },
  { id: 'm3', role: 'founder', text: 'Does that change when my cash runs out?' },
  {
    id: 'm4',
    role: 'assistant',
    text: 'No. Projected runway is unchanged: cash runs out in November 2027 in the Base forecast (between May 2027 in the Worst case and August 2028 in the Best). Your hiring plan from 12 Nov is not in Base; you saved it as a Custom scenario, where cash runs out in September 2027.',
    sources: [{ label: 'Projected runway · Base', drill: 'projected-runway' }],
    memories: ['using: hiring plan, 12 Nov'],
    footer: 'Data as of 31 Oct 2026 · Run #R-0412',
  },
];

export interface Memory {
  id: string;
  type: 'Decisions' | 'Plans' | 'Preferences' | 'Company facts';
  text: string;
  from: string;
  date: string;
}

export const memories: Memory[] = [
  {
    id: 'mem1',
    type: 'Plans',
    text: 'Hiring two engineers in January 2027.',
    from: 'Custom scenario, version 3',
    date: '2026-11-12',
  },
  {
    id: 'mem2',
    type: 'Decisions',
    text: 'The 31% growth in August was a one-off (an annual plan paid at once).',
    from: 'Dismissal of "Growth rate capped at 20%"',
    date: '2026-09-04',
  },
  {
    id: 'mem3',
    type: 'Preferences',
    text: 'Prefers answers with the monthly figure first, then the yearly one.',
    from: 'Conversation "Board deck numbers for Q3"',
    date: '2026-10-03',
  },
  {
    id: 'mem4',
    type: 'Company facts',
    text: 'Raised a $1,000,000 seed round in February 2025.',
    from: 'Conversation "Board deck numbers for Q3"',
    date: '2026-10-03',
  },
  {
    id: 'mem5',
    type: 'Decisions',
    text: 'The two AWS payments in July were both real invoices.',
    from: 'Dismissal of a duplicates item',
    date: '2026-07-09',
  },
];

/* ------------------------------------------------------------------------------------------
 * Connections (DATA side: QuickBooks and the founder's own Stripe)
 * ---------------------------------------------------------------------------------------- */

export const connections = [
  {
    id: 'quickbooks' as const,
    name: 'QuickBooks',
    status: 'Connected' as const,
    account: 'Northwind Labs, Inc.',
    lastSynced: '19 Nov 2026, 6:04 am',
    feeds: 'Cash, the four burns, runway, profit and loss, spending',
  },
  {
    id: 'stripe' as const,
    name: 'Stripe',
    status: 'Needs attention' as const,
    account: 'Northwind Labs',
    lastSynced: '18 Nov 2026, 2:01 am',
    feeds: 'MRR, ARR, churn, subscribers, customers',
  },
];

export const syncHistory = [
  {
    id: 's1',
    when: '19 Nov 2026, 6:04 am',
    source: 'QuickBooks',
    trigger: 'Refresh now',
    result: 'Succeeded',
    detail: '214 transactions read',
  },
  {
    id: 's2',
    when: '19 Nov 2026, 2:00 am',
    source: 'Stripe',
    trigger: 'Nightly',
    result: 'Failed',
    detail: 'Stripe did not answer. We will try again tonight.',
  },
  {
    id: 's3',
    when: '19 Nov 2026, 2:00 am',
    source: 'QuickBooks',
    trigger: 'Nightly',
    result: 'Succeeded',
    detail: '209 transactions read',
  },
  {
    id: 's4',
    when: '18 Nov 2026, 2:01 am',
    source: 'Stripe',
    trigger: 'Nightly',
    result: 'Succeeded',
    detail: '12 customers, 12 subscriptions',
  },
  {
    id: 's5',
    when: '18 Nov 2026, 2:00 am',
    source: 'QuickBooks',
    trigger: 'Nightly',
    result: 'Succeeded',
    detail: '203 transactions read',
  },
  {
    id: 's6',
    when: '17 Nov 2026, 2:01 am',
    source: 'Stripe',
    trigger: 'Nightly',
    result: 'Succeeded',
    detail: '12 customers, 12 subscriptions',
  },
] as const;

/* ------------------------------------------------------------------------------------------
 * Settings
 * ---------------------------------------------------------------------------------------- */

export const team = [
  { id: 'u1', name: 'Priya Raman', email: 'priya@northwindlabs.example', role: 'Owner', status: 'Active' },
  { id: 'u2', name: 'Sam Okafor', email: 'sam@northwindlabs.example', role: 'Admin', status: 'Active' },
  {
    id: 'u3',
    name: 'Dana Whitfield',
    email: 'dana@northwindlabs.example',
    role: 'Viewer',
    status: 'Invited',
  },
] as const;

/** BILLING side: StratiqAI charging this company. Never mixed with the Stripe data connection. */
export const billing = {
  plan: 'Early bird',
  price: '$400 a month',
  status: 'Trial · ends 5 Dec 2026',
  card: null as string | null,
  invoices: [] as { id: string; date: string; amount: number; status: string }[],
};

export const notificationSettings = [
  { id: 'morning', label: 'Morning email', hint: 'A short brief of what changed since yesterday.', on: true },
  { id: 'actions', label: 'Action-required alerts', hint: 'An email when a High item appears.', on: true },
  { id: 'sync', label: 'Sync finished', hint: 'An email when a long first sync is done.', on: false },
] as const;

/* ------------------------------------------------------------------------------------------
 * Admin console (StratiqAI staff). No client numbers by default.
 * ---------------------------------------------------------------------------------------- */

export interface Lead {
  id: string;
  name: string;
  work_email: string;
  company: string;
  stage: string;
  heard_from: string;
  challenge: string;
  loi_interest: boolean;
  plan_interest: string;
  status: 'New' | 'Contacted' | 'Won' | 'Lost';
  received: string;
  notes: string;
}

export const leads: Lead[] = [
  {
    id: 'l1',
    name: 'Maya Lindqvist',
    work_email: 'maya@tidewater.example',
    company: 'Tidewater Robotics',
    stage: 'seed',
    heard_from: 'A founder friend',
    challenge: 'I never know how long our cash lasts once we hire.',
    loi_interest: true,
    plan_interest: 'design-partner',
    status: 'New',
    received: '2026-11-19',
    notes: '',
  },
  {
    id: 'l2',
    name: 'Jonah Feld',
    work_email: 'jonah@crestline.example',
    company: 'Crestline Health',
    stage: 'series-a',
    heard_from: 'LinkedIn',
    challenge: 'Board asks for burn every month and it takes me a day in spreadsheets.',
    loi_interest: false,
    plan_interest: 'early-bird',
    status: 'New',
    received: '2026-11-18',
    notes: '',
  },
  {
    id: 'l3',
    name: 'Aiko Tanabe',
    work_email: 'aiko@lanternpay.example',
    company: 'LanternPay',
    stage: 'seed',
    heard_from: 'Newsletter',
    challenge: 'Stripe and QuickBooks never agree on revenue.',
    loi_interest: true,
    plan_interest: 'early-bird',
    status: 'Contacted',
    received: '2026-11-15',
    notes: 'Call booked for 21 Nov.',
  },
  {
    id: 'l4',
    name: 'Priya Raman',
    work_email: 'priya@northwindlabs.example',
    company: 'Northwind Labs',
    stage: 'seed',
    heard_from: 'Design partner referral',
    challenge: 'Runway planning before the next round.',
    loi_interest: true,
    plan_interest: 'design-partner',
    status: 'Won',
    received: '2026-10-20',
    notes: 'Invited 28 Oct. Onboarded 2 Nov.',
  },
  {
    id: 'l5',
    name: 'Tomás Rivera',
    work_email: 'tomas@fieldnote.example',
    company: 'Fieldnote',
    stage: 'pre-seed',
    heard_from: 'Search',
    challenge: 'Just exploring.',
    loi_interest: false,
    plan_interest: 'standard',
    status: 'Lost',
    received: '2026-10-11',
    notes: 'No QuickBooks yet. Revisit in 2027.',
  },
  {
    id: 'l6',
    name: 'Grace Achebe',
    work_email: 'grace@orchardiq.example',
    company: 'Orchard IQ',
    stage: 'series-a',
    heard_from: 'Conference',
    challenge: 'Our fractional CFO is leaving.',
    loi_interest: true,
    plan_interest: 'early-bird',
    status: 'Contacted',
    received: '2026-11-08',
    notes: 'Sent the one-pager.',
  },
];

export interface Client {
  id: string;
  company: string;
  owner: string;
  plan: string;
  onboarding: { step: string; state: 'done' | 'current' | 'upcoming' | 'skipped' | 'error' }[];
  onboardingSummary: string;
  quickbooks: string;
  stripe: string;
  lastSync: string;
  syncHealth: 'Healthy' | 'Failing' | 'Not started';
  team: number;
}

const stepNames = [
  'Set password',
  'Welcome',
  'Company details',
  'Plan & card',
  'Connect QuickBooks',
  'Connect Stripe',
  'Reading your books',
  'First look',
];
const steps = (states: Client['onboarding'][number]['state'][]) =>
  stepNames.map((step, i) => ({ step, state: states[i] ?? 'upcoming' }));

export const clients: Client[] = [
  {
    id: 'cl1',
    company: 'Northwind Labs',
    owner: 'Priya Raman',
    plan: 'Early bird',
    onboarding: steps(['done', 'done', 'done', 'skipped', 'done', 'done', 'done', 'done']),
    onboardingSummary: 'Finished · card skipped',
    quickbooks: 'Connected',
    stripe: 'Needs attention',
    lastSync: '19 Nov 2026, 6:04 am',
    syncHealth: 'Failing',
    team: 3,
  },
  {
    id: 'cl2',
    company: 'LanternPay',
    owner: 'Aiko Tanabe',
    plan: 'Early bird',
    onboarding: steps(['done', 'done', 'done', 'done', 'error']),
    onboardingSummary: 'Step 5 of 8 · QuickBooks access was not granted',
    quickbooks: 'Not connected',
    stripe: 'Not connected',
    lastSync: 'Never',
    syncHealth: 'Not started',
    team: 1,
  },
  {
    id: 'cl3',
    company: 'Orchard IQ',
    owner: 'Grace Achebe',
    plan: 'Early bird',
    onboarding: steps(['done', 'done', 'current']),
    onboardingSummary: 'Step 3 of 8 · Company details',
    quickbooks: 'Not connected',
    stripe: 'Not connected',
    lastSync: 'Never',
    syncHealth: 'Not started',
    team: 1,
  },
  {
    id: 'cl4',
    company: 'Harborview Analytics',
    owner: 'Lena Brandt',
    plan: 'Design partner',
    onboarding: steps(['done', 'done', 'done', 'done', 'done', 'skipped', 'done', 'done']),
    onboardingSummary: 'Finished · no Stripe',
    quickbooks: 'Connected',
    stripe: 'Not connected',
    lastSync: '19 Nov 2026, 2:00 am',
    syncHealth: 'Healthy',
    team: 2,
  },
];

export const invites = [
  {
    id: 'i1',
    email: 'maya@tidewater.example',
    company: 'Tidewater Robotics',
    sent: '2026-11-19',
    status: 'Sent',
    expires: '2026-11-26',
  },
  {
    id: 'i2',
    email: 'aiko@lanternpay.example',
    company: 'LanternPay',
    sent: '2026-11-16',
    status: 'Accepted',
    expires: '2026-11-23',
  },
  {
    id: 'i3',
    email: 'grace@orchardiq.example',
    company: 'Orchard IQ',
    sent: '2026-11-10',
    status: 'Accepted',
    expires: '2026-11-17',
  },
  {
    id: 'i4',
    email: 'jonah@crestline.example',
    company: 'Crestline Health',
    sent: '2026-11-01',
    status: 'Expired',
    expires: '2026-11-08',
  },
] as const;
