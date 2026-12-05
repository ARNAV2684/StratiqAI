// S10.1.1, S10.1.2 · What the store and the code must agree on (S10 chunk B, Arnav's rule 5, 30 Nov 2026:
// "All five below"). The database itself is tested in CI (pgTAP 0018); these tests hold the TypeScript
// lists to the migration and to the engine, so neither can drift without a red test.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_FILES, computeCore, coreResultRows, type EngineInputs } from '@stratiq/engine';
import { describe, expect, it } from 'vitest';
import { ASSUMPTION_INPUTS, CUSTOM_RESULT_METRICS, DECISION_KINDS, isCustomResultMetric } from './index';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

const MIGRATIONS = join(ROOT, 'supabase', 'migrations');
const migrationFile = readdirSync(MIGRATIONS).find((f) => f.endsWith('_assumptions_and_decisions.sql'));
const migration = migrationFile
  ? readFileSync(join(MIGRATIONS, migrationFile), 'utf8').replace(/\r\n/g, '\n')
  : '';

/** The quoted names in the SQL between `start` and the next `)`. */
function quotedList(start: string, sql = migration): string[] {
  const at = sql.indexOf(start);
  if (at < 0) return [];
  const body = sql.slice(at + start.length, sql.indexOf(')', at + start.length));
  return [...body.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
}

/** The latest migration that sets the what-if constraint (ADR-0101 replaced the first one on 5 Dec 2026). */
const customConstraint = readdirSync(MIGRATIONS)
  .sort()
  .map((f) => readFileSync(join(MIGRATIONS, f), 'utf8').replace(/\r\n/g, '\n'))
  .filter((sql) => sql.includes('add constraint engine_results_custom_forecast_only'))
  .at(-1)!;

const FIXTURES = join(ROOT, 'fixtures', 'practice-company', 'canonical');
const file = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as unknown;

describe('the what-if and decisions store', () => {
  it('has its migration', () => {
    expect(migrationFile).toBeDefined();
  });

  it('lets a saved what-if line hold exactly the listed forecast numbers, as the database does', () => {
    const inDatabase = quotedList("scenario <> 'custom'\n  or metric in (", customConstraint);
    expect([...inDatabase].sort()).toEqual([...CUSTOM_RESULT_METRICS].sort());
  });

  it('covers every forecast number the engine saves for Base (the practice company)', () => {
    const inputs: Record<string, unknown> = { company: file('company') };
    for (const [key, name] of Object.entries(CANONICAL_FILES)) inputs[key] = file(name);
    const practice = inputs as unknown as EngineInputs;
    const base = coreResultRows(computeCore(practice, { asOf: practice.company.data_as_of })).filter(
      (r) => r.scenario === 'base',
    );
    expect(base.length).toBeGreaterThan(0);
    // The over-cap flags (ADR-0101) are Base's, Best's and Worst's only: a what-if's rates are the founder's.
    const scenarioOnly = (m: string) => m === 'growth_revenue_over_cap' || m === 'growth_cost_over_cap';
    expect([
      ...new Set(base.map((r) => r.metric).filter((m) => !isCustomResultMetric(m) && !scenarioOnly(m))),
    ]).toEqual([]);
  });

  it('holds every number the engine saves for a what-if line, hires included (S10 chunk C)', () => {
    const inputs: Record<string, unknown> = { company: file('company') };
    for (const [key, name] of Object.entries(CANONICAL_FILES)) inputs[key] = file(name);
    const practice = inputs as unknown as EngineInputs;
    const custom = coreResultRows(
      computeCore(practice, {
        asOf: practice.company.data_as_of,
        custom: {
          revenueRatePpm: 50_000,
          hires: [{ people: 1, monthlyCostCents: 900_000, startMonth: '2027-01' }],
        },
      }),
    ).filter((r) => r.scenario === 'custom');
    expect(custom.length).toBeGreaterThan(0);
    expect([...new Set(custom.map((r) => r.metric).filter((m) => !isCustomResultMetric(m)))]).toEqual([]);
  });

  it('never lets a card number into a what-if line', () => {
    for (const card of ['mrr', 'available_cash', 'current_runway_months', 'gross_burn', 'net_cash_burn']) {
      expect(isCustomResultMetric(card)).toBe(false);
    }
    expect(isCustomResultMetric('projected_runway_status:runs_out')).toBe(true);
    expect(isCustomResultMetric('forecast_hire_cost')).toBe(true);
  });

  it('knows the same three kinds of decision as the database', () => {
    expect(quotedList('kind text not null check (kind in (')).toEqual([...DECISION_KINDS]);
    expect([...DECISION_KINDS]).toEqual(['assumptions_saved', 'item_dismissed', 'bank_account_confirmed']);
  });

  it('names the same five inputs a history entry may say changed, never their values', () => {
    expect(quotedList('changes <@ array[')).toEqual([...ASSUMPTION_INPUTS]);
    expect([...ASSUMPTION_INPUTS]).toEqual([
      'revenue_growth',
      'cost_growth',
      'cap_first_year',
      'cap_second_year',
      'hires',
    ]);
  });
});
