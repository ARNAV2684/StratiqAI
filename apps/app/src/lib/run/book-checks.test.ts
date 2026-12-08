// The redesign, step 7 · What Nova checked: a check the run didn't make is left out, never passed or failed.
import { practiceRun, type ResultRow, type SavedRun } from '@stratiq/mock-run';
import { expect, it } from 'vitest';
import { bookChecks } from './book-checks';

const run = (rows: [string, string, number | null, ResultRow['unit']][]): SavedRun => ({
  ...practiceRun,
  results: rows.map(([metric, period, value, unit]) => ({
    metric,
    period,
    scenario: '',
    value,
    unit,
    label: '',
    sources: [],
  })),
});

it('the practice run: 5 of 7 pass', () => {
  const checks = bookChecks(practiceRun, '2026-10');
  expect(checks.map((c) => c.ok)).toEqual([true, true, true, true, true, false, false]);
  expect(checks.slice(5).map((c) => c.detail)).toEqual([
    '1 possible duplicate',
    '2 ledger lines and 1 Stripe invoice left out',
  ]);
});

it('only the checks the run made', () => {
  expect(bookChecks(run([]), '2026-10')).toEqual([]);
  expect(bookChecks(run([['rollforward_breaks', 'as-of', 5, 'count']]), '2026-10')).toEqual([
    { id: 'rollforward', label: 'The ledger rolls forward month to month', ok: false, detail: '5 breaks' },
  ]);
});

it('a revenue gap says how far apart', () => {
  const [gap] = bookChecks(
    run([
      ['revenue_check_warn', '2026-11', 1, 'flag'],
      ['revenue_check_gap', '2026-11', 980000, 'cents'],
    ]),
    '2026-11',
  );
  expect(gap).toMatchObject({ ok: false, detail: '$9,800 apart' });
});
