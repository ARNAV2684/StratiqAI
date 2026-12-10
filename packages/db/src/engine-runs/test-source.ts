/**
 * A pretend database holding one made-up saved run, for the read API's tests (S8.8.2, S8.8.3). Only the
 * tests import it.
 */
import type { Unit } from '@stratiq/engine';
import type { EngineReadSource, EngineRunInfo } from './read';

export const TEST_COMPANY = 'c0000000-0000-4000-8000-00000000000a';

export const TEST_RUN: EngineRunInfo = {
  id: 'run-1',
  companyId: TEST_COMPANY,
  createdAt: '2026-11-02T02:05:00Z',
  trigger: 'nightly',
  status: 'succeeded',
  asOf: '2026-11-01',
  dataVersion: 'quickbooks:1,stripe:1',
  rulesVersion: '2026.11.29-1',
  assumptionsVersion: 'L13-L14',
  inputHash: null,
  resultCount: 0,
};

export interface TestRow {
  metric: string;
  period: string;
  scenario?: string;
  value: number | null;
  unit?: Unit;
  sources?: string[];
}

/** The source behind `rows`; `cleaned` holds the cleaned rows by table. Records each company it is asked about. */
export function testSource(
  rows: readonly TestRow[],
  cleaned: Record<string, Record<string, unknown>[]> = {},
  run: EngineRunInfo = TEST_RUN,
) {
  const companiesAsked = new Set<string>();
  const ours = (companyId: string, runId: string) => companyId === run.companyId && runId === run.id;
  const same = (r: TestRow, k: { metric: string; period: string; scenario: string }) =>
    r.metric === k.metric && r.period === k.period && (r.scenario ?? '') === k.scenario;
  const source: EngineReadSource = {
    async latestRun(companyId) {
      companiesAsked.add(companyId);
      return companyId === run.companyId ? run : null;
    },
    async results(companyId, runId, filter) {
      companiesAsked.add(companyId);
      if (!ours(companyId, runId)) return [];
      return rows
        .filter((r) => filter.metric === undefined || r.metric === filter.metric)
        .filter((r) => filter.metrics === undefined || filter.metrics.includes(r.metric))
        .filter((r) => filter.metricPrefix === undefined || r.metric.startsWith(filter.metricPrefix))
        .filter((r) => filter.period === undefined || r.period === filter.period)
        .filter((r) => filter.scenario === undefined || (r.scenario ?? '') === filter.scenario)
        .map((r) => ({
          metric: r.metric,
          period: r.period,
          scenario: r.scenario ?? '',
          value: r.value,
          unit: r.value === null ? ('unavailable' as const) : (r.unit ?? ('cents' as const)),
          label: '',
        }));
    },
    async sourcePage(companyId, runId, key, offset, limit) {
      companiesAsked.add(companyId);
      const r = rows.find((x) => same(x, key));
      if (!ours(companyId, runId) || !r?.sources?.length) return null;
      return { total: r.sources.length, ids: r.sources.slice(offset, offset + limit) };
    },
    async sourceRows(companyId, table, column, ids) {
      companiesAsked.add(companyId);
      return (cleaned[table] ?? []).filter((row) => ids.includes(row[column] as string));
    },
    async runSourceIds(companyId, runId) {
      companiesAsked.add(companyId);
      return ours(companyId, runId) ? rows.flatMap((r) => r.sources ?? []) : [];
    },
    async sourcesOfMetrics(companyId, runId, metrics) {
      companiesAsked.add(companyId);
      if (!ours(companyId, runId)) return [];
      return rows
        .filter((r) => metrics.includes(r.metric) && r.sources?.length)
        .map((r) => ({
          key: { metric: r.metric, period: r.period, scenario: r.scenario ?? '' },
          ids: r.sources ?? [],
        }));
    },
  };
  return { source, companiesAsked };
}
