import { actionItem, type ActionItemDescriptor } from '../shared/items';
import type { RawRecord } from '../shared/stores';
import { bool, isJsonObject, obj, str, type JsonObject } from '../shared/types';
import { parseGeneralLedger, parseSummaryReport } from './reports';

/**
 * S7.4 · Raw → cleaned for QuickBooks. Turns the raw copies (lists and the monthly reports) into the
 * rows of docs/data/canonical-shapes.md that S5.2 stored: `qb_accounts`, `qb_ledger_lines`,
 * `qb_report_totals` and the QuickBooks `counterparties`. Pure: no network, no database, no clock.
 *
 * Rules:
 * - The General Ledger report drives the numbers (owner's Q5); one row per posting, signed as the
 *   account's own section shows it, with QuickBooks' running balance (ADR-0073: one report per month,
 *   a re-pulled month replaces that month's lines).
 * - The account's cash-flow class follows ADR-0044's fixed rules; uncategorised accounts and
 *   opening-balance entries are flagged (S7.4.4); non-USD rows keep their currency.
 * - Profit and Loss and Balance Sheet totals are stored only to double-check (S7.5).
 * - Look-alike payments are flagged and still counted (ADR-0056).
 */

interface BaseRow {
  id: string;
  company_id: string;
  source: 'quickbooks';
  source_id: string;
  currency: string;
  raw_ref: string;
  version: number;
  deleted_at: string | null;
}

export type CashFlowClass = 'cash' | 'card' | 'financing' | 'setup' | 'investing' | 'operating';

export interface QbAccountRow extends BaseRow {
  name: string;
  fully_qualified_name: string;
  account_type: string;
  account_sub_type: string | null;
  classification: string | null;
  parent_id: string | null;
  cash_flow_class: CashFlowClass;
  is_bank: boolean;
  bank_needs_confirmation: boolean;
  is_uncategorised: boolean;
  active: boolean;
}

export interface QbLedgerLineRow extends BaseRow {
  txn_id: string;
  txn_type: string;
  txn_date: string;
  doc_number: string | null;
  account_id: string;
  amount_cents: number;
  balance_cents: number | null;
  line_order: number;
  counterparty_id: string | null;
  memo: string | null;
  basis: 'accrual' | 'cash';
  is_opening_balance: boolean;
}

export type QbReportRowKey =
  | 'total_income'
  | 'total_cogs'
  | 'total_expenses'
  | 'total_other_income'
  | 'total_other_expenses'
  | 'net_income'
  | 'total_bank_accounts'
  | 'account';

export interface QbReportTotalRow extends BaseRow {
  report: 'ProfitAndLoss' | 'BalanceSheet';
  month: string;
  row_key: QbReportRowKey;
  account_id: string | null;
  amount_cents: number;
  basis: 'accrual' | 'cash';
}

export interface QbCounterpartyRow extends BaseRow {
  kind: 'customer' | 'vendor';
  name: string;
}

export interface QbCleanBatch {
  qb_accounts: QbAccountRow[];
  qb_ledger_lines: QbLedgerLineRow[];
  qb_report_totals: QbReportTotalRow[];
  counterparties: QbCounterpartyRow[];
}
export type QbCleanTable = keyof QbCleanBatch;
export const QB_CLEAN_TABLES: readonly QbCleanTable[] = [
  'qb_accounts',
  'qb_ledger_lines',
  'qb_report_totals',
  'counterparties',
];
export const emptyQbBatch = (): QbCleanBatch => ({
  qb_accounts: [],
  qb_ledger_lines: [],
  qb_report_totals: [],
  counterparties: [],
});

export interface QbCleanContext {
  companyId: string;
  /** The company's home currency (V1: `usd`). Customers and vendors are stored in it. */
  homeCurrency?: string;
  /** Where the raw copy is, for `raw_ref`; `anchor` is the transaction ID for a ledger line. */
  rawRefOf?: (record: RawRecord, anchor: string | null) => string;
}

export interface QbCleanProblem {
  objectType: string;
  sourceId: string;
  reason: string;
}

export interface QbCleanResult {
  rows: QbCleanBatch;
  problems: QbCleanProblem[];
  /** Quantity-only ledger lines (an "Inventory Adjust" with no amount): they move no money and are left out. */
  quantityOnlyLines: number;
  /** Zero-amount lines with no account (QuickBooks' "Not Specified"), left out. */
  noAccountZeroLines: number;
}

// The raw types, as the first load stores them (first-load.ts).
const ACCOUNT = 'Account';
const CUSTOMER = 'Customer';
const VENDOR = 'Vendor';
const GL = 'report:GeneralLedger';
const PNL = 'report:ProfitAndLoss';
const BS = 'report:BalanceSheet';

const defaultRawRef = (record: RawRecord, anchor: string | null): string =>
  `raw_records/${record.id}#${anchor ?? record.sourceId}`;

const currencyOf = (o: unknown): string => (str(obj(o, 'CurrencyRef'), 'value') ?? 'USD').toLowerCase();

const UNCATEGORISED = new Set([
  'Uncategorized Income',
  'Uncategorized Expense',
  'Uncategorized Asset',
  'Ask My Accountant',
]);
const FINANCING_LIABILITY = new Set(['LoanPayable', 'LineOfCredit', 'NotesPayable']);
/**
 * Sub-types that hold money like a bank account, on an account that isn't typed `Bank`: the founder is
 * asked to confirm ("a bank account to confirm", ADR-0044, OQ12). Our rule, written down in
 * docs/architecture/connectors.md.
 */
const BANK_LIKE_SUBTYPES = new Set(['CashOnHand', 'Checking', 'Savings', 'MoneyMarket', 'TrustAccounts']);

/** ADR-0044's fixed rules (with ADR-0102's investing class), first match wins (docs/data/canonical-shapes.md). */
export function cashFlowClassOf(accountType: string, subType: string | null): CashFlowClass {
  if (accountType === 'Bank') return 'cash';
  if (accountType === 'Credit Card') return 'card';
  if (accountType === 'Equity') return subType === 'OpeningBalanceEquity' ? 'setup' : 'financing';
  if (accountType === 'Long Term Liability') return 'financing';
  if (accountType === 'Other Current Liability' && subType && FINANCING_LIABILITY.has(subType))
    return 'financing';
  if (subType === 'InterestPaid') return 'financing';
  // Equipment, furniture, vehicles, buildings (ADR-0102). `Other Asset` (deposits) stays operating.
  if (accountType === 'Fixed Asset') return 'investing';
  return 'operating';
}

/** "YYYY-MM" from a report record's source ID (`Accrual:2025-09`) or a bare month. */
const monthOfReport = (sourceId: string): string => sourceId.slice(sourceId.lastIndexOf(':') + 1);

function accountRow(record: RawRecord, a: JsonObject, ctx: QbCleanContext): QbAccountRow {
  const id = str(a, 'Id') ?? record.sourceId;
  const type = str(a, 'AccountType') ?? '';
  const subType = str(a, 'AccountSubType');
  const name = str(a, 'Name') ?? '';
  const parent = str(obj(a, 'ParentRef'), 'value');
  return {
    id: `qb:account:${id}`,
    company_id: ctx.companyId,
    source: 'quickbooks',
    source_id: id,
    currency: currencyOf(a),
    raw_ref: (ctx.rawRefOf ?? defaultRawRef)(record, id),
    version: record.version,
    deleted_at: record.deleted ? record.receivedAt : null,
    name,
    fully_qualified_name: str(a, 'FullyQualifiedName') ?? name,
    account_type: type,
    account_sub_type: subType,
    classification: str(a, 'Classification'),
    parent_id: parent ? `qb:account:${parent}` : null,
    cash_flow_class: cashFlowClassOf(type, subType),
    is_bank: type === 'Bank',
    bank_needs_confirmation: type !== 'Bank' && subType !== null && BANK_LIKE_SUBTYPES.has(subType),
    is_uncategorised: UNCATEGORISED.has(name),
    active: bool(a, 'Active') ?? true,
  };
}

function counterpartyRow(
  record: RawRecord,
  c: JsonObject,
  kind: 'customer' | 'vendor',
  ctx: QbCleanContext,
): QbCounterpartyRow {
  const id = str(c, 'Id') ?? record.sourceId;
  return {
    id: `qb:${kind}:${id}`,
    company_id: ctx.companyId,
    source: 'quickbooks',
    source_id: id,
    // A customer or vendor is stored in the home currency, whatever QuickBooks sets on it: its
    // currency is never added up (Arnav, 27 Nov 2026: "The answer key: dollars").
    currency: ctx.homeCurrency ?? 'usd',
    raw_ref: (ctx.rawRefOf ?? defaultRawRef)(record, id),
    version: record.version,
    deleted_at: record.deleted ? record.receivedAt : null,
    kind,
    name: str(c, 'DisplayName') ?? str(c, 'CompanyName') ?? str(c, 'FullyQualifiedName') ?? '',
  };
}

const P_AND_L_KEYS: [QbReportRowKey, string][] = [
  ['total_income', 'Income'],
  ['total_cogs', 'COGS'],
  ['total_expenses', 'Expenses'],
  ['total_other_income', 'OtherIncome'],
  ['total_other_expenses', 'OtherExpenses'],
  ['net_income', 'NetIncome'],
];

function reportRow(
  record: RawRecord,
  report: 'ProfitAndLoss' | 'BalanceSheet',
  month: string,
  key: QbReportRowKey,
  amount: number,
  basis: 'accrual' | 'cash',
  ctx: QbCleanContext,
  accountId: string | null = null,
): QbReportTotalRow {
  const sourceId = `${report}:${month}:${key}${accountId ? `:${accountId}` : ''}`;
  return {
    id: `qb:report:${sourceId}`,
    company_id: ctx.companyId,
    source: 'quickbooks',
    source_id: sourceId,
    currency: 'usd',
    raw_ref: (ctx.rawRefOf ?? defaultRawRef)(record, null),
    version: record.version,
    deleted_at: null,
    report,
    month,
    row_key: key,
    account_id: accountId ? `qb:account:${accountId}` : null,
    amount_cents: amount,
    basis,
  };
}

const basisOf = (b: string | null): 'accrual' | 'cash' => (b === 'Cash' ? 'cash' : 'accrual');

/**
 * Clean a company's QuickBooks. Takes the newest raw copy of every object (`RawStore.listLatest`).
 * Ledger months are read in month order, so `line_order` runs across the whole history.
 */
export function cleanQuickBooksRecords(records: readonly RawRecord[], ctx: QbCleanContext): QbCleanResult {
  const rows = emptyQbBatch();
  const problems: QbCleanProblem[] = [];
  const of = (type: string) => records.filter((r) => r.objectType === type && isJsonObject(r.payload));
  // A report marked deleted belongs to a QuickBooks company this company no longer reads (QB-B): its
  // lines and totals are left out. Lists keep their deleted records, which become rows marked deleted.
  const reports = (type: string) => of(type).filter((r) => !r.deleted);

  // Accounts first: the ledger needs their sub-types (opening balances) and the bank list (balance sheet).
  const subTypeOf = new Map<string, string | null>();
  // Full name (`Parent:Child`) → ID: live reports leave the ID off some sub-account headers.
  const idByFullName = new Map<string, string>();
  const bankIds: string[] = [];
  for (const r of of(ACCOUNT)) {
    const row = accountRow(r, r.payload as JsonObject, ctx);
    rows.qb_accounts.push(row);
    subTypeOf.set(row.source_id, row.account_sub_type);
    idByFullName.set(row.fully_qualified_name, row.source_id);
    if (row.is_bank && row.deleted_at === null) bankIds.push(row.source_id);
  }
  const vendorIds = new Set<string>();
  const customerIds = new Set<string>();
  for (const r of of(VENDOR)) {
    const row = counterpartyRow(r, r.payload as JsonObject, 'vendor', ctx);
    rows.counterparties.push(row);
    vendorIds.add(row.source_id);
  }
  for (const r of of(CUSTOMER)) {
    const row = counterpartyRow(r, r.payload as JsonObject, 'customer', ctx);
    rows.counterparties.push(row);
    customerIds.add(row.source_id);
  }
  const counterpartyOf = (nameId: string | null): string | null =>
    !nameId
      ? null
      : vendorIds.has(nameId)
        ? `qb:vendor:${nameId}`
        : customerIds.has(nameId)
          ? `qb:customer:${nameId}`
          : null;

  // The General Ledger, month by month.
  let quantityOnly = 0;
  let noAccountZero = 0;
  const lineOrder = new Map<string, number>();
  const ledgerMonths = reports(GL).sort((a, b) =>
    monthOfReport(a.sourceId).localeCompare(monthOfReport(b.sourceId)),
  );
  for (const r of ledgerMonths) {
    const parsed = parseGeneralLedger(r.payload, {
      accountIdByName: (name) => idByFullName.get(name) ?? null,
    });
    quantityOnly += parsed.quantityOnlyRows;
    noAccountZero += parsed.noAccountZeroRows;
    if (parsed.skippedRows > 0)
      problems.push({
        objectType: r.objectType,
        sourceId: r.sourceId,
        reason: `${parsed.skippedRows} rows not understood`,
      });
    const basis = basisOf(parsed.header.basis);
    const currency = (parsed.header.currency ?? 'USD').toLowerCase();
    // Setup entries: a transaction with any line on an Opening Balance Equity account.
    const setupTxns = new Set<string>();
    for (const account of parsed.accounts)
      if (subTypeOf.get(account.accountId) === 'OpeningBalanceEquity')
        for (const line of account.lines) if (line.txnId) setupTxns.add(line.txnId);
    for (const account of parsed.accounts) {
      const perTxn = new Map<string, number>();
      for (const line of account.lines) {
        if (!line.txnId) {
          problems.push({
            objectType: r.objectType,
            sourceId: r.sourceId,
            reason: `a line in account ${account.accountId} has no transaction`,
          });
          continue;
        }
        const n = (perTxn.get(line.txnId) ?? 0) + 1;
        perTxn.set(line.txnId, n);
        const order = (lineOrder.get(account.accountId) ?? 0) + 1;
        lineOrder.set(account.accountId, order);
        const sourceId = `${line.txnId}:${account.accountId}:${n}`;
        rows.qb_ledger_lines.push({
          id: `qb:line:${sourceId}`,
          company_id: ctx.companyId,
          source: 'quickbooks',
          source_id: sourceId,
          // The line's own currency when the report shows one; else the report's.
          currency: line.currency ? line.currency.toLowerCase() : currency,
          raw_ref: (ctx.rawRefOf ?? defaultRawRef)(r, line.txnId),
          version: r.version,
          deleted_at: null,
          txn_id: `qb:txn:${line.txnId}`,
          txn_type: line.txnType ?? '',
          txn_date: line.date,
          doc_number: line.docNum,
          account_id: `qb:account:${account.accountId}`,
          amount_cents: line.amountCents,
          balance_cents: line.balanceCents,
          line_order: order,
          counterparty_id: counterpartyOf(line.nameId),
          memo: line.memo,
          basis,
          is_opening_balance: setupTxns.has(line.txnId),
        });
      }
    }
  }

  // Profit and Loss and Balance Sheet totals, double-check only.
  for (const r of reports(PNL)) {
    const month = monthOfReport(r.sourceId);
    const parsed = parseSummaryReport(r.payload);
    const basis = basisOf(parsed.header.basis);
    for (const [key, group] of P_AND_L_KEYS)
      rows.qb_report_totals.push(
        reportRow(r, 'ProfitAndLoss', month, key, parsed.totals[group] ?? 0, basis, ctx),
      );
  }
  for (const r of reports(BS)) {
    const month = monthOfReport(r.sourceId);
    const parsed = parseSummaryReport(r.payload);
    const basis = basisOf(parsed.header.basis);
    rows.qb_report_totals.push(
      reportRow(r, 'BalanceSheet', month, 'total_bank_accounts', parsed.totals.BankAccounts ?? 0, basis, ctx),
    );
    for (const id of bankIds)
      rows.qb_report_totals.push(
        reportRow(r, 'BalanceSheet', month, 'account', parsed.byAccount[id] ?? 0, basis, ctx, id),
      );
  }
  return { rows, problems, quantityOnlyLines: quantityOnly, noAccountZeroLines: noAccountZero };
}

// ----- look-alikes (S7.4.3, ADR-0056) ------------------------------------------------------------

export interface LookAlikePair {
  earlier: QbLedgerLineRow;
  later: QbLedgerLineRow;
  days: number;
}

const DAY_MS = 86_400_000;
export const LOOK_ALIKE_DAYS = 10;

/**
 * Look-alike payments (ADR-0056): on bank and card accounts, the same counterparty and the same signed
 * amount, different transactions, at most 10 days apart. Each later line is paired with the nearest
 * earlier one. Both stay in every sum; the pair only raises a Medium "possible duplicate" item.
 */
export function findLookAlikes(
  lines: readonly QbLedgerLineRow[],
  accounts: readonly QbAccountRow[],
): LookAlikePair[] {
  const money = new Set(
    accounts.filter((a) => a.cash_flow_class === 'cash' || a.cash_flow_class === 'card').map((a) => a.id),
  );
  const groups = new Map<string, QbLedgerLineRow[]>();
  for (const l of lines) {
    if (!money.has(l.account_id) || !l.counterparty_id || l.deleted_at !== null) continue;
    const key = `${l.account_id}|${l.counterparty_id}|${l.amount_cents}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(l);
  }
  const pairs: LookAlikePair[] = [];
  for (const group of groups.values()) {
    group.sort((a, b) => a.txn_date.localeCompare(b.txn_date) || a.line_order - b.line_order);
    for (let i = 1; i < group.length; i++) {
      const later = group[i]!;
      for (let j = i - 1; j >= 0; j--) {
        const earlier = group[j]!;
        if (earlier.txn_id === later.txn_id) continue;
        const days = Math.round((Date.parse(later.txn_date) - Date.parse(earlier.txn_date)) / DAY_MS);
        if (days <= LOOK_ALIKE_DAYS) pairs.push({ earlier, later, days });
        break;
      }
    }
  }
  return pairs;
}

/** The "Action required" items a cleaned QuickBooks batch raises (consumed by S13). */
export function quickBooksCleaningItems(rows: QbCleanBatch, companyId: string): ActionItemDescriptor[] {
  const items: ActionItemDescriptor[] = [];
  for (const pair of findLookAlikes(rows.qb_ledger_lines, rows.qb_accounts))
    items.push(
      actionItem({
        code: 'possible-duplicate',
        companyId,
        source: 'quickbooks',
        title: 'Two payments look the same',
        message: `Two payments of the same amount to the same payee, ${pair.days} days apart. Both are counted. If one is a mistake, fix it in QuickBooks.`,
        dedupeKey: [companyId, 'quickbooks', 'possible-duplicate', pair.earlier.id, pair.later.id].join(':'),
        details: {
          earlier: pair.earlier.id,
          later: pair.later.id,
          amount_cents: pair.later.amount_cents,
          days: pair.days,
        },
      }),
    );
  const uncategorised = rows.qb_accounts.filter((a) => a.is_uncategorised).map((a) => a.id);
  const uncategorisedLines = rows.qb_ledger_lines.filter((l) => uncategorised.includes(l.account_id)).length;
  if (uncategorisedLines > 0)
    items.push(
      actionItem({
        code: 'uncategorised-spending',
        companyId,
        source: 'quickbooks',
        title: 'Some spending isn’t categorised',
        message: `${uncategorisedLines} lines sit in an uncategorised account. They are counted as their own category; categorising them in QuickBooks makes your breakdown clearer.`,
        details: { count: uncategorisedLines },
      }),
    );
  const opening = rows.qb_ledger_lines.filter((l) => l.is_opening_balance).length;
  if (opening > 0)
    items.push(
      actionItem({
        code: 'opening-balance-entry',
        companyId,
        source: 'quickbooks',
        title: 'Opening balances found',
        message: `${opening} lines set up your opening balances. They are kept apart from spending and income.`,
        details: { count: opening },
      }),
    );
  const nonUsd = rows.qb_ledger_lines.filter((l) => l.currency !== 'usd').length;
  if (nonUsd > 0)
    items.push(
      actionItem({
        code: 'non-usd-records',
        companyId,
        source: 'quickbooks',
        title: 'Some QuickBooks lines are not in US dollars',
        message: `${nonUsd} lines are in another currency. They are kept, but not counted: V1 adds up US dollars only.`,
        details: { count: nonUsd },
      }),
    );
  return items;
}
