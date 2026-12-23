/**
 * Everything worked out from the QuickBooks ledger: cash, the profit and loss view, the four burns,
 * possible duplicates, the uncategorised notice and the data checks (rules.md sections 2–4, 8, 9, 13).
 */
import { guardRows } from './guard';
import { shareBp, sum } from './money';
import { addMonths, daysBetween, lastDay, monthOf, monthsApart } from './months';
import { countedStripeRows } from './stripe-rows';
import type {
  Company,
  Counterparty,
  IsoDate,
  IsoMonth,
  QbAccount,
  QbLedgerLine,
  QbReportTotal,
  StripeRefund,
} from './types';

/** A figure and the canonical rows behind it. */
export interface Sourced {
  value: number;
  sources: string[];
}

const usable = (row: { currency: string; deleted_at: string | null }): boolean =>
  row.currency === 'usd' && row.deleted_at === null;

function groupBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = out.get(k);
    if (list) list.push(row);
    else out.set(k, [row]);
  }
  return out;
}

/** Order IDs so that `qb:txn:999` comes before `qb:txn:1000`. */
export function compareIds(a: string, b: string): number {
  return a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0;
}

/** Order rows by date, then by ID. */
export function byDateThenId(dateA: IsoDate, idA: string, dateB: IsoDate, idB: string): number {
  return dateA < dateB ? -1 : dateA > dateB ? 1 : compareIds(idA, idB);
}

// ------------------------------------------------------------------ cash

export interface CashResult {
  asOf: IsoDate;
  /** Available Cash on the as-of date. */
  available: Sourced;
  /** Each bank account's balance on the as-of date, by ID; an account with no line yet is left out. */
  byAccount: AccountBalance[];
  /** Cash on the last day of each complete month. */
  monthEnd: Record<IsoMonth, Sourced>;
  /** Each bank account's balance on the last day of each complete month (they add up to `monthEnd`). */
  monthEndByAccount: Record<IsoMonth, AccountBalance[]>;
}

/** One bank account's balance on a day: the running balance of its last line on or before it. */
export interface AccountBalance {
  account_id: string;
  /** The account's name in the books. */
  name: string;
  balance_cents: number;
  line_id: string;
  line_date: IsoDate;
}

export function computeCash(
  accounts: readonly QbAccount[],
  ledgerLines: readonly QbLedgerLine[],
  asOf: IsoDate,
  completeMonths: readonly IsoMonth[],
): CashResult {
  const bank = new Set(
    guardRows('available_cash', 'qb_accounts', accounts)
      .filter((a) => a.is_bank && usable(a))
      .map((a) => a.id),
  );
  const accountName = new Map(
    guardRows('cash_by_account', 'qb_accounts', accounts)
      .filter((a) => bank.has(a.id))
      .map((a) => [a.id, a.name]),
  );
  const lines = guardRows('available_cash', 'qb_ledger_lines', ledgerLines).filter(
    (l) => usable(l) && bank.has(l.account_id),
  );
  const perAccount = groupBy(lines, (l) => l.account_id);
  for (const list of perAccount.values())
    list.sort((a, b) =>
      a.txn_date < b.txn_date ? -1 : a.txn_date > b.txn_date ? 1 : a.line_order - b.line_order,
    );

  const balancesOn = (date: IsoDate) => {
    const out: AccountBalance[] = [];
    for (const accountId of [...perAccount.keys()].sort(compareIds)) {
      let found: QbLedgerLine | null = null;
      for (const line of perAccount.get(accountId)!) {
        if (line.txn_date > date) break;
        found = line;
      }
      // An account with no line yet is unknown, never zero.
      if (found)
        out.push({
          account_id: accountId,
          name: accountName.get(accountId)!,
          balance_cents: found.balance_cents,
          line_id: found.id,
          line_date: found.txn_date,
        });
    }
    return out;
  };
  const total = (rows: AccountBalance[]): Sourced => ({
    value: sum(rows.map((r) => r.balance_cents)),
    sources: rows.map((r) => r.line_id),
  });

  const byAccount = balancesOn(asOf);
  const monthEnd: Record<IsoMonth, Sourced> = {};
  const monthEndByAccount: Record<IsoMonth, AccountBalance[]> = {};
  for (const month of completeMonths) {
    monthEndByAccount[month] = balancesOn(lastDay(month));
    monthEnd[month] = total(monthEndByAccount[month]);
  }
  return { asOf, available: total(byAccount), byAccount, monthEnd, monthEndByAccount };
}

// ------------------------------------------------------------------ profit and loss view

export interface PnlMonth {
  income: Sourced;
  cogs: Sourced;
  expenses: Sourced;
  otherIncome: Sourced;
  otherExpenses: Sourced;
  netIncome: number;
  /** Accrual Gross Burn = COGS + Expenses. Other Expenses are left out. */
  grossBurn: Sourced;
  /** COGS, Expense and Other Expense accounts, by the founder's own account names. */
  byCategory: { account_id: string; name: string; value: number; sources: string[] }[];
  /** COGS and Expense lines by vendor. `counterparty_id` is null for "no vendor". */
  byVendor: { counterparty_id: string | null; name: string; value: number; sources: string[] }[];
}

export const NO_VENDOR = 'no vendor';

export function computePnl(
  accounts: readonly QbAccount[],
  ledgerLines: readonly QbLedgerLine[],
  counterparties: readonly Counterparty[],
  completeMonths: readonly IsoMonth[],
): Record<IsoMonth, PnlMonth> {
  const accountById = new Map(guardRows('pnl', 'qb_accounts', accounts).map((a) => [a.id, a]));
  const vendorName = new Map(guardRows('pnl', 'counterparties', counterparties).map((c) => [c.id, c.name]));
  const months = new Set(completeMonths);
  const byMonth = groupBy(
    guardRows('pnl', 'qb_ledger_lines', ledgerLines).filter(
      (l) => usable(l) && !l.is_opening_balance && months.has(monthOf(l.txn_date)),
    ),
    (l) => monthOf(l.txn_date),
  );

  const out: Record<IsoMonth, PnlMonth> = {};
  for (const month of completeMonths) {
    const lines = byMonth.get(month) ?? [];
    const ofType = (...types: string[]): Sourced => {
      const picked = lines.filter((l) => types.includes(accountById.get(l.account_id)?.account_type ?? ''));
      return { value: sum(picked.map((l) => l.amount_cents)), sources: picked.map((l) => l.id) };
    };
    const income = ofType('Income');
    const cogs = ofType('Cost of Goods Sold');
    const expenses = ofType('Expense');
    const otherIncome = ofType('Other Income');
    const otherExpenses = ofType('Other Expense');

    const costLines = lines.filter((l) =>
      ['Cost of Goods Sold', 'Expense', 'Other Expense'].includes(
        accountById.get(l.account_id)?.account_type ?? '',
      ),
    );
    const byCategory = [...groupBy(costLines, (l) => l.account_id)]
      .map(([accountId, list]) => ({
        account_id: accountId,
        name: accountById.get(accountId)!.fully_qualified_name,
        value: sum(list.map((l) => l.amount_cents)),
        sources: list.map((l) => l.id),
      }))
      .sort((a, b) => compareIds(a.account_id, b.account_id));
    const burnLines = costLines.filter(
      (l) => accountById.get(l.account_id)!.account_type !== 'Other Expense',
    );
    const byVendor = [...groupBy(burnLines, (l) => l.counterparty_id ?? '')]
      .map(([id, list]) => ({
        counterparty_id: id === '' ? null : id,
        name: id === '' ? NO_VENDOR : (vendorName.get(id) ?? id),
        value: sum(list.map((l) => l.amount_cents)),
        sources: list.map((l) => l.id),
      }))
      .sort((a, b) => compareIds(a.counterparty_id ?? '', b.counterparty_id ?? ''));

    out[month] = {
      income,
      cogs,
      expenses,
      otherIncome,
      otherExpenses,
      netIncome: income.value - cogs.value - expenses.value + otherIncome.value - otherExpenses.value,
      grossBurn: { value: cogs.value + expenses.value, sources: [...cogs.sources, ...expenses.sources] },
      byCategory,
      byVendor,
    };
  }
  return out;
}

// ------------------------------------------------------------------ transactions and cash flows

interface Txn {
  id: string;
  date: IsoDate;
  lines: QbLedgerLine[];
}

/** USD, undeleted lines grouped into transactions, with setup entries removed. */
function transactions(
  metricId: string,
  ledgerLines: readonly QbLedgerLine[],
): { txns: Txn[]; setupTxnIds: string[] } {
  const lines = guardRows(metricId, 'qb_ledger_lines', ledgerLines).filter(usable);
  const txns: Txn[] = [];
  const setupTxnIds: string[] = [];
  for (const [id, list] of groupBy(lines, (l) => l.txn_id)) {
    if (list.some((l) => l.is_opening_balance)) setupTxnIds.push(id);
    else txns.push({ id, date: list[0]!.txn_date, lines: [...list].sort((a, b) => compareIds(a.id, b.id)) });
  }
  txns.sort((a, b) => byDateThenId(a.date, a.id, b.date, b.id));
  return { txns, setupTxnIds: setupTxnIds.sort(compareIds) };
}

export interface BurnMonth {
  operatingCashOutflows: Sourced;
  operatingCashInflows: Sourced;
  financingOutflows: Sourced;
  financingInflows: Sourced;
  /** Buying equipment and other fixed assets, from the bank or on a card (ADR-0102). */
  investingOutflows: Sourced;
  /** Selling equipment and other fixed assets, into the bank (ADR-0102). */
  investingInflows: Sourced;
  /** Money paid from the bank to a credit-card account. In no burn. */
  cardPayments: Sourced;
  /** Purchases made on credit cards in the month, all classes (already inside the outflows above). */
  cardPurchases: number;
  /** Operating cash outflows + financing outflows + investing outflows. */
  cashBurn: Sourced;
  /** Operating cash inflows + investing inflows. */
  cashRevenue: Sourced;
  /** Operating cash outflows − operating cash inflows (financing and investing left out). */
  operatingNetBurn: Sourced;
  /** Cash Burn − Cash Revenue. What runway uses. */
  netCashBurn: Sourced;
  /**
   * Cash Revenue by the QuickBooks customer who paid it, by ID (they add up to `cashRevenue`).
   * `counterparty_id` is null for money in with no customer named (rules.md section 19).
   */
  cashRevenueByCustomer: { counterparty_id: string | null; name: string; value: number; sources: string[] }[];
}

export const NO_CUSTOMER = 'no customer';

const empty = (): Sourced => ({ value: 0, sources: [] });
const add = (target: Sourced, value: number, sources: string[]): void => {
  target.value += value;
  target.sources.push(...sources);
};
const join = (a: Sourced, b: Sourced, sign: 1 | -1 = 1): Sourced => ({
  value: a.value + sign * b.value,
  sources: [...a.sources, ...b.sources],
});

export function computeBurns(
  accounts: readonly QbAccount[],
  ledgerLines: readonly QbLedgerLine[],
  completeMonths: readonly IsoMonth[],
  counterparties: readonly Counterparty[] = [],
): Record<IsoMonth, BurnMonth> {
  const accountById = new Map(guardRows('cash_burn', 'qb_accounts', accounts).map((a) => [a.id, a]));
  const customerName = new Map(
    guardRows('cash_revenue_by_customer', 'counterparties', counterparties)
      .filter((c) => c.kind === 'customer')
      .map((c) => [c.id, c.name]),
  );
  const lineParty = new Map(
    guardRows('cash_revenue_by_customer', 'qb_ledger_lines', ledgerLines).map((l) => [
      l.id,
      l.counterparty_id,
    ]),
  );
  /** The customer a transaction names (the lowest ID if it names several), or null. */
  const customerOf = (txn: Txn): string | null =>
    txn.lines
      .map((l) => lineParty.get(l.id) ?? null)
      .filter((id): id is string => id !== null && customerName.has(id))
      .sort(compareIds)[0] ?? null;
  const byCustomer = new Map<IsoMonth, Map<string, { value: number; sources: string[] }>>();
  const classOf = (line: QbLedgerLine) => accountById.get(line.account_id)?.cash_flow_class ?? 'operating';
  /** Positive = a debit to the account (money spent on it, or a liability paid down). */
  const debit = (line: QbLedgerLine): number => {
    const classification = accountById.get(line.account_id)?.classification;
    return classification === 'Asset' || classification === 'Expense'
      ? line.amount_cents
      : -line.amount_cents;
  };

  const out: Record<IsoMonth, BurnMonth> = {};
  const month = (m: IsoMonth) =>
    (out[m] ??= {
      operatingCashOutflows: empty(),
      operatingCashInflows: empty(),
      financingOutflows: empty(),
      financingInflows: empty(),
      investingOutflows: empty(),
      investingInflows: empty(),
      cardPayments: empty(),
      cardPurchases: 0,
      cashBurn: empty(),
      cashRevenue: empty(),
      operatingNetBurn: empty(),
      netCashBurn: empty(),
      cashRevenueByCustomer: [],
    });
  for (const m of completeMonths) month(m);
  const wanted = new Set(completeMonths);

  for (const txn of transactions('cash_burn', ledgerLines).txns) {
    const m = monthOf(txn.date);
    if (!wanted.has(m)) continue;
    const target = month(m);
    const touchesBank = txn.lines.some((l) => classOf(l) === 'cash');
    const touchesCard = txn.lines.some((l) => classOf(l) === 'card');
    if (!touchesBank && !touchesCard) continue; // moves no cash

    // Net the other lines per class: only money that really moved is counted.
    const perClass = new Map<string, { net: number; ids: string[] }>();
    for (const line of txn.lines) {
      const cls = classOf(line);
      if (cls === 'cash' || (!touchesBank && cls === 'card')) continue;
      const entry = perClass.get(cls) ?? { net: 0, ids: [] };
      entry.net += debit(line);
      entry.ids.push(line.id);
      perClass.set(cls, entry);
    }
    for (const [cls, { net, ids }] of perClass) {
      if (net === 0 || cls === 'setup') continue;
      if (touchesBank) {
        if (cls === 'card') add(target.cardPayments, net, ids);
        else if (cls === 'operating' || cls === 'investing') {
          if (cls === 'operating')
            add(net > 0 ? target.operatingCashOutflows : target.operatingCashInflows, Math.abs(net), ids);
          else add(net > 0 ? target.investingOutflows : target.investingInflows, Math.abs(net), ids);
          if (net < 0) {
            // Money in: filed under the customer the transaction names (rules.md section 19).
            const perCustomer = byCustomer.get(m) ?? new Map<string, { value: number; sources: string[] }>();
            const key = customerOf(txn) ?? '';
            const entry = perCustomer.get(key) ?? { value: 0, sources: [] };
            entry.value += -net;
            entry.sources.push(...ids);
            perCustomer.set(key, entry);
            byCustomer.set(m, perCustomer);
          }
        } else if (cls === 'financing')
          add(net > 0 ? target.financingOutflows : target.financingInflows, Math.abs(net), ids);
      } else {
        // A purchase on the card (a negative figure is a card refund and reduces purchases).
        target.cardPurchases += net;
        if (cls === 'operating') add(target.operatingCashOutflows, net, ids);
        else if (cls === 'financing') add(target.financingOutflows, net, ids);
        else if (cls === 'investing') add(target.investingOutflows, net, ids);
      }
    }
  }

  for (const m of completeMonths) {
    const b = out[m]!;
    b.cashBurn = join(join(b.operatingCashOutflows, b.financingOutflows), b.investingOutflows);
    b.cashRevenue = join(b.operatingCashInflows, b.investingInflows);
    b.operatingNetBurn = join(b.operatingCashOutflows, b.operatingCashInflows, -1);
    b.netCashBurn = join(b.cashBurn, b.cashRevenue, -1);
    b.cashRevenueByCustomer = [...(byCustomer.get(m) ?? new Map())]
      .map(([id, { value, sources }]) => ({
        counterparty_id: id === '' ? null : id,
        name: id === '' ? NO_CUSTOMER : customerName.get(id)!,
        value,
        sources,
      }))
      .sort((a, b) => compareIds(a.counterparty_id ?? '', b.counterparty_id ?? ''));
  }
  return out;
}

/** The months the yearly customer totals cover. */
export const CUSTOMER_YEAR_MONTHS = 12;

export interface CustomerYear {
  /** The complete months added up: the latest twelve, or fewer with a shorter history. */
  months: IsoMonth[];
  /** Each customer's Cash Revenue over those months, by ID (they add up to Cash Revenue over them). */
  byCustomer: BurnMonth['cashRevenueByCustomer'];
}

/** Each customer's Cash Revenue over the latest twelve complete months (rules.md section 19). */
export function computeCustomerYear(
  completeMonths: readonly IsoMonth[],
  burns: Record<IsoMonth, BurnMonth>,
): CustomerYear {
  const months = completeMonths.slice(-CUSTOMER_YEAR_MONTHS);
  const totals = new Map<string, BurnMonth['cashRevenueByCustomer'][number]>();
  for (const month of months)
    for (const c of burns[month]!.cashRevenueByCustomer) {
      const key = c.counterparty_id ?? '';
      const t = totals.get(key) ?? { ...c, value: 0, sources: [] };
      t.value += c.value;
      t.sources.push(...c.sources);
      totals.set(key, t);
    }
  return {
    months,
    byCustomer: [...totals.values()].sort((a, b) =>
      compareIds(a.counterparty_id ?? '', b.counterparty_id ?? ''),
    ),
  };
}

// ------------------------------------------------------------------ possible duplicates

export const LOOK_ALIKE_WINDOW_DAYS = 10;

export interface LookAlike {
  /** The later transaction. */
  txn_id: string;
  /** The nearest earlier transaction it looks like. */
  earlier_txn_id: string;
  counterparty_id: string;
  /** The amount at stake (absolute). Both transactions stay in every sum. */
  amount_cents: number;
  date: IsoDate;
  earlier_date: IsoDate;
  days_apart: number;
  sources: string[];
}

export function findLookAlikes(
  accounts: readonly QbAccount[],
  ledgerLines: readonly QbLedgerLine[],
  windowDays: number = LOOK_ALIKE_WINDOW_DAYS,
): LookAlike[] {
  const classById = new Map(
    guardRows('possible_duplicates', 'qb_accounts', accounts).map((a) => [a.id, a.cash_flow_class]),
  );
  const candidates: { txn: Txn; party: string; amount: number; ids: string[] }[] = [];
  for (const txn of transactions('possible_duplicates', ledgerLines).txns) {
    const cashLines = txn.lines.filter((l) => ['cash', 'card'].includes(classById.get(l.account_id) ?? ''));
    const party = txn.lines.find((l) => l.counterparty_id !== null)?.counterparty_id ?? null;
    if (cashLines.length === 0 || party === null) continue;
    candidates.push({
      txn,
      party,
      amount: sum(cashLines.map((l) => l.amount_cents)),
      ids: cashLines.map((l) => l.id),
    });
  }
  const out: LookAlike[] = [];
  candidates.forEach((later, index) => {
    // Candidates are in date-then-ID order, so walking backwards finds the nearest earlier one first.
    for (let i = index - 1; i >= 0; i -= 1) {
      const earlier = candidates[i]!;
      const days = daysBetween(earlier.txn.date, later.txn.date);
      if (days > windowDays) break;
      if (earlier.party !== later.party || earlier.amount !== later.amount || later.amount === 0) continue;
      out.push({
        txn_id: later.txn.id,
        earlier_txn_id: earlier.txn.id,
        counterparty_id: later.party,
        amount_cents: Math.abs(later.amount),
        date: later.txn.date,
        earlier_date: earlier.txn.date,
        days_apart: days,
        sources: [...earlier.ids, ...later.ids],
      });
      break;
    }
  });
  return out;
}

// ------------------------------------------------------------------ possible double refunds

export interface DoubleRefund {
  /** The Stripe refund. */
  refund_id: string;
  refund_date: IsoDate;
  /** The QuickBooks bank transaction that pays the same refund out again. */
  txn_id: string;
  date: IsoDate;
  /** The amount at stake (the refund's). The bank payment stays in every sum. */
  amount_cents: number;
  days_apart: number;
  sources: string[];
}

/**
 * Stripe refunds that a bank payment repeats (rules.md section 14): Stripe already took the refund out
 * of a payout, and the books pay it out of the bank again. Flagged and still counted.
 */
export function findDoubleRefunds(
  company: Company,
  accounts: readonly QbAccount[],
  ledgerLines: readonly QbLedgerLine[],
  refunds: readonly StripeRefund[],
): DoubleRefund[] {
  const bank = new Set(
    guardRows('possible_double_refunds', 'qb_accounts', accounts)
      .filter((a) => a.cash_flow_class === 'cash')
      .map((a) => a.id),
  );
  const payments: { txn: Txn; out: number; ids: string[] }[] = [];
  for (const txn of transactions('possible_double_refunds', ledgerLines).txns) {
    const bankLines = txn.lines.filter((l) => bank.has(l.account_id));
    const out = -sum(bankLines.map((l) => l.amount_cents));
    if (bankLines.length > 0 && out > 0) payments.push({ txn, out, ids: bankLines.map((l) => l.id) });
  }
  const taken = new Set<string>();
  const found: DoubleRefund[] = [];
  const counted = countedStripeRows(company, guardRows('possible_double_refunds', 'stripe_refunds', refunds))
    .filter((r) => r.status === 'succeeded')
    .sort((a, b) => byDateThenId(a.refund_date, a.id, b.refund_date, b.id));
  for (const refund of counted) {
    // Payments are in date-then-ID order, so the first nearest one is also the earlier and lower one.
    let best: { payment: (typeof payments)[number]; days: number } | null = null;
    for (const payment of payments) {
      if (taken.has(payment.txn.id) || payment.out !== refund.amount_cents) continue;
      const days = Math.abs(daysBetween(refund.refund_date, payment.txn.date));
      if (days <= LOOK_ALIKE_WINDOW_DAYS && (best === null || days < best.days)) best = { payment, days };
    }
    if (best === null) continue;
    taken.add(best.payment.txn.id);
    found.push({
      refund_id: refund.id,
      refund_date: refund.refund_date,
      txn_id: best.payment.txn.id,
      date: best.payment.txn.date,
      amount_cents: refund.amount_cents,
      days_apart: best.days,
      sources: [refund.id, ...best.payment.ids],
    });
  }
  return found;
}

// ------------------------------------------------------------------ uncategorised notice

export interface UncategorisedMonth {
  transactions: number;
  uncategorised: number;
  shareBp: number | null;
  /** Strictly more than 10% of the month's transactions. */
  flagged: boolean;
  sources: string[];
}

export function computeUncategorised(
  accounts: readonly QbAccount[],
  ledgerLines: readonly QbLedgerLine[],
  completeMonths: readonly IsoMonth[],
): Record<IsoMonth, UncategorisedMonth> {
  const review = new Set(
    guardRows('uncategorised_notice', 'qb_accounts', accounts)
      .filter((a) => a.is_uncategorised)
      .map((a) => a.id),
  );
  const out: Record<IsoMonth, UncategorisedMonth> = {};
  for (const m of completeMonths)
    out[m] = { transactions: 0, uncategorised: 0, shareBp: null, flagged: false, sources: [] };
  for (const txn of transactions('uncategorised_notice', ledgerLines).txns) {
    const target = out[monthOf(txn.date)];
    if (!target) continue;
    target.transactions += 1;
    const hits = txn.lines.filter((l) => review.has(l.account_id));
    if (hits.length > 0) {
      target.uncategorised += 1;
      target.sources.push(...hits.map((l) => l.id));
    }
  }
  for (const m of completeMonths) {
    const t = out[m]!;
    t.shareBp = shareBp(t.uncategorised, t.transactions);
    t.flagged = t.uncategorised * 10 > t.transactions;
  }
  return out;
}

// ------------------------------------------------------------------ notices and data checks

export interface LedgerNotices {
  /** Setup entries ("Opening Balance"): transaction IDs. */
  openingBalanceTxnIds: string[];
  /** Ledger lines in a currency other than USD: stored, flagged, left out of every sum. */
  nonUsdLineIds: string[];
  /** Accounts that may be bank accounts and are waiting for the founder to confirm. */
  bankAccountsToConfirm: string[];
}

export function computeLedgerNotices(
  accounts: readonly QbAccount[],
  ledgerLines: readonly QbLedgerLine[],
): LedgerNotices {
  return {
    openingBalanceTxnIds: transactions('opening_balance_notice', ledgerLines).setupTxnIds,
    nonUsdLineIds: guardRows('non_usd_notice', 'qb_ledger_lines', ledgerLines)
      .filter((l) => l.deleted_at === null && l.currency !== 'usd')
      .map((l) => l.id)
      .sort(compareIds),
    bankAccountsToConfirm: guardRows('bank_account_notice', 'qb_accounts', accounts)
      .filter((a) => a.deleted_at === null && a.bank_needs_confirmation)
      .map((a) => a.id)
      .sort(compareIds),
  };
}

export interface DataChecks {
  /** Lines whose balance is not the previous line's balance plus the line's amount. */
  rollForwardBreaks: { line_id: string; account_id: string; expected_cents: number; actual_cents: number }[];
  /** Months where a ledger total differs from QuickBooks' own profit and loss report. */
  pnlMismatches: {
    month: IsoMonth;
    row_key: string;
    ledger_cents: number;
    report_cents: number;
    report_row_id: string;
  }[];
  /** Months where month-end cash differs from the balance sheet's bank total. */
  cashMismatches: { month: IsoMonth; ledger_cents: number; report_cents: number; report_row_id: string }[];
}

/** The account types QuickBooks starts again from zero on the first day of each financial year. */
const YEARLY_TYPES: ReadonlySet<QbAccount['account_type']> = new Set([
  'Income',
  'Cost of Goods Sold',
  'Expense',
  'Other Income',
  'Other Expense',
]);

/**
 * The calendar month (1–12) the books' financial year starts in, read from the books: the one that most of
 * these fresh starts from zero can share. The earliest on a tie, so January when nothing says otherwise.
 */
function yearStartMonth(freshStarts: readonly { from: IsoMonth; to: IsoMonth }[]): number {
  const shared = new Array<number>(12).fill(0);
  for (const { from, to } of freshStarts) for (const m of monthsBetween(from, to)) shared[m - 1]! += 1;
  return shared.indexOf(Math.max(...shared)) + 1;
}

/** The calendar months (1–12) that begin after an entry in `from`, up to one in `to`. */
function monthsBetween(from: IsoMonth, to: IsoMonth): number[] {
  const count = Math.min(monthsApart(from, to), 12);
  return Array.from({ length: count }, (_, i) => Number(addMonths(to, -i).slice(5, 7)));
}

export function computeDataChecks(
  accounts: readonly QbAccount[],
  ledgerLines: readonly QbLedgerLine[],
  reportTotals: readonly QbReportTotal[],
  pnl: Record<IsoMonth, PnlMonth>,
  cash: CashResult,
  completeMonths: readonly IsoMonth[],
): DataChecks {
  const yearly = new Set(
    guardRows('data_checks', 'qb_accounts', accounts)
      .filter((a) => YEARLY_TYPES.has(a.account_type))
      .map((a) => a.id),
  );
  const gaps: { gap: DataChecks['rollForwardBreaks'][number]; from: IsoMonth; to: IsoMonth }[] = [];
  const lines = guardRows('data_checks', 'qb_ledger_lines', ledgerLines).filter(usable);
  for (const accountId of [...groupBy(lines, (l) => l.account_id).keys()].sort(compareIds)) {
    const list = lines
      .filter((l) => l.account_id === accountId)
      .sort((a, b) =>
        a.txn_date < b.txn_date ? -1 : a.txn_date > b.txn_date ? 1 : a.line_order - b.line_order,
      );
    for (let i = 1; i < list.length; i += 1) {
      const expected = list[i - 1]!.balance_cents + list[i]!.amount_cents;
      if (expected !== list[i]!.balance_cents)
        gaps.push({
          gap: {
            line_id: list[i]!.id,
            account_id: accountId,
            expected_cents: expected,
            actual_cents: list[i]!.balance_cents,
          },
          from: monthOf(list[i - 1]!.txn_date),
          to: monthOf(list[i]!.txn_date),
        });
    }
  }
  // A new financial year is no gap: QuickBooks starts income and expense accounts again from zero.
  const amountOf = new Map(lines.map((l) => [l.id, l.amount_cents]));
  const freshStarts = gaps.filter(
    ({ gap, from, to }) =>
      yearly.has(gap.account_id) && from !== to && gap.actual_cents === amountOf.get(gap.line_id),
  );
  const newYear = yearStartMonth(freshStarts);
  const explained = new Set(
    freshStarts.filter(({ from, to }) => monthsBetween(from, to).includes(newYear)).map((g) => g.gap),
  );
  const rollForwardBreaks = gaps.map((g) => g.gap).filter((gap) => !explained.has(gap));

  const pnlMismatches: DataChecks['pnlMismatches'] = [];
  const cashMismatches: DataChecks['cashMismatches'] = [];
  const wanted = new Set(completeMonths);
  for (const total of guardRows('data_checks', 'qb_report_totals', reportTotals)) {
    if (!usable(total) || !wanted.has(total.month)) continue;
    const p = pnl[total.month]!;
    if (total.report === 'ProfitAndLoss') {
      const ledger: Record<string, number> = {
        total_income: p.income.value,
        total_cogs: p.cogs.value,
        total_expenses: p.expenses.value,
        total_other_income: p.otherIncome.value,
        total_other_expenses: p.otherExpenses.value,
        net_income: p.netIncome,
      };
      const ours = ledger[total.row_key];
      if (ours !== undefined && ours !== total.amount_cents)
        pnlMismatches.push({
          month: total.month,
          row_key: total.row_key,
          ledger_cents: ours,
          report_cents: total.amount_cents,
          report_row_id: total.id,
        });
    } else if (total.report === 'BalanceSheet' && total.row_key === 'total_bank_accounts') {
      const ours = cash.monthEnd[total.month]!.value;
      if (ours !== total.amount_cents)
        cashMismatches.push({
          month: total.month,
          ledger_cents: ours,
          report_cents: total.amount_cents,
          report_row_id: total.id,
        });
    }
  }
  const byMonth = <T extends { month: IsoMonth }>(a: T, b: T) =>
    a.month < b.month ? -1 : a.month > b.month ? 1 : 0;
  return {
    rollForwardBreaks,
    pnlMismatches: pnlMismatches.sort(byMonth),
    cashMismatches: cashMismatches.sort(byMonth),
  };
}
