// One place to rename the product, the AI CFO, and the demo company.
export const BRAND = {
  product: 'StratiqAI',
  assistant: 'Nova',
  assistantRole: 'AI CFO',
  company: 'Northstar Metrics',
  companyBlurb: 'B2B analytics SaaS · Seed stage',
  founder: 'Alex',
  founderFull: 'Alex Rivera',
  accountant: 'Priya Shah',
  accountantFirm: 'Ledgerline CPAs',
  investorLead: 'Fieldstone Ventures',
} as const;

// The demo is deterministic: the app always believes "today" is this date.
// Books are closed through October; November is the month in progress.
export const TODAY = new Date(2026, 10, 12); // Thu 12 Nov 2026
export const MONTH_PROGRESS = 12 / 30;
