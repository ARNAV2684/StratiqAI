// A pretend database holding one saved engine run of the practice company, behind the engine's real
// read API (`EngineReadSource`, S8.7). Test-only: not exported from the package index.
//
// The run is the engine's own output on the practice company's canonical rows (the engine matches the
// answer key to the cent: packages/engine golden test). Tests assert literals from
// docs/data/answer-key.csv, never values recomputed here.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { EngineReadSource, EngineRunInfo, SavedResult } from '@stratiq/db/engine-runs';
import {
  CANONICAL_FILES,
  computeCore,
  coreResultRows,
  type CustomInputs,
  type EngineInputs,
  type ResultRow,
} from '@stratiq/engine';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const CANONICAL = join(REPO_ROOT, 'fixtures', 'practice-company', 'canonical');
const file = (name: string): unknown =>
  JSON.parse(readFileSync(join(CANONICAL, `${name}.json`), 'utf8')) as unknown;

export const ENGINE_COMPANY_ID = 'c0000000-0000-4000-8000-00000000000a';
export const ENGINE_OTHER_COMPANY_ID = 'c0000000-0000-4000-8000-00000000000b';
export const ENGINE_NOW = new Date('2026-11-20T09:00:00Z');

/**
 * The practice company's saved what-if, for the scenario tools (S11.1.1) and the eval: nothing grows,
 * no hires, the standard caps. S10 worked this one out by hand (packages/jobs/src/engine/save-what-if.test.ts,
 * "worked out by hand"): the money runs out in September 2027, the 11th forecast month, and the lowest
 * balance is −$964,064.97 in October 2028 (from the last complete month since ADR-0101). The engine draws its line in the run, as every run redraws
 * the latest saved what-if (S10, "Redraw on new numbers").
 */
export const PRACTICE_WHAT_IF: CustomInputs = { revenueRatePpm: 0, costRatePpm: 0, hires: [] };

const cached = new Map<boolean, { rows: ResultRow[]; cleaned: Record<string, Record<string, unknown>[]> }>();

function practiceRun(withWhatIf = false) {
  const hit = cached.get(withWhatIf);
  if (hit) return hit;
  const inputs = { company: file('company') } as Record<string, unknown>;
  for (const [key, name] of Object.entries(CANONICAL_FILES)) inputs[key] = file(name);
  const practice = inputs as unknown as EngineInputs;
  const rows = coreResultRows(
    computeCore(practice, {
      asOf: practice.company.data_as_of,
      ...(withWhatIf ? { custom: PRACTICE_WHAT_IF } : {}),
    }),
  );
  const cleaned: Record<string, Record<string, unknown>[]> = {};
  for (const name of Object.values(CANONICAL_FILES)) cleaned[name] = file(name) as Record<string, unknown>[];
  cached.set(withWhatIf, { rows, cleaned });
  return cached.get(withWhatIf)!;
}

export const ENGINE_RUN: EngineRunInfo = {
  id: 'run-practice-1',
  companyId: ENGINE_COMPANY_ID,
  createdAt: '2026-11-20T02:05:00Z',
  trigger: 'nightly',
  status: 'succeeded',
  asOf: '2026-11-19',
  dataVersion: 'quickbooks:1,stripe:2',
  rulesVersion: '2026.11.29-1',
  assumptionsVersion: 'L13-L14',
  inputHash: 'a'.repeat(64),
  resultCount: 0,
};

export interface PretendSource {
  source: EngineReadSource;
  /** Every company id the source was asked about (to prove the reader never names another). */
  companiesAsked: Set<string>;
}

/**
 * The pretend source. `extraRows` adds saved rows the practice run does not have (for example the
 * parts of a Stripe MRR gap, which is zero for the practice company).
 */
export function pretendEngineSource(
  options: {
    extraRows?: ResultRow[];
    noRun?: boolean;
    whatIf?: boolean;
    /** Changes the saved rows, for a run the practice company does not have (short history, old rules). */
    edit?: (rows: ResultRow[]) => ResultRow[];
  } = {},
): PretendSource {
  const { rows: base, cleaned } = practiceRun(options.whatIf === true);
  const rows = [...(options.edit?.(base) ?? base), ...(options.extraRows ?? [])];
  const companiesAsked = new Set<string>();
  const ours = (companyId: string, runId?: string) =>
    companyId === ENGINE_COMPANY_ID && (runId === undefined || runId === ENGINE_RUN.id) && !options.noRun;
  const source: EngineReadSource = {
    async latestRun(companyId) {
      companiesAsked.add(companyId);
      if (!ours(companyId)) return null;
      return {
        ...ENGINE_RUN,
        resultCount: rows.length,
        ...(options.whatIf ? { assumptionsVersion: 'L13-L14+custom.v1' } : {}),
      };
    },
    async results(companyId, runId, filter) {
      companiesAsked.add(companyId);
      if (!ours(companyId, runId)) return [];
      return rows
        .filter((r) => filter.metric === undefined || r.metric === filter.metric)
        .filter((r) => filter.metricPrefix === undefined || r.metric.startsWith(filter.metricPrefix))
        .filter((r) => filter.period === undefined || r.period === filter.period)
        .filter((r) => filter.scenario === undefined || r.scenario === filter.scenario)
        .map(({ metric, period, scenario, value, unit, label }): SavedResult => ({
          metric,
          period,
          scenario,
          value,
          unit,
          label,
        }));
    },
    async sourcePage(companyId, runId, key, offset, limit) {
      companiesAsked.add(companyId);
      const r = rows.find(
        (x) => x.metric === key.metric && x.period === key.period && x.scenario === key.scenario,
      );
      if (!ours(companyId, runId) || !r || r.sources.length === 0) return null;
      return { total: r.sources.length, ids: r.sources.slice(offset, offset + limit) };
    },
    async sourceRows(companyId, table, column, ids) {
      companiesAsked.add(companyId);
      if (!ours(companyId)) return [];
      return (cleaned[table] ?? []).filter((row) => ids.includes(row[column] as string));
    },
    async runSourceIds(companyId, runId) {
      companiesAsked.add(companyId);
      if (!ours(companyId, runId)) return [];
      return rows.flatMap((r) => r.sources);
    },
  };
  return { source, companiesAsked };
}
