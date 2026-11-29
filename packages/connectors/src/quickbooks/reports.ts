import { arr, isJsonObject, obj, str, type JsonObject } from '../shared/types';
import { parseCents } from './money';
import type { AccountingBasis } from './settings';

/**
 * Parsers for QuickBooks reports (S7.2.3, S7.2.4). All three reports share one shape: a `Header`, a
 * list of `Columns`, and nested `Rows`. A row is either a `Section` (a `Header` row, child `Rows`, a
 * `Summary` row) or a `Data` row of `ColData` cells.
 *
 * - **GeneralLedger** → ledger lines with running balances. These drive the numbers (owner's Q5).
 * - **ProfitAndLoss**, **BalanceSheet** → totals per account and per group. Double-check only.
 *
 * The parsers never guess: a cell that is not a number is null, and a row they do not understand is
 * counted in `skippedRows` so a change in Intuit's format is noticed.
 */

export interface ReportHeader {
  reportName: string | null;
  startDate: string | null;
  endDate: string | null;
  basis: AccountingBasis | null;
  currency: string | null;
  /** Intuit sets the option `NoReportData` when the period holds nothing. */
  noData: boolean;
}

export function readReportHeader(report: unknown): ReportHeader {
  const header = obj(report, 'Header');
  const basis = str(header, 'ReportBasis');
  const options = arr(header, 'Option');
  return {
    reportName: str(header, 'ReportName'),
    startDate: str(header, 'StartPeriod'),
    endDate: str(header, 'EndPeriod'),
    basis: basis === 'Accrual' || basis === 'Cash' ? basis : null,
    currency: str(header, 'Currency'),
    noData: options.some((o) => str(o, 'Name') === 'NoReportData' && str(o, 'Value') === 'true'),
  };
}

// --- GeneralLedger --------------------------------------------------------------------------------

/** The columns we ask for, by Intuit's column key. */
export const GENERAL_LEDGER_COLUMNS = [
  'tx_date',
  'txn_type',
  'doc_num',
  'name',
  'memo',
  'split_acc',
  'subt_nat_amount',
  'rbal_nat_amount',
  'currency',
] as const;
type LedgerColumn = (typeof GENERAL_LEDGER_COLUMNS)[number];

const TITLE_TO_KEY: Record<string, LedgerColumn> = {
  date: 'tx_date',
  'transaction type': 'txn_type',
  num: 'doc_num',
  'no.': 'doc_num',
  name: 'name',
  'memo/description': 'memo',
  memo: 'memo',
  split: 'split_acc',
  amount: 'subt_nat_amount',
  balance: 'rbal_nat_amount',
  currency: 'currency',
};

/** Which cell holds which column. Intuit names a column in `MetaData.ColKey`, else `ColType`, else its title. */
function ledgerColumnIndex(report: unknown): Partial<Record<LedgerColumn, number>> {
  const index: Partial<Record<LedgerColumn, number>> = {};
  arr(obj(report, 'Columns'), 'Column').forEach((column, i) => {
    const colKey = arr(column, 'MetaData')
      .filter((m) => str(m, 'Name') === 'ColKey')
      .map((m) => str(m, 'Value'))[0];
    const candidates = [
      colKey,
      str(column, 'ColType'),
      TITLE_TO_KEY[(str(column, 'ColTitle') ?? '').toLowerCase()],
    ];
    const key = candidates.find(
      (c): c is LedgerColumn => !!c && (GENERAL_LEDGER_COLUMNS as readonly string[]).includes(c),
    );
    if (key && index[key] === undefined) index[key] = i;
  });
  return index;
}

export interface LedgerLine {
  accountId: string;
  accountName: string;
  /** Position of the line inside its account in this report, starting at 0. */
  lineIndex: number;
  /** `YYYY-MM-DD`. */
  date: string;
  txnType: string | null;
  /** QuickBooks' ID of the transaction this line belongs to. Not unique per line. */
  txnId: string | null;
  docNum: string | null;
  name: string | null;
  nameId: string | null;
  memo: string | null;
  /** The other side. Blank means a multi-line transaction, not a one-sided one. */
  splitAccount: string | null;
  splitAccountId: string | null;
  /** In the account's natural direction, as QuickBooks shows it. */
  amountCents: number;
  /** The account's running balance after this line, as QuickBooks shows it. */
  balanceCents: number | null;
  /** The line's own currency (`USD`, `EUR` …), when the report has a Currency column. Null otherwise. */
  currency: string | null;
}

export interface LedgerAccount {
  accountId: string;
  accountName: string;
  /** Names of the parent accounts, outermost first. */
  parents: string[];
  /** The "Beginning Balance" row. Null for accounts that have none (income and expense accounts). */
  beginningBalanceCents: number | null;
  lines: LedgerLine[];
  /** The section's "Total for …" amount: the sum of its own lines. Null when the report gives none. */
  totalCents: number | null;
  /** The last running balance (or the beginning balance when the month has no lines). */
  endingBalanceCents: number | null;
}

export interface ParsedLedger {
  header: ReportHeader;
  accounts: LedgerAccount[];
  /** Rows that were neither a known section nor a readable line. Should be 0. */
  skippedRows: number;
  /**
   * Dated lines with an empty amount: QuickBooks shows quantity-only postings this way (an
   * "Inventory Adjust" that changes how many, not how much). They move no money and are left out.
   */
  quantityOnlyRows: number;
  /**
   * Zero-amount lines in QuickBooks' "Not Specified" section, which holds postings with no account
   * (a $0 payment QuickBooks creates "to link credits to charges"). They move no money and are left
   * out. A non-zero line there is not understood (`skippedRows`).
   */
  noAccountZeroRows: number;
}

/** The section QuickBooks' live ledger uses for postings with no account. */
const NO_ACCOUNT_SECTION = 'Not Specified';

export interface ParseLedgerOptions {
  /**
   * Finds an account's ID from its full name (`Parent:Child`) when a section's header carries no ID,
   * as Intuit's live reports do for some sub-accounts. Built from the Account list.
   */
  accountIdByName?: (fullyQualifiedName: string) => string | null;
}

const cells = (row: unknown): JsonObject[] => arr(row, 'ColData').filter(isJsonObject);
const emptyToNull = (value: string | null | undefined): string | null => (value ? value : null);

export function parseGeneralLedger(report: unknown, options: ParseLedgerOptions = {}): ParsedLedger {
  const header = readReportHeader(report);
  const col = ledgerColumnIndex(report);
  const accounts: LedgerAccount[] = [];
  let skippedRows = 0;
  let quantityOnlyRows = 0;
  let noAccountZeroRows = 0;
  const cell = (row: JsonObject[], key: LedgerColumn): JsonObject | undefined => {
    const at = col[key];
    return at === undefined ? undefined : row[at];
  };
  const isSection = (row: JsonObject): boolean =>
    row.type === 'Section' || !!obj(row, 'Header') || !!obj(row, 'Rows');
  const headerOf = (row: JsonObject): JsonObject[] => cells(obj(row, 'Header'));

  /** Read one data row into `account`. Beginning balances, lines, quantity-only lines; else skipped. */
  const readLine = (account: LedgerAccount, data: JsonObject[]): void => {
    const first = str(data[0], 'value') ?? '';
    const balance = parseCents(str(cell(data, 'rbal_nat_amount'), 'value'));
    if (/^beginning balance$/i.test(first)) {
      account.beginningBalanceCents = balance;
      return;
    }
    const date = str(cell(data, 'tx_date'), 'value') ?? '';
    const rawAmount = str(cell(data, 'subt_nat_amount'), 'value') ?? '';
    const amount = parseCents(rawAmount);
    const dated = /^\d{4}-\d{2}-\d{2}$/.test(date);
    if (dated && rawAmount.trim() === '') {
      quantityOnlyRows++;
      return;
    }
    if (!dated || amount === null) {
      skippedRows++;
      return;
    }
    account.lines.push({
      accountId: account.accountId,
      accountName: account.accountName,
      lineIndex: account.lines.length,
      date,
      txnType: emptyToNull(str(cell(data, 'txn_type'), 'value')),
      txnId: emptyToNull(str(cell(data, 'txn_type'), 'id')),
      docNum: emptyToNull(str(cell(data, 'doc_num'), 'value')),
      name: emptyToNull(str(cell(data, 'name'), 'value')),
      nameId: emptyToNull(str(cell(data, 'name'), 'id')),
      memo: emptyToNull(str(cell(data, 'memo'), 'value')),
      splitAccount: emptyToNull(str(cell(data, 'split_acc'), 'value')),
      splitAccountId: emptyToNull(str(cell(data, 'split_acc'), 'id')),
      amountCents: amount,
      balanceCents: balance,
      currency: emptyToNull(str(cell(data, 'currency'), 'value')),
    });
  };

  /**
   * One account section. Its own lines sit either directly under it (the practice files), or inside a
   * child section with no header, beside its sub-accounts (Intuit's live layout for a parent account
   * with postings of its own). Both are read; sub-accounts are walked with this account as a parent.
   */
  const readAccount = (row: JsonObject, accountId: string, accountName: string, parents: string[]): void => {
    const account: LedgerAccount = {
      accountId,
      accountName,
      parents,
      beginningBalanceCents: null,
      lines: [],
      totalCents: null,
      endingBalanceCents: null,
    };
    const children = arr(obj(row, 'Rows'), 'Row').filter(isJsonObject);
    const ownContainers = children.filter((c) => isSection(c) && headerOf(c).length === 0);
    const subAccounts = children.filter((c) => isSection(c) && headerOf(c).length > 0);
    for (const child of children) if (!isSection(child)) readLine(account, cells(child));
    for (const container of ownContainers)
      for (const child of arr(obj(container, 'Rows'), 'Row').filter(isJsonObject))
        if (!isSection(child)) readLine(account, cells(child));
        else skippedRows++;
    // The account's own total: the header-less section's "Total for X", or, with no sub-accounts, the
    // section's own. A parent's "Total for X with sub-accounts" also covers its children, so it isn't used.
    if (ownContainers.length > 0)
      account.totalCents = parseCents(
        str(cell(cells(obj(ownContainers[0]!, 'Summary')), 'subt_nat_amount'), 'value'),
      );
    else if (subAccounts.length === 0)
      account.totalCents = parseCents(str(cell(cells(obj(row, 'Summary')), 'subt_nat_amount'), 'value'));
    account.endingBalanceCents = account.lines.at(-1)?.balanceCents ?? account.beginningBalanceCents;
    accounts.push(account);
    if (subAccounts.length > 0) walk(subAccounts, [...parents, accountName]);
  };

  const walk = (rows: unknown[], parents: string[]): void => {
    for (const row of rows) {
      if (!isJsonObject(row)) continue;
      const head = headerOf(row);
      const accountName = str(head[0], 'value');
      const accountId =
        str(head[0], 'id') ??
        (accountName ? (options.accountIdByName?.([...parents, accountName].join(':')) ?? null) : null);
      const children = arr(obj(row, 'Rows'), 'Row');
      if (accountId && accountName) {
        readAccount(row, accountId, accountName, parents);
        continue;
      }
      if (!accountId && accountName === NO_ACCOUNT_SECTION && parents.length === 0) {
        for (const child of children.filter(isJsonObject)) {
          const data = cells(child);
          const amount = parseCents(str(cell(data, 'subt_nat_amount'), 'value'));
          if (!isSection(child) && amount === 0) noAccountZeroRows++;
          else skippedRows++;
        }
        continue;
      }
      // A grouping section without an account (or a bare summary row): look inside it.
      if (children.length > 0) walk(children, accountName ? [...parents, accountName] : parents);
      else if (row.type !== 'Section' || !obj(row, 'Summary')) skippedRows++;
    }
  };
  walk(arr(obj(report, 'Rows'), 'Row'), []);
  return { header, accounts, skippedRows, quantityOnlyRows, noAccountZeroRows };
}

export interface LedgerArithmeticProblem {
  accountId: string;
  accountName: string;
  kind: 'lines-do-not-add-up-to-total' | 'running-balance-does-not-follow';
  expectedCents: number;
  foundCents: number;
}

/**
 * The data checks the owner asked for: each account's amounts add up to its total, and opening +
 * movements = closing (every running balance follows from the one before).
 */
export function checkLedgerArithmetic(ledger: ParsedLedger): LedgerArithmeticProblem[] {
  const problems: LedgerArithmeticProblem[] = [];
  for (const account of ledger.accounts) {
    const sum = account.lines.reduce((total, line) => total + line.amountCents, 0);
    if (account.totalCents !== null && account.totalCents !== sum)
      problems.push({
        accountId: account.accountId,
        accountName: account.accountName,
        kind: 'lines-do-not-add-up-to-total',
        expectedCents: account.totalCents,
        foundCents: sum,
      });
    let running = account.beginningBalanceCents ?? 0;
    for (const line of account.lines) {
      running += line.amountCents;
      if (line.balanceCents !== null && line.balanceCents !== running) {
        problems.push({
          accountId: account.accountId,
          accountName: account.accountName,
          kind: 'running-balance-does-not-follow',
          expectedCents: running,
          foundCents: line.balanceCents,
        });
        break;
      }
    }
  }
  return problems;
}

// --- ProfitAndLoss and BalanceSheet ---------------------------------------------------------------

export interface SummaryRow {
  /** `account`: one account's own amount. `total`: a subtotal or total row; never add it to its children. */
  kind: 'account' | 'total';
  accountId: string | null;
  label: string;
  amountCents: number;
  /** Intuit's group of the nearest section: `Income`, `Expenses`, `NetIncome`, `BankAccounts` … */
  group: string | null;
  /** Labels of the enclosing sections, outermost first. */
  path: string[];
}

export interface ParsedSummaryReport {
  header: ReportHeader;
  rows: SummaryRow[];
  /** Total rows by group: `totals.Income`, `totals.NetIncome`, `totals.TotalAssets` … */
  totals: Record<string, number>;
  /** Account rows by account ID. An account appears once per report. */
  byAccount: Record<string, number>;
  skippedRows: number;
}

/** Parses a ProfitAndLoss or BalanceSheet report with one amount column (one month, no comparison). */
export function parseSummaryReport(report: unknown): ParsedSummaryReport {
  const out: ParsedSummaryReport = {
    header: readReportHeader(report),
    rows: [],
    totals: {},
    byAccount: {},
    skippedRows: 0,
  };
  const amountOf = (data: JsonObject[]): number | null => parseCents(str(data.at(-1), 'value'));
  const add = (row: SummaryRow): void => {
    out.rows.push(row);
    if (row.kind === 'account' && row.accountId)
      out.byAccount[row.accountId] = (out.byAccount[row.accountId] ?? 0) + row.amountCents;
    if (row.kind === 'total' && row.group && out.totals[row.group] === undefined)
      out.totals[row.group] = row.amountCents;
  };

  const walk = (rows: unknown[], group: string | null, path: string[]): void => {
    for (const row of rows) {
      if (!isJsonObject(row)) continue;
      const rowGroup = str(row, 'group') ?? group;
      const head = cells(obj(row, 'Header'));
      const summary = cells(obj(row, 'Summary'));
      const children = arr(obj(row, 'Rows'), 'Row');
      if (head.length === 0 && summary.length === 0 && children.length === 0) {
        // A plain data row: one account.
        const data = cells(row);
        const amount = amountOf(data);
        const label = str(data[0], 'value');
        if (label === null || amount === null) {
          if (data.length > 0) out.skippedRows++;
          continue;
        }
        add({
          kind: 'account',
          accountId: str(data[0], 'id'),
          label,
          amountCents: amount,
          group: rowGroup,
          path,
        });
        continue;
      }
      const label = str(head[0], 'value') ?? str(summary[0], 'value') ?? '';
      // A parent account with its own postings shows them on the section's header row.
      const headId = str(head[0], 'id');
      const headAmount = head.length > 1 ? amountOf(head) : null;
      if (headId && headAmount !== null)
        add({ kind: 'account', accountId: headId, label, amountCents: headAmount, group: rowGroup, path });
      walk(children, rowGroup, label ? [...path, label] : path);
      const total = amountOf(summary);
      if (summary.length > 0 && total !== null)
        add({
          kind: 'total',
          accountId: null,
          label: str(summary[0], 'value') ?? label,
          amountCents: total,
          // Only a section that names its own group owns that group's total.
          group: str(row, 'group'),
          path,
        });
    }
  };
  walk(arr(obj(report, 'Rows'), 'Row'), null, []);
  return out;
}
