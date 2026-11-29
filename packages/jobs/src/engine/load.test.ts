// S8.1.3 · The input loader, on a pretend database that serves the practice company's cleaned rows.
// It reads only the fields the metric map lists (owner's Q1), and what it reads gives the same numbers
// as the fixture files the golden test uses.
import { CANONICAL_FILES, METRIC_MAP, computeCore, coreResultRows } from '@stratiq/engine';
import { describe, expect, it } from 'vitest';
import { loadEngineInputs, type EngineInputSource } from './load';
import { practiceFile, practiceInputs } from './practice.testing';

const fixture = (file: string) => practiceFile(file) as Record<string, unknown>[] | Record<string, unknown>;

/** What the metric map lets any metric read, per table: the only fields the loader may ask for. */
function allowedByTable(): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const metric of Object.values(METRIC_MAP))
    for (const [table, fields] of Object.entries(metric.inputs))
      for (const f of fields) (out.get(table) ?? out.set(table, new Set()).get(table)!).add(f);
  return out;
}

/** A pretend database: the practice company's files, cut down to the columns asked for. */
function practiceSource(overrides: Partial<EngineInputSource> = {}) {
  const asked: { table: string; columns: readonly string[] }[] = [];
  const company = fixture('company') as Record<string, unknown>;
  const source: EngineInputSource = {
    company: async () => ({
      name: company.name as string,
      isTest: company.is_test_company as boolean,
      coveredFrom: company.covered_from as string,
      dataAsOf: company.data_as_of as string,
    }),
    rows: async (table, columns) => {
      asked.push({ table, columns });
      return (fixture(table) as Record<string, unknown>[]).map((row) =>
        Object.fromEntries(columns.map((c) => [c, row[c]])),
      );
    },
    latestSyncRuns: async () => [
      { source: 'stripe', id: 'sync-2' },
      { source: 'quickbooks', id: 'sync-1' },
    ],
    ...overrides,
  };
  return { source, asked };
}

describe('the engine input loader (S8.1.3)', () => {
  it('asks each table for exactly the fields the metric map lists, and skips tables no metric reads', async () => {
    const { source, asked } = practiceSource();
    await loadEngineInputs(source, 'practice-company');
    const allowed = allowedByTable();
    for (const { table, columns } of asked)
      expect([...columns].sort(), table).toEqual([...(allowed.get(table) ?? [])].sort());
    expect(asked.map((a) => a.table).sort()).toEqual(
      Object.values(CANONICAL_FILES)
        .filter((t) => allowed.has(t))
        .sort(),
    );
  });

  it('gives the same numbers as the fixture files the golden test reads', async () => {
    const { source } = practiceSource();
    const loaded = await loadEngineInputs(source, 'practice-company');
    const fromFiles = practiceInputs();
    const asOf = fromFiles.company.data_as_of;
    expect(loaded!.inputs.company).toEqual(fromFiles.company);
    expect(coreResultRows(computeCore(loaded!.inputs, { asOf }))).toEqual(
      coreResultRows(computeCore(fromFiles, { asOf })),
    );
  });

  it('names the sync runs it read, so a run says which data it used', async () => {
    const { source } = practiceSource();
    expect((await loadEngineInputs(source, 'practice-company'))!.dataVersion).toBe(
      'quickbooks:sync-1,stripe:sync-2',
    );
  });

  it('gives nothing to run on before any data has been loaded', async () => {
    const { source } = practiceSource({
      company: async () => ({ name: 'New Co', isTest: false, coveredFrom: null, dataAsOf: null }),
    });
    expect(await loadEngineInputs(source, 'new-co')).toBeNull();
    const { source: missing } = practiceSource({ company: async () => null });
    expect(await loadEngineInputs(missing, 'no-such-company')).toBeNull();
  });
});
