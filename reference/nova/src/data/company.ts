// Sample company: Northstar Metrics. All amounts are USD per month.
// This is the ONLY place raw figures live; everything on screen is computed from it in src/engine.

export type SpendCategory = 'payroll' | 'contractors' | 'hosting' | 'software' | 'marketing' | 'rent' | 'other';

export interface MonthRecord {
  key: string; // 2026-10
  label: string; // Oct
  year: number;
  mrr: number; // monthly subscription income at month end
  services: number; // one-off onboarding / services income
  spend: Record<SpendCategory, number>;
  financing: number; // money raised that month
  headcount: number;
  customers: number;
  newCustomers: number;
  churnedCustomers: number;
  newMrr: number;
  expansionMrr: number;
  churnedMrr: number;
}

const m = (
  key: string,
  label: string,
  mrr: number,
  services: number,
  payroll: number,
  contractors: number,
  hosting: number,
  software: number,
  marketing: number,
  rent: number,
  other: number,
  financing: number,
  headcount: number,
  customers: number,
  newCustomers: number,
  churnedCustomers: number,
  newMrr: number,
  expansionMrr: number,
  churnedMrr: number,
): MonthRecord => ({
  key,
  label,
  year: Number(key.slice(0, 4)),
  mrr,
  services,
  spend: { payroll, contractors, hosting, software, marketing, rent, other },
  financing,
  headcount,
  customers,
  newCustomers,
  churnedCustomers,
  newMrr,
  expansionMrr,
  churnedMrr,
});

export const OPENING_CASH = 410_000; // cash on 1 Nov 2025

// prettier-ignore
export const HISTORY: MonthRecord[] = [
  //      key        label  mrr     svc    payroll contr hosting soft  mktg   rent  other finance    hc cust new churn newMrr expMrr churnMrr
  m('2025-11', 'Nov', 38_000, 2_000, 77_000, 5_000, 6_000, 4_000, 8_000, 6_000, 2_000, 0,          7, 28, 3, 0, 3_600,   400,     0),
  m('2025-12', 'Dec', 40_400, 2_000, 77_000, 5_200, 6_200, 4_200, 8_000, 6_000, 1_800, 2_000_000,  7, 29, 2, 1, 2_900,   700, 1_200),
  m('2026-01', 'Jan', 42_100, 2_500, 88_000, 5_500, 6_400, 4_400, 8_600, 6_000, 2_100, 0,          8, 30, 2, 1, 2_600,   300, 1_200),
  m('2026-02', 'Feb', 44_900, 2_500, 88_000, 5_500, 6_700, 4_500, 9_200, 6_000, 2_300, 0,          8, 32, 2, 0, 2_400,   400,     0),
  m('2026-03', 'Mar', 47_200, 2_500, 99_000, 6_000, 7_000, 4_700, 9_800, 6_000, 2_500, 0,          9, 33, 2, 1, 2_900,   600, 1_200),
  m('2026-04', 'Apr', 49_800, 3_000, 99_000, 6_000, 7_100, 4_900, 10_400, 6_000, 2_600, 0,         9, 35, 2, 0, 2_100,   500,     0),
  m('2026-05', 'May', 52_600, 2_500, 110_000, 6_500, 7_400, 5_100, 10_800, 6_000, 3_200, 0,       10, 36, 2, 1, 3_400,   600, 1_200),
  m('2026-06', 'Jun', 55_100, 3_000, 110_000, 6_500, 7_200, 5_300, 11_400, 6_000, 3_600, 0,       10, 38, 2, 0, 2_000,   500,     0),
  m('2026-07', 'Jul', 58_300, 3_000, 121_000, 6_800, 7_600, 5_400, 12_000, 6_000, 3_200, 0,       11, 40, 3, 1, 3_500,   900, 1_200),
  m('2026-08', 'Aug', 61_000, 3_000, 121_000, 7_000, 7_900, 5_600, 11_600, 6_000, 3_400, 0,       11, 42, 2, 0, 2_100,   600,     0),
  m('2026-09', 'Sep', 64_200, 3_000, 121_000, 7_000, 8_200, 5_800, 11_800, 6_000, 3_600, 0,       11, 44, 3, 1, 3_600,   800, 1_200),
  m('2026-10', 'Oct', 67_500, 3_000, 132_000, 7_200, 8_600, 6_100, 14_800, 6_000, 3_100, 0,       12, 46, 3, 1, 3_500, 1_000, 1_200),
];

// Cohort used for net revenue retention: customers we had 12 months ago.
export const NRR_COHORT = { startMrr: 38_000, currentMrr: 41_420 };

// Cost-of-revenue share of hosting + payment fees + support tools (for gross margin).
export const COGS = { hostingShare: 1, paymentFeeRate: 0.029, supportTools: 1_100 };

export const CATEGORY_LABEL: Record<SpendCategory, string> = {
  payroll: 'Team salaries',
  contractors: 'Contractors',
  hosting: 'Servers & hosting',
  software: 'Software tools',
  marketing: 'Marketing',
  rent: 'Office',
  other: 'Everything else',
};

// What we planned for October (set at the September board meeting). Compared against HISTORY's October actuals.
export const OCTOBER_PLAN: { revenue: number; spend: Record<SpendCategory, number> } = {
  revenue: 66_800,
  spend: { payroll: 121_000, contractors: 7_000, hosting: 8_300, software: 5_900, marketing: 11_500, rent: 6_000, other: 3_500 },
};

// Why each October line landed where it did vs the plan (plain English).
export const OCTOBER_VARIANCE_REASON: Partial<Record<SpendCategory | 'revenue', string>> = {
  payroll: 'Maya started three weeks earlier than planned',
  marketing: 'launch video and Product Hunt ads',
  hosting: 'more customer data processed',
  software: 'HubSpot seat upgrade',
  revenue: 'Brightwave expanded and paid for onboarding',
};

// November 2026 — month in progress (12 of 30 days elapsed).
export const NOVEMBER_BUDGET: { category: SpendCategory; budget: number; spent: number; note: string }[] = [
  { category: 'payroll', budget: 132_000, spent: 66_000, note: 'First of two payroll runs went out on 1 Nov.' },
  { category: 'marketing', budget: 14_000, spent: 9_800, note: 'SaaStr booth deposit landed early in the month.' },
  { category: 'software', budget: 6_300, spent: 5_740, note: 'Three new tools were added this month.' },
  { category: 'hosting', budget: 8_900, spent: 3_420, note: 'On pace with usage.' },
  { category: 'contractors', budget: 7_200, spent: 2_400, note: 'Design contractor invoices at month end.' },
  { category: 'rent', budget: 6_000, spent: 6_000, note: 'Paid for the month.' },
  { category: 'other', budget: 3_200, spent: 1_150, note: 'Travel and admin.' },
];

export interface Receivable {
  customer: string;
  amount: number;
  daysOverdue: number;
  likelihood: number; // 0..1
  expectedWeek: number; // 1..13
  note: string;
}

export const RECEIVABLES: Receivable[] = [
  { customer: 'Harbor Logistics', amount: 18_400, daysOverdue: 34, likelihood: 0.62, expectedWeek: 4, note: 'Annual contract, paid late last year too.' },
  { customer: 'Cedar & Pine Health', amount: 12_000, daysOverdue: 0, likelihood: 0.95, expectedWeek: 2, note: 'Always pays on time.' },
  { customer: 'Atlas Freight', amount: 9_600, daysOverdue: 12, likelihood: 0.85, expectedWeek: 3, note: 'Finance contact asked for a W-9; sent.' },
  { customer: 'Brightwave Media', amount: 7_200, daysOverdue: 0, likelihood: 0.93, expectedWeek: 5, note: 'Just expanded their plan.' },
  { customer: 'Quill Analytics', amount: 6_400, daysOverdue: 61, likelihood: 0.35, expectedWeek: 9, note: 'Two reminders unanswered.' },
  { customer: 'Summit Retail Group', amount: 15_000, daysOverdue: 0, likelihood: 0.9, expectedWeek: 7, note: 'Invoice goes out 20 Nov.' },
];

export interface Payable {
  vendor: string;
  amount: number;
  week: number;
  kind: string;
}

export const PAYABLES: Payable[] = [
  { vendor: 'Payroll (2nd run)', amount: 66_000, week: 1, kind: 'Payroll' },
  { vendor: 'AWS (annual reserved instances)', amount: 21_600, week: 3, kind: 'Infrastructure' },
  { vendor: 'Payroll (1st run)', amount: 68_000, week: 3, kind: 'Payroll' },
  { vendor: 'SaaStr booth balance', amount: 9_000, week: 4, kind: 'Marketing' },
  { vendor: 'Payroll (2nd run)', amount: 68_000, week: 5, kind: 'Payroll' },
  { vendor: 'Business insurance renewal', amount: 14_800, week: 6, kind: 'Insurance' },
  { vendor: 'Payroll (1st run)', amount: 68_000, week: 7, kind: 'Payroll' },
  { vendor: 'Delaware franchise tax', amount: 4_200, week: 8, kind: 'Tax' },
  { vendor: 'Payroll (2nd run)', amount: 68_000, week: 9, kind: 'Payroll' },
  { vendor: 'Payroll (1st run)', amount: 69_000, week: 11, kind: 'Payroll' },
  { vendor: 'Payroll (2nd run)', amount: 69_000, week: 13, kind: 'Payroll' },
];
