// S9 chunk E · the rows behind a number (S9.3.4). Arnav's seams, 30 Nov 2026: "The rows add up to the number"
// (the rows behind a figure are exactly its saved sources; the parent numbers match the run) and "Only your own
// company's rows". The drill runs the read API's own `drillDown`, on the practice rows or on a company's run.
import type { EngineReadSource, EngineRunInfo, SavedResult } from '@stratiq/db/engine-runs';
import { PRACTICE_SOURCES } from '@stratiq/mock-run/practice-sources';
import { describe, expect, it } from 'vitest';
import { PRACTICE_CO_ID } from './company-run';
import { companyDrill, drillTarget, practiceDrill, practiceDrillView } from './drill';

const key = (metric: string, period: string, scenario = '') => ({ metric, period, scenario });

describe('the rows behind a practice number', () => {
  it('a vendor’s October spending opens its saved figure and exactly its saved source rows', async () => {
    const d = await practiceDrill(key('expense_by_vendor:qb:vendor:207', '2026-10'), { pageSize: 1000 });
    expect(d.result?.value).toBe(864_800);
    const ids = PRACTICE_SOURCES['expense_by_vendor:qb:vendor:207|2026-10|'];
    expect(d.sources.total).toBe(ids?.length);
    expect(d.sources.rows.map((r) => r.id)).toEqual(ids);
    expect(d.sources.rows.every((r) => r.rows.length > 0 && r.table === 'qb_ledger_lines')).toBe(true);
  });

  it('Net income opens with the numbers it is worked out from, as saved (its own rows are theirs)', async () => {
    const d = await practiceDrill(key('net_income', '2026-10'));
    expect(d.parents.map((p) => [p.metric, p.value])).toEqual(
      expect.arrayContaining([
        ['cogs', 212_634],
        ['expenses', 8_934_575],
      ]),
    );
  });

  it('pages one at a time', async () => {
    const all = PRACTICE_SOURCES['net_cash_burn|2026-10|'] ?? [];
    expect(all.length).toBe(19);
    const first = await practiceDrill(key('net_cash_burn', '2026-10'), { page: 0, pageSize: 10 });
    const second = await practiceDrill(key('net_cash_burn', '2026-10'), { page: 1, pageSize: 10 });
    expect(first.sources.rows.map((r) => r.id)).toEqual(all.slice(0, 10));
    expect(second.sources.rows.map((r) => r.id)).toEqual(all.slice(10));
    expect(second.sources.total).toBe(19);
  });

  it('the view names each row’s vendor: Northgate Contracting, from the books', async () => {
    const v = await practiceDrillView(key('expense_by_vendor:qb:vendor:207', '2026-10'));
    expect(v.rows.length).toBeGreaterThan(0);
    expect(v.rows.every((r) => r.who === 'Northgate Contracting' && r.source === 'QuickBooks')).toBe(true);
  });

  it('a number the run doesn’t have opens nothing', async () => {
    const d = await practiceDrill(key('mrr', '2019-01'));
    expect(d.result).toBeNull();
    expect(d.sources.rows).toEqual([]);
  });
});

// A pretend database holding two companies' runs. It answers only for the company it is asked about, as the
// database's policies do for the signed-in person's own client.
function twoCompanies() {
  const asked: string[] = [];
  const run = (companyId: string, id: string): EngineRunInfo => ({
    id,
    companyId,
    createdAt: '2026-11-30T02:00:00Z',
    trigger: 'nightly',
    status: 'succeeded',
    asOf: '2026-11-29',
    dataVersion: '',
    rulesVersion: '',
    assumptionsVersion: '',
    inputHash: null,
    resultCount: 1,
  });
  const runs: Record<string, EngineRunInfo> = { A: run('A', 'run-a'), B: run('B', 'run-b') };
  const mrr = (value: number): SavedResult => ({
    metric: 'mrr',
    period: '2026-10',
    scenario: '',
    value,
    unit: 'cents',
    label: '',
  });
  const results: Record<string, SavedResult[]> = { 'run-a': [mrr(100)], 'run-b': [mrr(999)] };
  const source: EngineReadSource = {
    async latestRun(companyId) {
      asked.push(`latestRun ${companyId}`);
      return runs[companyId] ?? null;
    },
    async results(companyId, runId) {
      asked.push(`results ${companyId} ${runId}`);
      return runs[companyId]?.id === runId ? (results[runId] ?? []) : [];
    },
    async sourcePage(companyId, runId) {
      asked.push(`sourcePage ${companyId} ${runId}`);
      return runs[companyId]?.id === runId ? { total: 1, ids: [`stripe:il:${companyId}`] } : null;
    },
    async sourceRows(companyId, table, column, ids) {
      asked.push(`sourceRows ${companyId} ${table}`);
      return ids.map((id) => ({ [column]: id, company_id: companyId }));
    },
    async runSourceIds() {
      return [];
    },
  };
  return { source, asked };
}

describe('only your own company’s rows', () => {
  it('reads the signed-in company’s latest run, and asks the database about that company only', async () => {
    const db = twoCompanies();
    const d = await companyDrill(db.source, 'A', key('mrr', '2026-10'));
    expect(d?.result?.value).toBe(100);
    expect(d?.sources.rows.flatMap((r) => r.rows).every((row) => row.company_id === 'A')).toBe(true);
    expect(db.asked.every((a) => !a.includes(' B'))).toBe(true);
  });

  it('a company with no saved run gets nothing', async () => {
    expect(await companyDrill(twoCompanies().source, 'C', key('mrr', '2026-10'))).toBeNull();
  });

  it('who a request reads for: the tour reads the practice rows; anyone else must be a signed-in member', () => {
    expect(drillTarget({ practice: true }, null)).toEqual({ kind: 'practice' });
    expect(drillTarget({ practice: false }, null)).toEqual({ kind: 'refused', status: 401 });
    expect(drillTarget({ practice: false }, { companyId: null })).toEqual({ kind: 'refused', status: 403 });
    expect(drillTarget({ practice: false }, { companyId: 'A' })).toEqual({ kind: 'company', companyId: 'A' });
    expect(drillTarget({ practice: false }, { companyId: PRACTICE_CO_ID })).toEqual({ kind: 'practice' });
  });
});
