/**
 * What a payee was paid in each month up to `to`, for the small bars on Command Center (the redesign, step 4).
 * Each is a saved `expense_by_vendor` row, found by the payee's name; a month with none is null. A lookup (rule 6).
 */
import type { SavedRun } from '@stratiq/mock-run';
import { monthsBetween, previousMonth } from '@/lib/shell/date-range';

export interface PaidMonth {
  month: string;
  cents: number | null;
}

/** The `count` months ending with `to` ('YYYY-MM'), oldest first. */
export function lastMonths(to: string, count: number): string[] {
  let from = to;
  for (let i = 1; i < count; i++) from = previousMonth(from);
  return monthsBetween(from, to);
}

export function vendorMonths(run: SavedRun, name: string, to: string, count = 6): PaidMonth[] {
  const key = run.results.find((r) => r.metric.startsWith('expense_by_vendor:') && r.label === name)?.metric;
  const paid = new Map(
    run.results.filter((r) => r.metric === key && r.scenario === '').map((r) => [r.period, r.value]),
  );
  return lastMonths(to, count).map((month) => ({ month, cents: paid.get(month) ?? null }));
}
