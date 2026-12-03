/** Test helper (S13 chunk D): an in-memory read API, the practice company's real run, and stand-in facts. */
import { vi } from 'vitest';
import { CANONICAL_FILES, computeCore, coreResultRows, type ResultRow } from '@stratiq/engine';
import type { EngineReadSource, EngineRunInfo } from '@stratiq/db/engine-runs';
import { practiceInputs } from '../engine/practice.testing';
import type { ActionItemStore } from './job';
import type { CheckFacts, RunRecord } from './load';
import type { ItemChanges, ListedItem } from './reconcile';

export const COMPANY = 'company-1';
export const RUN = 'run-good';
export const NOW = '2026-11-20T06:00:00Z';

/** An in-memory read API over saved rows (with their sources) and cleaned tables, as the database serves them. */
export function memorySource(
  results: readonly ResultRow[],
  tables: Record<string, readonly Record<string, unknown>[]>,
) {
  const info: EngineRunInfo = {
    id: RUN,
    companyId: COMPANY,
    createdAt: '2026-11-20T05:00:00Z',
    trigger: 'nightly',
    status: 'succeeded',
    asOf: '2026-11-19',
    dataVersion: 'd',
    rulesVersion: 'r',
    assumptionsVersion: 'a',
    inputHash: null,
    resultCount: results.length,
  };
  const latestRun = vi.fn(async () => info);
  const source: EngineReadSource = {
    latestRun,
    async results() {
      return results.map(({ metric, period, scenario, value, unit, label }) => ({
        metric,
        period,
        scenario,
        value,
        unit,
        label,
      }));
    },
    async sourcePage(_c, _r, key, offset, limit) {
      const r = results.find(
        (x) => x.metric === key.metric && x.period === key.period && x.scenario === key.scenario,
      );
      return r && r.sources.length
        ? { total: r.sources.length, ids: r.sources.slice(offset, offset + limit) }
        : null;
    },
    async sourceRows(_c, table, column, ids) {
      return (tables[table] ?? []).filter((row) => ids.includes(row[column] as string));
    },
    async runSourceIds() {
      return results.flatMap((r) => r.sources);
    },
  };
  return { source, latestRun };
}

/** The practice company's real engine run (as-of 19 Nov 2026) and its cleaned tables. */
export function practiceSource() {
  const inputs = practiceInputs();
  const results = coreResultRows(computeCore(inputs, { asOf: inputs.company.data_as_of }));
  const tables: Record<string, Record<string, unknown>[]> = {};
  for (const [key, file] of Object.entries(CANONICAL_FILES))
    tables[file] = (inputs as unknown as Record<string, Record<string, unknown>[]>)[key]!;
  return { results, ...memorySource(results, tables) };
}

export function facts(over: Partial<CheckFacts> = {}): CheckFacts {
  const goodRun: RunRecord = {
    id: RUN,
    companyId: COMPANY,
    createdAt: '2026-11-20T05:00:00Z',
    status: 'succeeded',
    asOf: '2026-11-19',
  };
  return {
    isTestCompany: async () => true,
    connections: async () => [
      {
        source: 'stripe',
        status: 'connected',
        connectedAt: '2026-01-01T00:00:00Z',
        lastGoodSyncAt: '2026-11-20T04:00:00Z',
        lastSyncFailed: false,
      },
    ],
    run: async (id) => (id === RUN ? goodRun : null),
    syncCompany: async () => null,
    newestRun: async () => null,
    accountsToConfirm: async () => [],
    ...over,
  };
}

/** An in-memory list, as `action_items` keeps it: every item ever, with its status. */
export function memoryStore(items: ListedItem[] = []) {
  let next = 1;
  const applied: ItemChanges[] = [];
  const store: ActionItemStore = {
    async liveItems() {
      return items.filter((i) => i.status !== 'resolved').map((i) => ({ ...i }));
    },
    async apply(_companyId, changes) {
      applied.push(changes);
      for (const f of changes.open)
        items.push({ id: `item-${next++}`, rule: f.rule, key: f.key, status: 'open' });
      for (const id of changes.resolve) {
        const item = items.find((i) => i.id === id);
        if (item) item.status = 'resolved';
      }
    },
  };
  return { store, items, applied };
}
