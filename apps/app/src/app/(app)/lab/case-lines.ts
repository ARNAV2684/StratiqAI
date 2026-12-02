/**
 * S10.3.1 · One line on how each case is built, from the saved run: the rule (rules.md section 11) and the
 * case's own saved growth rates (`growth_revenue_raw`, `growth_cost_raw`). Nothing is worked out here.
 */
import { AS_OF, findResult, type SavedRun } from '@stratiq/mock-run';
import { ppm, type Case } from '@stratiq/ui/nova';

/** The engine's short-history line (`SHORT_HISTORY_MONTHS`): under it, Base uses the whole history. */
const SHORT_HISTORY_MONTHS = 6;

export interface CaseLine {
  name: string;
  how: string;
  /** "Revenue +0.5% a month, costs −1.3%": the case's saved rates, or null when the run has none. */
  rates: string | null;
}

const signed = (value: number) => `${value > 0 ? '+' : ''}${ppm(value)}`;

export function caseLines(run: SavedRun): CaseLine[] {
  const history = findResult(run, 'history_months', AS_OF)?.value ?? null;
  const rates = (c: Case) => {
    const revenue = findResult(run, 'growth_revenue_raw', AS_OF, c)?.value;
    const cost = findResult(run, 'growth_cost_raw', AS_OF, c)?.value;
    return typeof revenue === 'number' && typeof cost === 'number'
      ? `Revenue ${signed(revenue)} a month, costs ${signed(cost)}`
      : null;
  };
  const recent =
    history !== null && history < SHORT_HISTORY_MONTHS
      ? `all ${history} ${history === 1 ? 'month' : 'months'} of your history`
      : 'your last 6 months';
  return [
    { name: 'Base', how: `Your growth over ${recent}, carried forward.`, rates: rates('base') },
    {
      name: 'Best',
      how: 'The fastest revenue growth and the slowest cost growth your history shows (last 3 months, last 6, or all of it).',
      rates: rates('best'),
    },
    {
      name: 'Worst',
      how: 'The slowest revenue growth and the fastest cost growth your history shows.',
      rates: rates('worst'),
    },
  ];
}
