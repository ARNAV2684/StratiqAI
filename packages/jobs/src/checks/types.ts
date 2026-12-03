/**
 * S13 chunk C · The shapes the checks read and write (docs/engine/checks.md).
 *
 * A check reads a saved engine run (and each connection's sync status) and returns findings. It never
 * changes a number and works nothing out a founder sees, apart from comparing a saved figure with a
 * threshold on the catalogue's page (rule 6). Loading the input from the database and keeping the
 * findings as "Action required" items is chunk D's.
 */
import type { RunAttempt, SavedResult } from '@stratiq/db/engine-runs';

export type Source = 'stripe' | 'quickbooks';

/** Each connection's status and its syncs (`connections`, `sync_runs`), as the job reads them. */
export interface ConnectionState {
  source: Source;
  /** `connections.status`. `error`: the access stopped working (the sync marks it). */
  status: 'pending' | 'connected' | 'error' | 'disconnected';
  connectedAt: string | null;
  /** When the last sync that succeeded finished, or null. */
  lastGoodSyncAt: string | null;
  /** Whether the newest finished sync failed. */
  lastSyncFailed: boolean;
}

/** The newest run whatever its status, as the any-status read returns it (S9.5.1). */
export type RunStamp = RunAttempt;

/** A look-alike pair, from the books by the saved row's source IDs (rules.md §8). */
export interface DuplicateDetail {
  party: string;
  /** Money out (a payment to the party) or in (a payment from it). */
  direction: 'in' | 'out';
  earlierTxnId: string;
  earlierDate: string;
  laterDate: string;
}

/** A Stripe refund and the bank payment that seems to repeat it (rules.md §14). */
export interface DoubleRefundDetail {
  refundDate: string;
  paymentDate: string;
  bankAccount: string;
}

/** One place a data check found a gap (rules.md §13), from the check's source rows. */
export type DataCheckPlace =
  | { check: 'rollforward'; accountId: string; account: string; fromDate: string }
  | { check: 'pnl'; month: string; line: PnlLine; oursCents: number; theirsCents: number }
  | { check: 'cash'; month: string; oursCents: number; theirsCents: number };

export type PnlLine = 'Income' | 'COGS' | 'Expenses' | 'Other income' | 'Other expenses';

/** Names and dates behind flagged rows: facts from the books, never figures the checks work out. */
export interface CheckDetails {
  /** By the later transaction's ID, as the saved row `possible_duplicate:<id>` files it. */
  duplicates: Readonly<Record<string, DuplicateDetail>>;
  /** By the Stripe refund's ID, as `possible_double_refund:<id>` files it. */
  doubleRefunds: Readonly<Record<string, DoubleRefundDetail>>;
  dataCheckPlaces: readonly DataCheckPlace[];
  /** The currencies of the records left out (`EUR`), for the non-USD message. */
  nonUsdCurrencies: readonly string[];
  /** The date of the first setup entry, or null. */
  firstSetupEntryDate: string | null;
}

export interface CheckInput {
  /** A test company (the practice company) counts Stripe's test-mode records, so it never gets that item. */
  isTestCompany: boolean;
  /** When the checks run. The job passes it in; a check never reads the clock. */
  now: string;
  connections: readonly ConnectionState[];
  /** The company's newest run, whatever its status. */
  newestRun: RunStamp | null;
  /** The latest run that succeeded: the one every number comes from. */
  lastGoodRun: { id: string; createdAt: string; asOf: string } | null;
  /** Every saved row of the latest good run (empty with none). */
  rows: readonly SavedResult[];
  /** The run's latest finished month (`YYYY-MM`), or null. */
  latestCompleteMonth: string | null;
  /** QuickBooks accounts waiting for the founder to say whether they are bank accounts. */
  accountsToConfirm: readonly { id: string; name: string }[];
  details: CheckDetails;
}

export type Priority = 'high' | 'medium' | 'low' | 'good_news';

/** What "View records" opens: a page, or the records behind a saved number (the drill-down). */
export type View =
  | { kind: 'page'; page: 'connections' | 'cash' | 'revenue' | 'forecast' }
  | { kind: 'records'; metric: string; period: string; scenario: string };

export interface Finding {
  rule: string;
  /** The rule's version (checks.md: every rule starts at 1). */
  ruleVersion: number;
  priority: Priority;
  /** The "same problem" key: while an item with this key is open or dismissed, no second one is raised. */
  key: string;
  title: string;
  message: string;
  fix: string;
  view: View;
  /** High and Medium go in the morning email; Low never; good news at most one (chunk E picks). */
  inEmail: boolean;
}
