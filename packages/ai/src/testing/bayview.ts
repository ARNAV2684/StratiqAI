// Named facts (5 Dec 2026) · a small company shaped like one gap found on Sandbox Co (a QuickBooks customer
// whose sales receipts go straight into a bank account), run through the real engine and served behind the
// engine's read API, the way the app serves a saved run. Test-only. Names and IDs are made up (the repo is
// public); the amounts are Sandbox Co's own (cloud, read-only, 5 Dec 2026).
//
// The customer "Bayview Members" pays 12 monthly sales receipts, 10 Dec 2025 to 10 Nov 2026, $431,600.00 in
// all, straight into the bank account "Bayview Operating"; on 30 Nov 2026 that account holds $358,680.00,
// Checking $1,201.00 and Savings $800.00, so month-end cash is $360,681.00 and November's money in is
// $50,400.00, the figures Sandbox Co's run of 5 Dec saved. The opening balances and the 12 payments of
// $64,410.00 out of Bayview Operating ($772,920.00 in all, as Sandbox Co's purchases from that account add
// up to) are what makes the balances land there.
import type { EngineReadSource, EngineRunInfo, SavedResult } from '@stratiq/db/engine-runs';
import {
  CANONICAL_FILES,
  computeCore,
  coreResultRows,
  type Counterparty,
  type EngineInputs,
  type QbAccount,
  type QbLedgerLine,
} from '@stratiq/engine';

export const BAYVIEW_COMPANY_ID = 'c0000000-0000-4000-8000-0000000000de';
export const BAYVIEW_NOW = new Date('2026-12-05T09:00:00Z');

/** Sandbox Co's 12 receipts from Bayview Members, in cents (cloud, read-only, 5 Dec 2026). */
export const BAYVIEW_RECEIPTS: readonly [string, number][] = [
  ['2025-12-10', 2_400_000],
  ['2026-01-10', 2_545_000],
  ['2026-02-10', 2_775_000],
  ['2026-03-10', 2_885_000],
  ['2026-04-10', 3_115_000],
  ['2026-05-10', 3_455_000],
  ['2026-06-10', 3_630_000],
  ['2026-07-10', 3_885_000],
  ['2026-08-10', 4_275_000],
  ['2026-09-10', 4_400_000],
  ['2026-10-10', 4_755_000],
  ['2026-11-10', 5_040_000],
];

const row = (id: string) => ({
  id,
  company_id: BAYVIEW_COMPANY_ID,
  source: 'quickbooks' as const,
  source_id: id,
  currency: 'usd',
  raw_ref: `test#${id}`,
  version: 1,
  deleted_at: null,
});

function account(
  id: string,
  name: string,
  type: QbAccount['account_type'],
  classification: QbAccount['classification'],
  cls: QbAccount['cash_flow_class'],
): QbAccount {
  return {
    ...row(id),
    name,
    fully_qualified_name: name,
    account_type: type,
    account_sub_type: '',
    classification,
    parent_id: null,
    cash_flow_class: cls,
    is_bank: type === 'Bank',
    bank_needs_confirmation: false,
    is_uncategorised: false,
    active: true,
  };
}

const BAYVIEW = 'qb:account:9001';
const ACCOUNTS: QbAccount[] = [
  account('qb:account:35', 'Checking', 'Bank', 'Asset', 'cash'),
  account('qb:account:36', 'Savings', 'Bank', 'Asset', 'cash'),
  account(BAYVIEW, 'Bayview Operating', 'Bank', 'Asset', 'cash'),
  account('qb:account:80', 'Subscription Revenue', 'Income', 'Revenue', 'operating'),
  account('qb:account:81', 'Contractors', 'Expense', 'Expense', 'operating'),
  account('qb:account:90', 'Opening Balance Equity', 'Equity', 'Equity', 'setup'),
];
const NAMES: Counterparty[] = [
  { ...row('qb:customer:42'), kind: 'customer', name: 'Bayview Members' },
  { ...row('qb:vendor:70'), kind: 'vendor', name: 'Harbourline Contractors' },
];

function ledger(): QbLedgerLine[] {
  const lines: QbLedgerLine[] = [];
  const balance = new Map<string, number>();
  const order = new Map<string, number>();
  let txn = 0;
  const post = (date: string, amounts: [string, number][], party: string | null, opening = false) => {
    txn += 1;
    for (const [accountId, cents] of amounts) {
      balance.set(accountId, (balance.get(accountId) ?? 0) + cents);
      order.set(accountId, (order.get(accountId) ?? 0) + 1);
      lines.push({
        ...row(`qb:line:${txn}:${accountId}`),
        txn_id: `qb:txn:${txn}`,
        txn_type: opening ? 'Deposit' : 'Sales Receipt',
        txn_date: date,
        doc_number: null,
        account_id: accountId,
        amount_cents: cents,
        balance_cents: balance.get(accountId)!,
        line_order: order.get(accountId)!,
        counterparty_id: party,
        memo: null,
        basis: 'accrual',
        is_opening_balance: opening,
      });
    }
  };
  post(
    '2025-12-01',
    [
      ['qb:account:35', 120_100],
      ['qb:account:90', 120_100],
    ],
    null,
    true,
  );
  post(
    '2025-12-01',
    [
      ['qb:account:36', 80_000],
      ['qb:account:90', 80_000],
    ],
    null,
    true,
  );
  post(
    '2025-12-01',
    [
      [BAYVIEW, 70_000_000],
      ['qb:account:90', 70_000_000],
    ],
    null,
    true,
  );
  for (const [date, cents] of BAYVIEW_RECEIPTS) {
    post(
      date,
      [
        [BAYVIEW, cents],
        ['qb:account:80', cents],
      ],
      'qb:customer:42',
    );
    post(
      `${date.slice(0, 7)}-20`,
      [
        [BAYVIEW, -6_441_000],
        ['qb:account:81', 6_441_000],
      ],
      'qb:vendor:70',
    );
  }
  return lines;
}

export function bayviewInputs(): EngineInputs {
  return {
    company: {
      company_id: BAYVIEW_COMPANY_ID,
      name: 'Sandbox-shaped Co',
      currency: 'usd',
      is_test_company: true,
      covered_from: '2025-12-01',
      data_as_of: '2026-12-04',
    },
    accounts: ACCOUNTS,
    ledgerLines: ledger(),
    reportTotals: [],
    counterparties: NAMES,
    stripeCustomers: [],
    stripeProducts: [],
    stripePrices: [],
    stripeSubscriptions: [],
    stripeInvoices: [],
    stripeInvoiceLines: [],
    stripeCharges: [],
    stripeRefunds: [],
    stripePayouts: [],
    stripeBalanceTransactions: [],
    recordLinks: [],
  };
}

export const BAYVIEW_RUN: EngineRunInfo = {
  id: 'run-bayview-1',
  companyId: BAYVIEW_COMPANY_ID,
  createdAt: '2026-12-05T02:05:00Z',
  trigger: 'nightly',
  status: 'succeeded',
  asOf: '2026-12-04',
  dataVersion: 'quickbooks:1',
  rulesVersion: '2026.11.29-1',
  assumptionsVersion: 'L13-L14',
  inputHash: 'd'.repeat(64),
  resultCount: 0,
};

/** The Bayview-shaped company's saved run, behind the engine's read API. */
export function bayviewEngineSource(): EngineReadSource {
  const inputs = bayviewInputs();
  const rows = coreResultRows(computeCore(inputs, { asOf: inputs.company.data_as_of }));
  const cleaned: Record<string, Record<string, unknown>[]> = {};
  for (const [key, table] of Object.entries(CANONICAL_FILES))
    cleaned[table] = inputs[key as keyof typeof CANONICAL_FILES] as unknown as Record<string, unknown>[];
  const ours = (companyId: string, runId?: string) =>
    companyId === BAYVIEW_COMPANY_ID && (runId === undefined || runId === BAYVIEW_RUN.id);
  return {
    async latestRun(companyId) {
      return ours(companyId) ? { ...BAYVIEW_RUN, resultCount: rows.length } : null;
    },
    async results(companyId, runId, filter) {
      if (!ours(companyId, runId)) return [];
      return rows
        .filter((r) => filter.metric === undefined || r.metric === filter.metric)
        .filter((r) => filter.metricPrefix === undefined || r.metric.startsWith(filter.metricPrefix))
        .filter((r) => filter.period === undefined || r.period === filter.period)
        .filter((r) => filter.scenario === undefined || r.scenario === filter.scenario)
        .map(({ metric, period, scenario, value, unit, label }): SavedResult => ({
          metric,
          period,
          scenario,
          value,
          unit,
          label,
        }));
    },
    async sourcePage(companyId, runId, key, offset, limit) {
      const r = rows.find(
        (x) => x.metric === key.metric && x.period === key.period && x.scenario === key.scenario,
      );
      if (!ours(companyId, runId) || !r || r.sources.length === 0) return null;
      return { total: r.sources.length, ids: r.sources.slice(offset, offset + limit) };
    },
    async sourceRows(companyId, table, column, ids) {
      if (!ours(companyId)) return [];
      return (cleaned[table] ?? []).filter((x) => ids.includes(x[column] as string));
    },
    async runSourceIds(companyId, runId) {
      return ours(companyId, runId) ? rows.flatMap((r) => r.sources) : [];
    },
  };
}
