import type { JsonObject } from '../shared/types';

/**
 * A tiny set of double-entry books that can print itself as QuickBooks Online API responses: the
 * GeneralLedger, ProfitAndLoss and BalanceSheet reports, the query endpoint's entities and the change
 * feed. Tests edit the books and check that the connector notices. The shapes follow Intuit's
 * documented responses (nested `Rows`/`ColData`, section headers, `Summary` rows, `group` names).
 *
 * Amounts are whole cents in each account's natural direction: positive raises the account
 * (a debit for assets and expenses, a credit for liabilities, equity and income).
 */
export type FakeAccountType =
  | 'Bank'
  | 'Accounts Receivable'
  | 'Other Current Asset'
  | 'Fixed Asset'
  | 'Accounts Payable'
  | 'Credit Card'
  | 'Other Current Liability'
  | 'Long Term Liability'
  | 'Equity'
  | 'Income'
  | 'Cost of Goods Sold'
  | 'Expense'
  | 'Other Income'
  | 'Other Expense';

export interface FakeAccount {
  id: string;
  name: string;
  type: FakeAccountType;
  subType?: string;
  parentId?: string;
  currency?: string;
  active?: boolean;
}

export interface FakeParty {
  id: string;
  name: string;
  kind: 'customer' | 'vendor';
}

export interface FakeTxn {
  id: string;
  /** The API entity: `Invoice`, `Payment`, `Purchase`, `Bill`, `Deposit`, `Transfer`, `JournalEntry` … */
  type: string;
  /** `YYYY-MM-DD`. */
  date: string;
  docNum?: string;
  partyId?: string;
  memo?: string;
  currency?: string;
  lines: { accountId: string; amountCents: number }[];
}

export interface FakeChange {
  entity: string;
  id: string;
  /** ISO time of the change. */
  at: string;
  deleted: boolean;
}

const PL_GROUP: Partial<Record<FakeAccountType, { group: string; title: string; total: string }>> = {
  Income: { group: 'Income', title: 'Income', total: 'Total Income' },
  'Cost of Goods Sold': { group: 'COGS', title: 'Cost of Goods Sold', total: 'Total Cost of Goods Sold' },
  Expense: { group: 'Expenses', title: 'Expenses', total: 'Total Expenses' },
  'Other Income': { group: 'OtherIncome', title: 'Other Income', total: 'Total Other Income' },
  'Other Expense': { group: 'OtherExpenses', title: 'Other Expenses', total: 'Total Other Expenses' },
};
const isProfitAndLoss = (type: FakeAccountType): boolean => type in PL_GROUP;
/** +1 when the account raises profit, −1 when it lowers it. */
const profitSign = (type: FakeAccountType): number => (type === 'Income' || type === 'Other Income' ? 1 : -1);
const ASSET_TYPES: FakeAccountType[] = ['Bank', 'Accounts Receivable', 'Other Current Asset', 'Fixed Asset'];
const LIABILITY_TYPES: FakeAccountType[] = [
  'Accounts Payable',
  'Credit Card',
  'Other Current Liability',
  'Long Term Liability',
];

const TYPE_LABEL: Record<string, string> = {
  Purchase: 'Expense',
  JournalEntry: 'Journal Entry',
  SalesReceipt: 'Sales Receipt',
  BillPayment: 'Bill Payment (Check)',
  CreditMemo: 'Credit Memo',
  RefundReceipt: 'Refund',
  VendorCredit: 'Vendor Credit',
};

/** 123456 → "1234.56"; −5 → "-0.05". */
export function money(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export class FakeBooks {
  accounts: FakeAccount[];
  parties: FakeParty[];
  txns: FakeTxn[];
  changes: FakeChange[] = [];
  /** Lets a test make a report disagree with the ledger (a simulated QuickBooks inconsistency). */
  reportAdjustments: {
    report: 'ProfitAndLoss' | 'BalanceSheet';
    month: string;
    accountId: string;
    deltaCents: number;
  }[] = [];

  constructor(input: { accounts: FakeAccount[]; parties?: FakeParty[]; txns?: FakeTxn[] }) {
    this.accounts = input.accounts;
    this.parties = input.parties ?? [];
    this.txns = input.txns ?? [];
  }

  account(id: string): FakeAccount {
    const found = this.accounts.find((a) => a.id === id);
    if (!found) throw new Error(`fake books: no account ${id}`);
    return found;
  }

  // --- editing the books (each edit is logged for the change feed) ---------------------------------

  addTxn(txn: FakeTxn, at: string): void {
    this.txns.push(txn);
    this.changes.push({ entity: txn.type, id: txn.id, at, deleted: false });
  }
  editTxn(id: string, patch: Partial<Omit<FakeTxn, 'id' | 'type'>>, at: string): void {
    const txn = this.txns.find((t) => t.id === id);
    if (!txn) throw new Error(`fake books: no transaction ${id}`);
    Object.assign(txn, patch);
    this.changes.push({ entity: txn.type, id, at, deleted: false });
  }
  deleteTxn(id: string, at: string): void {
    const txn = this.txns.find((t) => t.id === id);
    if (!txn) throw new Error(`fake books: no transaction ${id}`);
    this.txns = this.txns.filter((t) => t.id !== id);
    this.changes.push({ entity: txn.type, id, at, deleted: true });
  }
  renameAccount(id: string, name: string, at: string): void {
    this.account(id).name = name;
    this.changes.push({ entity: 'Account', id, at, deleted: false });
  }

  // --- sums ----------------------------------------------------------------------------------------

  private postings(
    accountId: string,
    from: string | null,
    to: string,
  ): { txn: FakeTxn; amountCents: number }[] {
    return this.txns
      .filter((t) => (from === null || t.date >= from) && t.date <= to)
      .flatMap((txn) =>
        txn.lines.filter((l) => l.accountId === accountId).map((l) => ({ txn, amountCents: l.amountCents })),
      )
      .sort((a, b) =>
        a.txn.date === b.txn.date
          ? a.txn.id.localeCompare(b.txn.id, 'en', { numeric: true })
          : a.txn.date < b.txn.date
            ? -1
            : 1,
      );
  }
  private sum(accountId: string, from: string | null, to: string): number {
    return this.postings(accountId, from, to).reduce((total, p) => total + p.amountCents, 0);
  }
  private profit(from: string | null, to: string): number {
    return this.accounts
      .filter((a) => isProfitAndLoss(a.type))
      .reduce((total, a) => total + profitSign(a.type) * this.sum(a.id, from, to), 0);
  }
  private adjustment(report: 'ProfitAndLoss' | 'BalanceSheet', month: string, accountId: string): number {
    return this.reportAdjustments
      .filter((a) => a.report === report && a.month === month && a.accountId === accountId)
      .reduce((total, a) => total + a.deltaCents, 0);
  }

  // --- reports -------------------------------------------------------------------------------------

  private header(name: string, start: string, end: string, basis: string, noData: boolean): JsonObject {
    return {
      Time: `${end}T23:59:59-08:00`,
      ReportName: name,
      ReportBasis: basis,
      StartPeriod: start,
      EndPeriod: end,
      Currency: 'USD',
      Option: [{ Name: 'NoReportData', Value: String(noData) }],
    };
  }

  generalLedger(start: string, end: string, basis = 'Accrual'): JsonObject {
    const dayBefore = new Date(Date.parse(`${start}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const blank = { value: '' };
    const section = (account: FakeAccount): JsonObject | null => {
      const balanceSheet = !isProfitAndLoss(account.type);
      const opening = balanceSheet ? this.sum(account.id, null, dayBefore) : 0;
      const postings = this.postings(account.id, start, end);
      const children = this.accounts
        .filter((a) => a.parentId === account.id)
        .map(section)
        .filter((s): s is JsonObject => s !== null);
      if (postings.length === 0 && children.length === 0 && (!balanceSheet || opening === 0)) return null;
      const rows: JsonObject[] = [];
      if (balanceSheet)
        rows.push({
          ColData: [
            { value: 'Beginning Balance' },
            blank,
            blank,
            blank,
            blank,
            blank,
            blank,
            { value: money(opening) },
          ],
          type: 'Data',
        });
      let running = opening;
      for (const { txn, amountCents } of postings) {
        running += amountCents;
        const party = this.parties.find((p) => p.id === txn.partyId);
        const others = txn.lines.filter((l) => l.accountId !== account.id);
        const split =
          txn.lines.length === 2 && others[0]
            ? { value: this.account(others[0].accountId).name, id: others[0].accountId }
            : { value: '-Split-' };
        rows.push({
          ColData: [
            { value: txn.date },
            { value: TYPE_LABEL[txn.type] ?? txn.type, id: txn.id },
            { value: txn.docNum ?? '' },
            party ? { value: party.name, id: party.id } : blank,
            { value: txn.memo ?? '' },
            split,
            { value: money(amountCents) },
            { value: money(running) },
          ],
          type: 'Data',
        });
      }
      const own = postings.reduce((total, p) => total + p.amountCents, 0);
      const childTotal = children.reduce((total, c) => total + ((c as { __total?: number }).__total ?? 0), 0);
      const out: JsonObject & { __total?: number } = {
        Header: {
          ColData: [{ value: account.name, id: account.id }, blank, blank, blank, blank, blank, blank, blank],
        },
        Rows: { Row: [...rows, ...children] },
        Summary: {
          ColData: [
            {
              value:
                children.length > 0
                  ? `Total for ${account.name} with sub-accounts`
                  : `Total for ${account.name}`,
            },
            blank,
            blank,
            blank,
            blank,
            blank,
            { value: money(own + childTotal) },
            blank,
          ],
        },
        type: 'Section',
      };
      Object.defineProperty(out, '__total', { value: own + childTotal, enumerable: false });
      return out;
    };
    const sections = this.accounts
      .filter((a) => !a.parentId)
      .map(section)
      .filter((s): s is JsonObject => s !== null);
    const column = (title: string, type: string, key: string) => ({
      ColTitle: title,
      ColType: type,
      MetaData: [{ Name: 'ColKey', Value: key }],
    });
    return {
      Header: this.header('GeneralLedger', start, end, basis, sections.length === 0),
      Columns: {
        Column: [
          column('Date', 'Date', 'tx_date'),
          column('Transaction Type', 'String', 'txn_type'),
          column('Num', 'String', 'doc_num'),
          column('Name', 'String', 'name'),
          column('Memo/Description', 'String', 'memo'),
          column('Split', 'String', 'split_acc'),
          column('Amount', 'Money', 'subt_nat_amount'),
          column('Balance', 'Money', 'rbal_nat_amount'),
        ],
      },
      Rows: { Row: sections },
    };
  }

  profitAndLoss(start: string, end: string, basis = 'Accrual'): JsonObject {
    const month = start.slice(0, 7);
    const rows: JsonObject[] = [];
    const totals: Record<string, number> = {};
    const groupSection = (type: FakeAccountType): void => {
      const spec = PL_GROUP[type];
      if (!spec) return;
      const lines = this.accounts
        .filter((a) => a.type === type)
        .map((a) => ({
          a,
          amount: this.sum(a.id, start, end) + this.adjustment('ProfitAndLoss', month, a.id),
        }))
        .filter((l) => l.amount !== 0);
      totals[spec.group] = lines.reduce((total, l) => total + l.amount, 0);
      if (lines.length === 0) return;
      rows.push({
        Header: { ColData: [{ value: spec.title }, { value: '' }] },
        Rows: {
          Row: lines.map((l) => ({
            ColData: [{ value: l.a.name, id: l.a.id }, { value: money(l.amount) }],
            type: 'Data',
          })),
        },
        Summary: { ColData: [{ value: spec.total }, { value: money(totals[spec.group] ?? 0) }] },
        type: 'Section',
        group: spec.group,
      });
    };
    const summaryOnly = (group: string, label: string, amount: number): void => {
      totals[group] = amount;
      rows.push({
        Summary: { ColData: [{ value: label }, { value: money(amount) }] },
        type: 'Section',
        group,
      });
    };
    groupSection('Income');
    groupSection('Cost of Goods Sold');
    summaryOnly('GrossProfit', 'Gross Profit', (totals.Income ?? 0) - (totals.COGS ?? 0));
    groupSection('Expense');
    summaryOnly(
      'NetOperatingIncome',
      'Net Operating Income',
      (totals.GrossProfit ?? 0) - (totals.Expenses ?? 0),
    );
    groupSection('Other Income');
    groupSection('Other Expense');
    summaryOnly(
      'NetOtherIncome',
      'Net Other Income',
      (totals.OtherIncome ?? 0) - (totals.OtherExpenses ?? 0),
    );
    summaryOnly('NetIncome', 'Net Income', (totals.NetOperatingIncome ?? 0) + (totals.NetOtherIncome ?? 0));
    const hasData = this.accounts.some(
      (a) => isProfitAndLoss(a.type) && this.postings(a.id, start, end).length > 0,
    );
    return {
      Header: this.header('ProfitAndLoss', start, end, basis, !hasData),
      Columns: {
        Column: [
          { ColTitle: '', ColType: 'Account', MetaData: [{ Name: 'ColKey', Value: 'account' }] },
          { ColTitle: 'Total', ColType: 'Money', MetaData: [{ Name: 'ColKey', Value: 'total' }] },
        ],
      },
      Rows: { Row: rows },
    };
  }

  balanceSheet(start: string, end: string, basis = 'Accrual'): JsonObject {
    const month = end.slice(0, 7);
    const balance = (a: FakeAccount): number =>
      this.sum(a.id, null, end) + this.adjustment('BalanceSheet', month, a.id);
    const dataRows = (types: FakeAccountType[]) =>
      this.accounts
        .filter((a) => types.includes(a.type))
        .map((a) => ({ a, amount: balance(a) }))
        .filter((l) => l.amount !== 0 || this.postings(l.a.id, null, end).length > 0);
    const section = (
      title: string,
      total: string,
      group: string,
      lines: { a: FakeAccount; amount: number }[],
      extra: JsonObject[] = [],
    ) => {
      const amount =
        lines.reduce((t, l) => t + l.amount, 0) +
        extra.reduce((t, e) => t + ((e as { __amount?: number }).__amount ?? 0), 0);
      const out: JsonObject = {
        Header: { ColData: [{ value: title }, { value: '' }] },
        Rows: {
          Row: [
            ...lines.map((l) => ({
              ColData: [{ value: l.a.name, id: l.a.id }, { value: money(l.amount) }],
              type: 'Data',
            })),
            ...extra,
          ],
        },
        Summary: { ColData: [{ value: total }, { value: money(amount) }] },
        type: 'Section',
        group,
      };
      Object.defineProperty(out, '__amount', { value: amount, enumerable: false });
      return out;
    };
    const plain = (label: string, amount: number): JsonObject => {
      const out: JsonObject = { ColData: [{ value: label }, { value: money(amount) }], type: 'Data' };
      Object.defineProperty(out, '__amount', { value: amount, enumerable: false });
      return out;
    };
    const bank = section('Bank Accounts', 'Total Bank Accounts', 'BankAccounts', dataRows(['Bank']));
    const receivable = section(
      'Accounts Receivable',
      'Total Accounts Receivable',
      'AR',
      dataRows(['Accounts Receivable']),
    );
    const otherCurrent = section(
      'Other Current Assets',
      'Total Other Current Assets',
      'OtherCurrentAssets',
      dataRows(['Other Current Asset']),
    );
    const current = section(
      'Current Assets',
      'Total Current Assets',
      'CurrentAssets',
      [],
      [bank, receivable, otherCurrent],
    );
    const fixed = section('Fixed Assets', 'Total Fixed Assets', 'FixedAssets', dataRows(['Fixed Asset']));
    const assets = section('ASSETS', 'TOTAL ASSETS', 'TotalAssets', [], [current, fixed]);
    const liabilities = section('Liabilities', 'Total Liabilities', 'Liabilities', dataRows(LIABILITY_TYPES));
    // Profit of earlier years sits in Retained Earnings; this year's profit is the Net Income row.
    const yearStart = `${end.slice(0, 4)}-01-01`;
    const priorYearEnd = `${Number(end.slice(0, 4)) - 1}-12-31`;
    const equity = section('Equity', 'Total Equity', 'Equity', dataRows(['Equity']), [
      plain('Retained Earnings', this.profit(null, priorYearEnd)),
      plain('Net Income', this.profit(yearStart, end)),
    ]);
    const liabilitiesAndEquity = section(
      'LIABILITIES AND EQUITY',
      'TOTAL LIABILITIES AND EQUITY',
      'TotalLiabilitiesAndEquity',
      [],
      [liabilities, equity],
    );
    return {
      Header: this.header('BalanceSheet', start, end, basis, false),
      Columns: {
        Column: [
          { ColTitle: '', ColType: 'Account', MetaData: [{ Name: 'ColKey', Value: 'account' }] },
          { ColTitle: 'Total', ColType: 'Money', MetaData: [{ Name: 'ColKey', Value: 'total' }] },
        ],
      },
      Rows: { Row: [assets, liabilitiesAndEquity] },
    };
  }

  // --- entities for the query endpoint and the change feed -----------------------------------------

  accountEntity(a: FakeAccount): JsonObject {
    const classification = isProfitAndLoss(a.type)
      ? profitSign(a.type) > 0
        ? 'Revenue'
        : 'Expense'
      : ASSET_TYPES.includes(a.type)
        ? 'Asset'
        : a.type === 'Equity'
          ? 'Equity'
          : 'Liability';
    return {
      Id: a.id,
      Name: a.name,
      FullyQualifiedName: a.parentId ? `${this.account(a.parentId).name}:${a.name}` : a.name,
      SubAccount: !!a.parentId,
      ...(a.parentId ? { ParentRef: { value: a.parentId } } : {}),
      Active: a.active ?? true,
      Classification: classification,
      AccountType: a.type,
      AccountSubType: a.subType ?? a.type.replace(/\s/g, ''),
      CurrentBalance: Number(money(this.sum(a.id, null, '9999-12-31'))),
      CurrencyRef: { value: a.currency ?? 'USD', name: a.currency ?? 'United States Dollar' },
      domain: 'QBO',
      sparse: false,
      SyncToken: '0',
      MetaData: { CreateTime: '2024-01-02T09:00:00-08:00', LastUpdatedTime: '2024-01-02T09:00:00-08:00' },
    };
  }

  partyEntity(p: FakeParty): JsonObject {
    return {
      Id: p.id,
      DisplayName: p.name,
      ...(p.kind === 'customer' ? { FullyQualifiedName: p.name } : {}),
      Active: true,
      Balance: 0,
      CurrencyRef: { value: 'USD' },
      domain: 'QBO',
      sparse: false,
      SyncToken: '0',
      MetaData: { CreateTime: '2024-01-02T09:00:00-08:00', LastUpdatedTime: '2024-01-02T09:00:00-08:00' },
    };
  }

  txnEntity(t: FakeTxn, lastUpdated = '2024-01-02T09:00:00-08:00'): JsonObject {
    const party = this.parties.find((p) => p.id === t.partyId);
    const total = Math.max(...t.lines.map((l) => Math.abs(l.amountCents)), 0);
    return {
      Id: t.id,
      TxnDate: t.date,
      ...(t.docNum ? { DocNumber: t.docNum } : {}),
      ...(t.memo ? { PrivateNote: t.memo } : {}),
      TotalAmt: Number(money(total)),
      CurrencyRef: { value: t.currency ?? 'USD' },
      ...(party
        ? { [party.kind === 'customer' ? 'CustomerRef' : 'VendorRef']: { value: party.id, name: party.name } }
        : {}),
      Line: t.lines.map((l, i) => ({
        Id: String(i + 1),
        Amount: Number(money(Math.abs(l.amountCents))),
        DetailType: 'AccountBasedExpenseLineDetail',
        AccountBasedExpenseLineDetail: {
          AccountRef: { value: l.accountId, name: this.account(l.accountId).name },
        },
      })),
      domain: 'QBO',
      sparse: false,
      SyncToken: '0',
      MetaData: { CreateTime: '2024-01-02T09:00:00-08:00', LastUpdatedTime: lastUpdated },
    };
  }

  entities(entity: string): JsonObject[] {
    if (entity === 'Account') return this.accounts.map((a) => this.accountEntity(a));
    if (entity === 'Customer')
      return this.parties.filter((p) => p.kind === 'customer').map((p) => this.partyEntity(p));
    if (entity === 'Vendor')
      return this.parties.filter((p) => p.kind === 'vendor').map((p) => this.partyEntity(p));
    return this.txns.filter((t) => t.type === entity).map((t) => this.txnEntity(t));
  }

  /** The change feed's answer for changes at or after `sinceIso`. */
  cdc(entities: readonly string[], sinceIso: string, nowIso: string): JsonObject {
    const since = Date.parse(sinceIso);
    const latest = new Map<string, FakeChange>();
    for (const change of this.changes) {
      if (Date.parse(change.at) >= since && entities.includes(change.entity))
        latest.set(`${change.entity}:${change.id}`, change);
    }
    const byEntity = new Map<string, JsonObject[]>();
    for (const change of latest.values()) {
      const list = byEntity.get(change.entity) ?? [];
      if (change.deleted)
        list.push({
          domain: 'QBO',
          status: 'Deleted',
          Id: change.id,
          MetaData: { LastUpdatedTime: change.at },
        });
      else {
        const txn = this.txns.find((t) => t.id === change.id && t.type === change.entity);
        if (txn) list.push(this.txnEntity(txn, change.at));
        else if (change.entity === 'Account') list.push(this.accountEntity(this.account(change.id)));
      }
      byEntity.set(change.entity, list);
    }
    return {
      CDCResponse: [
        {
          QueryResponse: [...byEntity.entries()].map(([entity, rows]) => ({
            [entity]: rows,
            startPosition: 1,
            maxResults: rows.length,
            totalCount: rows.length,
          })),
        },
      ],
      time: nowIso,
    };
  }
}
