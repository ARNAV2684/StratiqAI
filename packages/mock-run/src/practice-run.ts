/**
 * The practice company's mock saved run (S2.2.6): Fernhollow Software, Inc., as of 19 Nov 2026.
 * Its results are the answer key, row for row (see `practice-run.generated.ts`). Nothing here calculates.
 */
import type { ResultRow, RunReader, SavedRun } from './contract';
import { ANSWER_FILE_DIGEST, PRACTICE_ROWS } from './practice-run.generated';
import { PRACTICE_FACTS } from './practice-facts';

export const PRACTICE_COMPANY_ID = 'practice-fernhollow';

const results: readonly ResultRow[] = PRACTICE_ROWS.map(([metric, period, scenario, value, unit, label]) => ({
  metric,
  period,
  scenario,
  value,
  unit,
  sources: [],
  label,
}));

export const practiceRun: SavedRun = {
  meta: {
    run_id: 'mock-practice-2026-11-19',
    created_at: '2026-11-20T06:10:00Z',
    trigger: 'mock',
    status: 'succeeded',
    data_version: 'practice-fixtures (docs/data/practice-company.md)',
    rules_version: '2026.11.29-1',
    assumptions_version: 'L13-L14',
    input_hash: ANSWER_FILE_DIGEST,
    is_mock: true,
  },
  company: {
    company_id: PRACTICE_COMPANY_ID,
    name: 'Fernhollow Software, Inc.',
    currency: 'usd',
    is_test_company: true,
    covered_from: '2024-11-01',
    data_as_of: '2026-11-19',
  },
  results,
  facts: PRACTICE_FACTS,
};

/** The mock reader. Every company gets the practice run until S9 adds the real reader. */
export const mockRunReader: RunReader = {
  latest: async () => practiceRun,
};
