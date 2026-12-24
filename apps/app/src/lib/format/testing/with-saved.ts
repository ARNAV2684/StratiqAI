/**
 * Tests only: the practice run with some as-of figures changed. Keys are `metric` or `metric|scenario`; null
 * takes the figure out of the run.
 */
import { AS_OF, practiceRun, type ResultRow, type SavedRun, type Scenario } from '@stratiq/mock-run';

export function withSaved(changes: Record<string, number | null>, run: SavedRun = practiceRun): SavedRun {
  const keyOf = (r: ResultRow) => (r.scenario ? `${r.metric}|${r.scenario}` : r.metric);
  const added = Object.entries(changes).flatMap(([key, value]): ResultRow[] => {
    if (value === null) return [];
    const [metric = '', scenario = ''] = key.split('|');
    const was = run.results.find((r) => r.period === AS_OF && keyOf(r) === key);
    return [
      {
        ...(was ?? run.results[0]!),
        metric,
        period: AS_OF,
        scenario: scenario as Scenario,
        value,
        unit: was && was.unit !== 'unavailable' ? was.unit : metric.endsWith('_month') ? 'yyyymm' : 'count',
      },
    ];
  });
  return {
    ...run,
    results: [...run.results.filter((r) => r.period !== AS_OF || !(keyOf(r) in changes)), ...added],
  };
}
