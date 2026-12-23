/**
 * "Reading your books" (S4.2.6, S4.6.1), worked out from what the jobs really saved: the connections,
 * their sync runs and the engine's runs. Pure, so every state has a test.
 *
 * The first look opens only on a run saved after every connected source was read in full. A run made
 * after QuickBooks finished but before Stripe did would miss MRR.
 */
import type { ConnectSource } from './connect-outcome';

export type LineState = 'done' | 'loading' | 'waiting';
export interface ReadingLine {
  label: string;
  state: LineState;
  /** Records read so far, when the sync has said so. */
  count: number | null;
}
export interface SourceReading {
  source: ConnectSource;
  name: string;
  lines: ReadingLine[];
}

export interface ReadingView {
  /** `reconnect`: the source stopped letting us read, so its step has to be done again. */
  state: 'reading' | 'working-out' | 'done' | 'failed' | 'reconnect';
  sources: SourceReading[];
  /** What went wrong, in plain words. */
  problem: string | null;
  /** What "Try again" (or connecting again) is about. */
  about: ConnectSource | 'numbers' | null;
}

export interface SyncFacts {
  status: string;
  counts: unknown;
  finished_at: string | null;
}

export interface SourceFacts {
  /** The `connections` row's status, or null without a row. */
  connection: string | null;
  /** The newest sync, whatever its status. */
  latest: SyncFacts | null;
  /** When the first full read since connecting finished. */
  firstReadAt: string | null;
  /** When it was connected, or the last "Try again" if later. */
  askedAt: string;
}

export interface ReadingFacts {
  quickbooks: SourceFacts;
  /** Null when Stripe was skipped. */
  stripe: SourceFacts | null;
  /** The newest engine run that worked, and the newest one that failed. */
  goodRunAt: string | null;
  failedRunAt: string | null;
  /** The last "Try again" on the numbers, or the start. */
  askedAt: string;
  nowMs: number;
}

/** A sync that hasn't begun this long after it was asked for isn't going to. */
export const NOT_STARTED_MS = 3 * 60_000;
/** The engine gathers requests for two minutes, then works for about one. */
export const NUMBERS_LATE_MS = 10 * 60_000;

/** What each line on the screen covers, in the order the first load reads it. */
const LINES: Record<ConnectSource, readonly (readonly [string, readonly string[]])[]> = {
  quickbooks: [
    ['Accounts, customers and vendors', ['Account', 'Customer', 'Vendor', 'Class', 'Department']],
    [
      'Bills, invoices and payments',
      [
        'Invoice',
        'Payment',
        'SalesReceipt',
        'CreditMemo',
        'RefundReceipt',
        'Bill',
        'BillPayment',
        'Purchase',
        'Deposit',
        'Transfer',
        'JournalEntry',
        'VendorCredit',
      ],
    ],
    [
      'Ledger, profit and loss, balance sheet',
      ['report:GeneralLedger', 'report:ProfitAndLoss', 'report:BalanceSheet'],
    ],
  ],
  stripe: [
    ['Customers and plans', ['customer', 'product', 'price', 'coupon']],
    ['Subscriptions', ['subscription']],
    ['Invoices', ['invoice']],
    ['Payments and payouts', ['charge', 'refund', 'payout', 'balance_transaction', 'dispute', 'credit_note']],
  ],
};
const NAMES: Record<ConnectSource, string> = { quickbooks: 'QuickBooks', stripe: 'Stripe' };

function linesOf(source: ConnectSource, facts: SourceFacts): ReadingLine[] {
  const saved = facts.latest?.counts;
  const counts = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  const finished = facts.firstReadAt !== null;
  const running = facts.latest?.status === 'running';
  const read = LINES[source].map(([label, keys]) => {
    const seen = keys.map((k) => counts[k]).filter((n): n is number => typeof n === 'number');
    return { label, count: seen.length > 0 ? seen.reduce((sum, n) => sum + n, 0) : null };
  });
  // The first load reads in this order, so the last line with a count is the one being read.
  const at = Math.max(
    0,
    read.findLastIndex((l) => l.count !== null),
  );
  return read.map((l, i) => ({
    ...l,
    state: finished || i < at ? 'done' : i === at && running ? 'loading' : 'waiting',
  }));
}

const later = (a: string, b: string) => (Date.parse(a) >= Date.parse(b) ? a : b);

/** Why one source isn't being read, or null when it is (or has been). */
function sourceProblem(source: ConnectSource, facts: SourceFacts, nowMs: number): string | null {
  if (facts.firstReadAt) return null;
  const { latest } = facts;
  // A failure from before the last "Try again" is old news.
  const failed =
    latest?.status === 'failed' &&
    latest.finished_at !== null &&
    Date.parse(latest.finished_at) >= Date.parse(facts.askedAt);
  if (failed)
    return `Nova couldn’t finish reading ${NAMES[source]}. Nothing you’ve done is lost: trying again carries on from where it stopped.`;
  if (latest?.status !== 'running' && nowMs - Date.parse(facts.askedAt) > NOT_STARTED_MS)
    return `Reading ${NAMES[source]} hasn’t started. Try again.`;
  return null;
}

export function readingView(facts: ReadingFacts): ReadingView {
  const connected: [ConnectSource, SourceFacts][] = [
    ['quickbooks', facts.quickbooks],
    ...(facts.stripe ? [['stripe', facts.stripe] as [ConnectSource, SourceFacts]] : []),
  ];
  const view = {
    sources: connected.map(([source, f]) => ({ source, name: NAMES[source], lines: linesOf(source, f) })),
    problem: null,
    about: null,
  };

  for (const [source, f] of connected)
    if (f.connection !== 'connected')
      return {
        ...view,
        state: 'reconnect',
        problem: `${NAMES[source]} stopped letting Nova read it. Connect it again to carry on.`,
        about: source,
      };
  for (const [source, f] of connected) {
    const problem = sourceProblem(source, f, facts.nowMs);
    if (problem) return { ...view, state: 'failed', problem, about: source };
  }

  let readAt: string | null = null;
  for (const [, f] of connected) {
    if (!f.firstReadAt) return { ...view, state: 'reading' };
    readAt = readAt ? later(readAt, f.firstReadAt) : f.firstReadAt;
  }
  if (facts.goodRunAt && Date.parse(facts.goodRunAt) >= Date.parse(readAt!))
    return { ...view, state: 'done' };

  const since = later(readAt!, facts.askedAt);
  if (facts.failedRunAt && Date.parse(facts.failedRunAt) >= Date.parse(since))
    return {
      ...view,
      state: 'failed',
      problem: 'Nova read your books but couldn’t finish working out your numbers. Try again.',
      about: 'numbers',
    };
  if (facts.nowMs - Date.parse(since) > NUMBERS_LATE_MS)
    return {
      ...view,
      state: 'failed',
      problem:
        'Your numbers are taking longer than they should. Try again. If your QuickBooks is brand new and still empty, there’s nothing to work out yet: tell your StratiqAI contact.',
      about: 'numbers',
    };
  return { ...view, state: 'working-out' };
}

/** What a view means for the saved step (`onboarding_progress.first_sync_status`). */
export const savedStatusOf = (state: ReadingView['state']): 'running' | 'done' | 'failed' =>
  state === 'done' ? 'done' : state === 'failed' || state === 'reconnect' ? 'failed' : 'running';
