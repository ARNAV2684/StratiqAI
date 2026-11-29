/**
 * Read-only lookups over a saved run. They find rows; they never add, subtract, multiply or divide.
 */
import type { ResultRow, SavedRun, Scenario } from './contract';

/** The one row for a metric, period and scenario, or undefined when the run has none. */
export function findResult(
  run: SavedRun,
  metric: string,
  period: string,
  scenario: Scenario = '',
): ResultRow | undefined {
  return run.results.find((r) => r.metric === metric && r.period === period && r.scenario === scenario);
}

/** Every monthly row of a metric for one scenario, oldest month first (the `as-of` row is left out). */
export function seriesOf(run: SavedRun, metric: string, scenario: Scenario = ''): ResultRow[] {
  return run.results
    .filter((r) => r.metric === metric && r.scenario === scenario && r.period !== 'as-of')
    .sort((a, b) => a.period.localeCompare(b.period));
}

/** The keyed rows of a family (`expense_by_vendor:…`) for one period: the key (an ID), its name and the row. */
export function keyedResults(
  run: SavedRun,
  family: string,
  period: string,
  scenario: Scenario = '',
): { key: string; label: string; row: ResultRow }[] {
  const prefix = `${family}:`;
  return run.results
    .filter((r) => r.metric.startsWith(prefix) && r.period === period && r.scenario === scenario)
    .map((row) => ({ key: row.metric.slice(prefix.length), label: row.label, row }));
}
