// October 2026 source transactions — what "Trace to source" drills down to.
// Every group must sum exactly to the matching October figure in company.ts (checked in src/engine/checks.ts).
import type { SpendCategory } from './company';

export type SourceSystem = 'Stripe' | 'QuickBooks' | 'Gusto' | 'Mercury';

export interface LedgerLine {
  date: string; // display date, e.g. "Oct 15"
  payee: string;
  memo: string;
  source: SourceSystem;
  ref: string; // id in the source system
  amount: number;
}

export type LedgerGroup = SpendCategory | 'subscriptions' | 'services';

// prettier-ignore
export const OCTOBER_LEDGER: Record<LedgerGroup, LedgerLine[]> = {
  subscriptions: [
    { date: 'Oct 1 to 31', payee: 'Summit Retail Group', memo: 'Scale plan, monthly', source: 'Stripe', ref: 'sub_1Q8sRt', amount: 3_800 },
    { date: 'Oct 1 to 31', payee: 'Cedar & Pine Health', memo: 'Scale plan, monthly', source: 'Stripe', ref: 'sub_1P2cPh', amount: 3_200 },
    { date: 'Oct 1 to 31', payee: 'Atlas Freight', memo: 'Growth plan, monthly', source: 'Stripe', ref: 'sub_1NvAfr', amount: 2_900 },
    { date: 'Oct 1 to 31', payee: 'Brightwave Media', memo: 'Growth plan, upgraded 9 Oct', source: 'Stripe', ref: 'sub_1R0bWm', amount: 2_600 },
    { date: 'Oct 1 to 31', payee: 'Harbor Logistics', memo: 'Annual contract, monthly share', source: 'Stripe', ref: 'sub_1M7hLg', amount: 2_400 },
    { date: 'Oct 1 to 31', payee: '41 other customers', memo: 'Starter + Growth plans', source: 'Stripe', ref: '41 subscriptions', amount: 52_600 },
  ],
  services: [
    { date: 'Oct 14', payee: 'Brightwave Media', memo: 'Onboarding & data migration', source: 'QuickBooks', ref: 'INV-1042', amount: 3_000 },
  ],
  payroll: [
    { date: 'Oct 1', payee: 'Payroll run, 1st half', memo: '12 people incl. taxes & benefits', source: 'Gusto', ref: 'PR-2026-19', amount: 66_000 },
    { date: 'Oct 15', payee: 'Payroll run, 2nd half', memo: '12 people incl. taxes & benefits', source: 'Gusto', ref: 'PR-2026-20', amount: 66_000 },
  ],
  contractors: [
    { date: 'Oct 31', payee: 'Studio Hale (design)', memo: '48 hrs, dashboard redesign', source: 'QuickBooks', ref: 'BILL-7731', amount: 4_800 },
    { date: 'Oct 31', payee: 'J. Okafor (QA)', memo: '30 hrs, release testing', source: 'QuickBooks', ref: 'BILL-7732', amount: 2_400 },
  ],
  hosting: [
    { date: 'Oct 3', payee: 'Amazon Web Services', memo: 'Compute + storage', source: 'Mercury', ref: 'card ••4410', amount: 7_450 },
    { date: 'Oct 3', payee: 'Vercel', memo: 'Pro team', source: 'Mercury', ref: 'card ••4410', amount: 640 },
    { date: 'Oct 5', payee: 'Datadog', memo: 'Infra monitoring', source: 'Mercury', ref: 'card ••4410', amount: 510 },
  ],
  software: [
    { date: 'Oct 1', payee: 'HubSpot', memo: 'Sales Hub, 4 seats (upgraded)', source: 'Mercury', ref: 'card ••4410', amount: 1_600 },
    { date: 'Oct 1', payee: 'Google Workspace', memo: '12 users', source: 'Mercury', ref: 'card ••4410', amount: 1_020 },
    { date: 'Oct 2', payee: 'Slack', memo: 'Business+', source: 'Mercury', ref: 'card ••4410', amount: 960 },
    { date: 'Oct 2', payee: 'GitHub', memo: 'Team + Actions', source: 'Mercury', ref: 'card ••4410', amount: 840 },
    { date: 'Oct 4', payee: 'Figma', memo: 'Professional', source: 'Mercury', ref: 'card ••4410', amount: 720 },
    { date: 'Oct 6', payee: 'Notion', memo: 'Plus', source: 'Mercury', ref: 'card ••4410', amount: 480 },
    { date: 'Oct 6', payee: 'Linear', memo: 'Standard', source: 'Mercury', ref: 'card ••4410', amount: 480 },
  ],
  marketing: [
    { date: 'Oct 8', payee: 'Northlight Films', memo: 'Launch video', source: 'QuickBooks', ref: 'BILL-7719', amount: 6_000 },
    { date: 'Oct 1 to 31', payee: 'Google Ads', memo: 'Search campaigns', source: 'Mercury', ref: 'card ••8802', amount: 4_200 },
    { date: 'Oct 21', payee: 'Product Hunt', memo: 'Launch-day promoted slot', source: 'Mercury', ref: 'card ••8802', amount: 2_400 },
    { date: 'Oct 12', payee: 'Data Council', memo: 'Community sponsorship', source: 'QuickBooks', ref: 'BILL-7724', amount: 2_200 },
  ],
  rent: [
    { date: 'Oct 1', payee: 'WeWork, 2nd St', memo: '12-desk private office', source: 'Mercury', ref: 'ACH 50119', amount: 6_000 },
  ],
  other: [
    { date: 'Oct 9 to 23', payee: 'Travel (3 trips)', memo: 'Customer visits: Chicago, Austin', source: 'Mercury', ref: 'cards ••4410/••8802', amount: 1_640 },
    { date: 'Oct 1', payee: 'Vouch', memo: 'Business insurance, monthly', source: 'Mercury', ref: 'ACH 50120', amount: 780 },
    { date: 'Oct 17', payee: 'Clerky + Delaware filings', memo: 'Legal & admin', source: 'QuickBooks', ref: 'BILL-7727', amount: 680 },
  ],
};

// Where today's cash sits. The operating balance is whatever isn't in treasury (see engine/trace.ts).
export const TREASURY_BALANCE = 1_000_000;

// Things Nova wasn't sure about and handed to the accountant instead of guessing.
export const FLAGGED_FOR_ACCOUNTANT = [
  { payee: 'Data Council', amount: 2_200, why: 'Sponsorship or marketing event? It changes how it’s categorised for tax.' },
  { payee: 'Clerky + Delaware filings', amount: 680, why: 'Part of this may belong to the 2025 tax year.' },
];
