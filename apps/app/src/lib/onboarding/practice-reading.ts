/**
 * "Reading your books" with practice connections (S4.2.6, S4.6.1). Pure, so it has unit tests.
 *
 * Until S6 (Stripe) and S7 (QuickBooks) make the connections real, there are no books to read. The
 * practice first load takes PRACTICE_READ_SECONDS and counts up to the practice company's own
 * reading counts (the practice run's facts, as every figure in onboarding is until S9), so every
 * state of the screen can be seen. It is worked out from when the load started, so it needs no job
 * runner and behaves the same locally and in CI. S6 and S7 replace it with the first-load jobs,
 * which write the same `reading` counts as they go.
 */
import type { ReadingFact } from '@stratiq/mock-run';

export const PRACTICE_READ_SECONDS = 12;

export type LineState = 'waiting' | 'loading' | 'done';
export interface SourceLine {
  label: string;
  state: LineState;
}

export interface ReadingState {
  reading: ReadingFact;
  done: boolean;
  /** 0 to 1. */
  fraction: number;
  quickbooks: SourceLine[];
  /** Null when Stripe was skipped. */
  stripe: SourceLine[] | null;
}

const lines = (labels: string[], fraction: number, from: number, to: number): SourceLine[] =>
  labels.map((label, i) => {
    const start = from + ((to - from) * i) / labels.length;
    const end = from + ((to - from) * (i + 1)) / labels.length;
    return { label, state: fraction >= end ? 'done' : fraction >= start ? 'loading' : 'waiting' };
  });

/** Where the practice first load is at `now`, for a load that started at `startedAt`. */
export function practiceReading(
  target: ReadingFact,
  startedAt: Date,
  now: Date,
  options: { stripe: boolean },
): ReadingState {
  const elapsed = (now.getTime() - startedAt.getTime()) / 1000;
  const fraction = Math.min(1, Math.max(0, elapsed / PRACTICE_READ_SECONDS));
  const part = (n: number) => Math.round(n * fraction);
  // Invoices and customers come from Stripe; with Stripe skipped there are none to count.
  const reading: ReadingFact = {
    invoices_read: options.stripe ? part(target.invoices_read) : 0,
    customers_found: options.stripe ? part(target.customers_found) : 0,
    accounts_mapped: part(target.accounts_mapped),
    ledger_lines: part(target.ledger_lines),
    months_loaded: part(target.months_loaded),
    checks_passed: part(target.checks_passed),
  };
  return {
    reading,
    done: fraction >= 1,
    fraction,
    quickbooks: lines(
      ['Accounts', 'Transactions', '24 months of history'],
      fraction,
      0,
      options.stripe ? 0.6 : 1,
    ),
    stripe: options.stripe ? lines(['Customers', 'Subscriptions', 'Invoices'], fraction, 0.6, 1) : null,
  };
}

/** Minutes from the invite (the company's creation) to the first numbers (S4.6.3). */
export function minutesToFirstNumbers(invitedAt: string, firstNumbersAt: string | null): number | null {
  if (!firstNumbersAt) return null;
  const minutes = (new Date(firstNumbersAt).getTime() - new Date(invitedAt).getTime()) / 60_000;
  return minutes >= 0 ? Math.round(minutes) : null;
}
