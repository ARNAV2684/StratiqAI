/**
 * S13 chunk D · What the checks read, loaded for one company (S13.1.4).
 *
 * Three ways in, one per moment the checks run:
 * - after an engine run that succeeded: every rule, on that run's own rows (its ID comes from the job's
 *   event, never "the latest run");
 * - after an engine run that failed: `engine_run_failed` only, against the last good run;
 * - after a sync, failed or not: the two connection rules only (a failed sync starts no engine run).
 *
 * The names and dates a message needs come from the books, by the flagged rows' own source IDs. Every
 * figure comes from the saved run: P&L lines and month-end cash are saved rows, looked up by month;
 * QuickBooks' own report figure is its saved report row. Nothing here works out a number (rule 6).
 */
import {
  MAX_PAGE_SIZE,
  type EngineReadSource,
  type RunAttempt,
  type SavedResult,
} from '@stratiq/db/engine-runs';
import { RULES, type RuleId } from './rules';
import type {
  CheckDetails,
  CheckInput,
  ConnectionState,
  DataCheckPlace,
  DoubleRefundDetail,
  DuplicateDetail,
  PnlLine,
} from './types';

/** A saved run as the checks need it: the any-status stamp plus its as-of date. */
export interface RunRecord extends RunAttempt {
  asOf: string | null;
}

/** Reads the engine's read API doesn't cover. On the server, with the server's own key. */
export interface CheckFacts {
  isTestCompany(companyId: string): Promise<boolean>;
  connections(companyId: string): Promise<ConnectionState[]>;
  /** One saved run by its ID, whatever its status (it names its company); null if there is none. */
  run(runId: string): Promise<RunRecord | null>;
  /** The company a sync belongs to, by the sync's ID; null if there is none. */
  syncCompany(syncRunId: string): Promise<string | null>;
  /** The company's newest run, whatever its status (for a run that could not be saved). */
  newestRun(companyId: string): Promise<RunAttempt | null>;
  /** QuickBooks accounts still waiting for "Is this a bank account?". */
  accountsToConfirm(companyId: string): Promise<{ id: string; name: string }[]>;
}

export interface CheckLoadDeps {
  facts: CheckFacts;
  engine: EngineReadSource;
}

/** What one check pass reads, and which rules ran (only they may open or close items). */
export interface LoadedChecks {
  input: CheckInput;
  ran: ReadonlySet<RuleId>;
}

export const ALL_RULES: ReadonlySet<RuleId> = new Set(Object.keys(RULES) as RuleId[]);
export const FAILED_RUN_RULES: ReadonlySet<RuleId> = new Set<RuleId>(['engine_run_failed']);
export const SYNC_RULES: ReadonlySet<RuleId> = new Set<RuleId>(['connection_broken', 'data_out_of_date']);

export const NO_DETAILS: CheckDetails = {
  duplicates: {},
  doubleRefunds: {},
  dataCheckPlaces: [],
  nonUsdCurrencies: [],
  firstSetupEntryDate: null,
};

const AS_OF = 'as-of';

/** After a run that succeeded: every rule, on that run. Null if the run isn't a saved good run. */
export async function loadAfterGoodRun(
  deps: CheckLoadDeps,
  companyId: string,
  runId: string,
  now: string,
): Promise<LoadedChecks | null> {
  const run = await deps.facts.run(runId);
  if (!run || run.companyId !== companyId || run.status !== 'succeeded' || run.asOf === null) return null;
  const [isTestCompany, connections, accountsToConfirm, rows] = await Promise.all([
    deps.facts.isTestCompany(companyId),
    deps.facts.connections(companyId),
    deps.facts.accountsToConfirm(companyId),
    deps.engine.results(companyId, runId, {}),
  ]);
  const details = await loadDetails(deps.engine, companyId, runId, rows);
  return {
    input: {
      isTestCompany,
      now,
      connections,
      newestRun: { id: run.id, companyId: run.companyId, createdAt: run.createdAt, status: run.status },
      lastGoodRun: { id: run.id, createdAt: run.createdAt, asOf: run.asOf },
      rows,
      latestCompleteMonth: latestCompleteMonth(rows),
      accountsToConfirm,
      details,
    },
    ran: ALL_RULES,
  };
}

/**
 * After a run that failed: `engine_run_failed` only. `runId` is the failed run from the event; a run
 * that could not be saved at all has none, and the newest run is read instead (the job's last retry
 * saves it as failed first).
 */
export async function loadAfterFailedRun(
  deps: CheckLoadDeps,
  companyId: string,
  runId: string | null,
  now: string,
): Promise<LoadedChecks> {
  const failed = runId === null ? await deps.facts.newestRun(companyId) : await deps.facts.run(runId);
  if (failed && failed.companyId !== companyId) throw new Error('checks.load: the run is another company’s');
  const lastGood = await deps.engine.latestRun(companyId);
  return {
    input: {
      ...emptyInput(now),
      isTestCompany: await deps.facts.isTestCompany(companyId),
      newestRun: failed && {
        id: failed.id,
        companyId: failed.companyId,
        createdAt: failed.createdAt,
        status: failed.status,
      },
      lastGoodRun:
        lastGood && lastGood.asOf !== null
          ? { id: lastGood.id, createdAt: lastGood.createdAt, asOf: lastGood.asOf }
          : null,
    },
    ran: FAILED_RUN_RULES,
  };
}

/** After a sync ends, failed or not: the two connection rules only. */
export async function loadAfterSync(
  deps: CheckLoadDeps,
  companyId: string,
  now: string,
): Promise<LoadedChecks> {
  return {
    input: {
      ...emptyInput(now),
      isTestCompany: await deps.facts.isTestCompany(companyId),
      connections: await deps.facts.connections(companyId),
    },
    ran: SYNC_RULES,
  };
}

function emptyInput(now: string): CheckInput {
  return {
    isTestCompany: false,
    now,
    connections: [],
    newestRun: null,
    lastGoodRun: null,
    rows: [],
    latestCompleteMonth: null,
    accountsToConfirm: [],
    details: NO_DETAILS,
  };
}

/** The run's latest finished month: the newest month that carries Income (the engine saves it only for those). */
export function latestCompleteMonth(rows: readonly SavedResult[]): string | null {
  let latest: string | null = null;
  for (const r of rows)
    if (r.metric === 'income' && r.scenario === '' && (latest === null || r.period > latest))
      latest = r.period;
  return latest;
}

// ----- The names and dates behind flagged rows ------------------------------------------------------

type Row = Record<string, unknown>;

const text = (row: Row, field: string): string => {
  const v = row[field];
  if (typeof v !== 'string') throw new Error(`checks.load: ${field} is not text`);
  return v;
};
const textOrNull = (row: Row, field: string): string | null => {
  const v = row[field];
  return typeof v === 'string' ? v : null;
};
const cents = (row: Row, field: string): number => {
  const v = row[field];
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isSafeInteger(n))
    throw new Error(`checks.load: ${field} is not whole cents`);
  return n;
};
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const unique = <T>(xs: readonly T[]) => [...new Set(xs)];
const TXN = 'qb:txn:';
const shortTxn = (id: string) => (id.startsWith(TXN) ? id.slice(TXN.length) : id);

/** The saved P&L line each report row checks (the engine's own pairs, ledger.ts `computeDataChecks`). */
const PNL_LINES: Record<string, { line: PnlLine; metric: string }> = {
  total_income: { line: 'Income', metric: 'income' },
  total_cogs: { line: 'COGS', metric: 'cogs' },
  total_expenses: { line: 'Expenses', metric: 'expenses' },
  total_other_income: { line: 'Other income', metric: 'other_income' },
  total_other_expenses: { line: 'Other expenses', metric: 'other_expenses' },
};

export async function loadDetails(
  engine: EngineReadSource,
  companyId: string,
  runId: string,
  rows: readonly SavedResult[],
): Promise<CheckDetails> {
  const value = (metric: string, period: string) =>
    rows.find((r) => r.metric === metric && r.period === period && r.scenario === '')?.value ?? null;
  const flagged = (prefix: string) => rows.filter((r) => r.metric.startsWith(prefix) && r.period === AS_OF);
  const counted = (metric: string) => (value(metric, AS_OF) ?? 0) > 0;
  const sources = async (metric: string): Promise<string[]> =>
    (await engine.sourcePage(companyId, runId, { metric, period: AS_OF, scenario: '' }, 0, MAX_PAGE_SIZE))
      ?.ids ?? [];
  const fetch = (table: string, column: string, ids: readonly string[]) =>
    engine.sourceRows(companyId, table, column, unique(ids));

  // Account and party names, looked up once.
  const accountName = async (ids: readonly string[]) =>
    new Map((await fetch('qb_accounts', 'id', ids)).map((a) => [text(a, 'id'), text(a, 'name')]));
  const partyName = async (ids: readonly string[]) =>
    new Map((await fetch('counterparties', 'id', ids)).map((p) => [text(p, 'id'), text(p, 'name')]));

  // Possible duplicates: the saved row's sources are the cash lines of both transactions.
  const duplicates: Record<string, DuplicateDetail> = {};
  for (const r of flagged('possible_duplicate:')) {
    const laterKey = r.metric.slice('possible_duplicate:'.length);
    const laterTxn = `${TXN}${laterKey}`;
    const cashLines = await fetch('qb_ledger_lines', 'id', await sources(r.metric));
    const earlierTxn = cashLines.map((l) => text(l, 'txn_id')).find((t) => t !== laterTxn);
    if (earlierTxn === undefined) continue;
    const allLines = await fetch('qb_ledger_lines', 'txn_id', [laterTxn, earlierTxn]);
    const partyId = allLines.map((l) => textOrNull(l, 'counterparty_id')).find((p) => p !== null) ?? null;
    const dateOf = (txn: string) => allLines.find((l) => text(l, 'txn_id') === txn);
    const later = dateOf(laterTxn);
    const earlier = dateOf(earlierTxn);
    if (partyId === null || !later || !earlier) continue;
    const party = (await partyName([partyId])).get(partyId);
    if (party === undefined) continue;
    const laterCash = sum(
      cashLines.filter((l) => text(l, 'txn_id') === laterTxn).map((l) => cents(l, 'amount_cents')),
    );
    duplicates[laterKey] = {
      party,
      direction: laterCash < 0 ? 'out' : 'in',
      earlierTxnId: shortTxn(earlierTxn),
      earlierDate: text(earlier, 'txn_date'),
      laterDate: text(later, 'txn_date'),
    };
  }

  // Possible double refunds: the sources are the refund and the bank lines of the payment.
  const doubleRefunds: Record<string, DoubleRefundDetail> = {};
  for (const r of flagged('possible_double_refund:')) {
    const refundKey = r.metric.slice('possible_double_refund:'.length);
    const ids = await sources(r.metric);
    const [refund] = await fetch(
      'stripe_refunds',
      'id',
      ids.filter((id) => id.startsWith('stripe:refund:')),
    );
    const bankLines = await fetch(
      'qb_ledger_lines',
      'id',
      ids.filter((id) => id.startsWith('qb:line:')),
    );
    const [line] = bankLines;
    if (!refund || !line) continue;
    const account = (await accountName([text(line, 'account_id')])).get(text(line, 'account_id'));
    if (account === undefined) continue;
    doubleRefunds[refundKey] = {
      refundDate: text(refund, 'refund_date'),
      paymentDate: text(line, 'txn_date'),
      bankAccount: account,
    };
  }

  // Data check places: roll-forward breaks by account (the first break's date); tie-outs by report row.
  const dataCheckPlaces: DataCheckPlace[] = [];
  if (counted('rollforward_breaks')) {
    const lines = await fetch('qb_ledger_lines', 'id', await sources('rollforward_breaks'));
    const firstByAccount = new Map<string, string>();
    for (const l of lines) {
      const account = text(l, 'account_id');
      const date = text(l, 'txn_date');
      const seen = firstByAccount.get(account);
      if (seen === undefined || date < seen) firstByAccount.set(account, date);
    }
    const names = await accountName([...firstByAccount.keys()]);
    for (const [accountId, fromDate] of [...firstByAccount].sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    )) {
      const account = names.get(accountId);
      if (account !== undefined) dataCheckPlaces.push({ check: 'rollforward', accountId, account, fromDate });
    }
  }
  if (counted('pnl_tieout_mismatches'))
    for (const t of await fetch('qb_report_totals', 'id', await sources('pnl_tieout_mismatches'))) {
      const pair = PNL_LINES[text(t, 'row_key')];
      const month = text(t, 'month');
      const ours = pair ? value(pair.metric, month) : null;
      // Net income has no line of its own; the line that differs carries the item.
      if (!pair || ours === null) continue;
      dataCheckPlaces.push({
        check: 'pnl',
        month,
        line: pair.line,
        oursCents: ours,
        theirsCents: cents(t, 'amount_cents'),
      });
    }
  if (counted('cash_tieout_mismatches'))
    for (const t of await fetch('qb_report_totals', 'id', await sources('cash_tieout_mismatches'))) {
      const month = text(t, 'month');
      const ours = value('cash_month_end', month);
      if (ours === null) continue;
      dataCheckPlaces.push({ check: 'cash', month, oursCents: ours, theirsCents: cents(t, 'amount_cents') });
    }

  // Currencies left out, from the records behind the two non-USD counts.
  const currencies = [
    ...(counted('non_usd_ledger_lines')
      ? await fetch('qb_ledger_lines', 'id', await sources('non_usd_ledger_lines'))
      : []),
    ...(counted('non_usd_stripe_invoices')
      ? await fetch('stripe_invoices', 'id', await sources('non_usd_stripe_invoices'))
      : []),
  ].map((row) => text(row, 'currency').toUpperCase());

  // The first setup entry: the earliest date among the opening-balance transactions.
  let firstSetupEntryDate: string | null = null;
  if (counted('opening_balance_entries'))
    for (const l of await fetch('qb_ledger_lines', 'txn_id', await sources('opening_balance_entries'))) {
      const date = text(l, 'txn_date');
      if (firstSetupEntryDate === null || date < firstSetupEntryDate) firstSetupEntryDate = date;
    }

  return {
    duplicates,
    doubleRefunds,
    dataCheckPlaces,
    nonUsdCurrencies: unique(currencies).sort(),
    firstSetupEntryDate,
  };
}
