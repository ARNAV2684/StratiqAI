import { FakeBooks, type FakeAccount, type FakeParty, type FakeTxn } from './fake-books';

/**
 * A small, fictional set of books used by the QuickBooks tests and to generate the fixture files.
 * Six months (June to November 2026), with the edge cases the connector must handle planted on
 * purpose. Nothing here is real data.
 *
 * Planted cases:
 * - an "Opening Balance" setup entry (1 Jun);
 * - a transfer between the company's own bank accounts (3 Aug);
 * - two look-alike payments to SaaS North, $12,000 each, 9 days apart (7 and 16 Sep);
 * - two payments to Cooley of the same amount 12 days apart (outside the 10-day window, 4 and 16 Oct);
 * - uncategorised spending (20 Oct);
 * - a multi-line journal entry whose split is "-Split-" (2 Nov);
 * - a sub-account (Marketing › Ads) and a credit card that is not cash.
 */
export const ACC = {
  checking: '35',
  savings: '36',
  receivable: '84',
  card: '41',
  payable: '33',
  openingEquity: '51',
  subscriptions: '1',
  services: '2',
  hosting: '60',
  payroll: '70',
  marketing: '71',
  ads: '72',
  software: '73',
  legal: '75',
  uncategorized: '74',
  interest: '80',
} as const;

export const practiceAccounts = (): FakeAccount[] => [
  { id: ACC.checking, name: 'Checking', type: 'Bank', subType: 'Checking' },
  { id: ACC.savings, name: 'Savings', type: 'Bank', subType: 'Savings' },
  { id: ACC.receivable, name: 'Accounts Receivable (A/R)', type: 'Accounts Receivable' },
  { id: ACC.card, name: 'Company Credit Card', type: 'Credit Card', subType: 'CreditCard' },
  { id: ACC.payable, name: 'Accounts Payable (A/P)', type: 'Accounts Payable' },
  { id: ACC.openingEquity, name: 'Opening Balance Equity', type: 'Equity', subType: 'OpeningBalanceEquity' },
  { id: ACC.subscriptions, name: 'Subscription Revenue', type: 'Income' },
  { id: ACC.services, name: 'Services Revenue', type: 'Income' },
  { id: ACC.hosting, name: 'Hosting', type: 'Cost of Goods Sold' },
  { id: ACC.payroll, name: 'Payroll', type: 'Expense' },
  { id: ACC.marketing, name: 'Marketing', type: 'Expense' },
  { id: ACC.ads, name: 'Ads', type: 'Expense', parentId: ACC.marketing },
  { id: ACC.software, name: 'Software', type: 'Expense' },
  { id: ACC.legal, name: 'Legal', type: 'Expense' },
  { id: ACC.uncategorized, name: 'Uncategorized Expense', type: 'Expense' },
  { id: ACC.interest, name: 'Interest Earned', type: 'Other Income' },
];

export const PARTY = {
  atlas: '5',
  gusto: '11',
  aws: '12',
  meta: '13',
  saasNorth: '14',
  cooley: '15',
} as const;

export const practiceParties = (): FakeParty[] => [
  { id: PARTY.atlas, name: 'Atlas Robotics', kind: 'customer' },
  { id: PARTY.gusto, name: 'Gusto', kind: 'vendor' },
  { id: PARTY.aws, name: 'Amazon Web Services', kind: 'vendor' },
  { id: PARTY.meta, name: 'Meta Ads', kind: 'vendor' },
  { id: PARTY.saasNorth, name: 'SaaS North', kind: 'vendor' },
  { id: PARTY.cooley, name: 'Cooley LLP', kind: 'vendor' },
];

export const PRACTICE_MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'] as const;

export function practiceTxns(): FakeTxn[] {
  const txns: FakeTxn[] = [
    {
      id: '100',
      type: 'JournalEntry',
      date: '2026-06-01',
      memo: 'Opening Balance',
      lines: [
        { accountId: ACC.checking, amountCents: 20_000_000 },
        { accountId: ACC.openingEquity, amountCents: 20_000_000 },
      ],
    },
  ];
  PRACTICE_MONTHS.forEach((month, i) => {
    const n = 200 + i * 10;
    txns.push(
      {
        id: String(n),
        type: 'Invoice',
        date: `${month}-05`,
        docNum: String(1001 + i),
        partyId: PARTY.atlas,
        lines: [
          { accountId: ACC.receivable, amountCents: 900_000 },
          { accountId: ACC.subscriptions, amountCents: 900_000 },
        ],
      },
      {
        id: String(n + 1),
        type: 'Payment',
        date: `${month}-12`,
        partyId: PARTY.atlas,
        lines: [
          { accountId: ACC.checking, amountCents: 900_000 },
          { accountId: ACC.receivable, amountCents: -900_000 },
        ],
      },
      {
        id: String(n + 2),
        type: 'Purchase',
        date: `${month}-10`,
        partyId: PARTY.aws,
        memo: 'Monthly hosting',
        lines: [
          { accountId: ACC.hosting, amountCents: 200_000 },
          { accountId: ACC.checking, amountCents: -200_000 },
        ],
      },
      {
        id: String(n + 3),
        type: 'Purchase',
        date: `${month}-15`,
        partyId: PARTY.meta,
        lines: [
          { accountId: ACC.ads, amountCents: 150_000 },
          { accountId: ACC.card, amountCents: 150_000 },
        ],
      },
      {
        id: String(n + 4),
        type: 'Purchase',
        date: `${month}-25`,
        partyId: PARTY.gusto,
        memo: 'Payroll',
        lines: [
          { accountId: ACC.payroll, amountCents: 3_000_000 },
          { accountId: ACC.checking, amountCents: -3_000_000 },
        ],
      },
    );
  });
  txns.push(
    {
      id: '300',
      type: 'Transfer',
      date: '2026-08-03',
      memo: 'Move to savings',
      lines: [
        { accountId: ACC.savings, amountCents: 5_000_000 },
        { accountId: ACC.checking, amountCents: -5_000_000 },
      ],
    },
    {
      id: '310',
      type: 'Purchase',
      date: '2026-09-07',
      partyId: PARTY.saasNorth,
      lines: [
        { accountId: ACC.software, amountCents: 1_200_000 },
        { accountId: ACC.checking, amountCents: -1_200_000 },
      ],
    },
    {
      id: '311',
      type: 'Purchase',
      date: '2026-09-16',
      partyId: PARTY.saasNorth,
      lines: [
        { accountId: ACC.software, amountCents: 1_200_000 },
        { accountId: ACC.checking, amountCents: -1_200_000 },
      ],
    },
    {
      id: '320',
      type: 'Purchase',
      date: '2026-10-04',
      partyId: PARTY.cooley,
      lines: [
        { accountId: ACC.legal, amountCents: 540_000 },
        { accountId: ACC.checking, amountCents: -540_000 },
      ],
    },
    {
      id: '321',
      type: 'Purchase',
      date: '2026-10-16',
      partyId: PARTY.cooley,
      lines: [
        { accountId: ACC.legal, amountCents: 540_000 },
        { accountId: ACC.checking, amountCents: -540_000 },
      ],
    },
    {
      id: '330',
      type: 'Purchase',
      date: '2026-10-20',
      lines: [
        { accountId: ACC.uncategorized, amountCents: 45_000 },
        { accountId: ACC.checking, amountCents: -45_000 },
      ],
    },
    {
      id: '340',
      type: 'Deposit',
      date: '2026-10-31',
      memo: 'Interest',
      lines: [
        { accountId: ACC.savings, amountCents: 12_550 },
        { accountId: ACC.interest, amountCents: 12_550 },
      ],
    },
    {
      id: '350',
      type: 'JournalEntry',
      date: '2026-11-02',
      memo: 'Reclass',
      lines: [
        { accountId: ACC.payroll, amountCents: 100_000 },
        { accountId: ACC.software, amountCents: 50_000 },
        { accountId: ACC.checking, amountCents: -150_000 },
      ],
    },
  );
  return txns;
}

export const practiceBooks = (): FakeBooks =>
  new FakeBooks({ accounts: practiceAccounts(), parties: practiceParties(), txns: practiceTxns() });

/** The practice company's books begin on 1 June 2026: a company younger than 24 months. */
export const PRACTICE_COMPANY_INFO = {
  CompanyName: 'Practice Company, Inc.',
  LegalName: 'Practice Company, Inc.',
  Country: 'US',
  FiscalYearStartMonth: 'January',
  CompanyStartDate: '2026-06-01',
  Id: '1',
  SyncToken: '4',
  domain: 'QBO',
  sparse: false,
  MetaData: { CreateTime: '2026-06-01T08:00:00-07:00', LastUpdatedTime: '2026-10-01T08:00:00-07:00' },
};
