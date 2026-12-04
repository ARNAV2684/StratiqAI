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

const signed = (value: number, digits: number) => `${value > 0 ? '+' : ''}${ppm(value, digits)}`;

/** `digits`: decimal places on the rates, the founder's choice in Settings (polish item 8). */
export function caseLines(run: SavedRun, digits = 2): CaseLine[] {
  const history = findResult(run, 'history_months', AS_OF)?.value ?? null;
  const rates = (c: Case) => {
    const revenue = findResult(run, 'growth_revenue_raw', AS_OF, c)?.value;
    const cost = findResult(run, 'growth_cost_raw', AS_OF, c)?.value;
    return typeof revenue === 'number' && typeof cost === 'number'
      ? `Revenue ${signed(revenue, digits)} a month, costs ${signed(cost, digits)}`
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
      // Since 4 Dec 2026 (polish item 15, rules.md section 11): one month each, from the last 6 complete months.
      how: 'The fastest monthly revenue growth and the slowest monthly cost growth of your last 6 complete months, held for every month ahead.',
      rates: rates('best'),
    },
    {
      name: 'Worst',
      how: 'The slowest monthly revenue growth and the fastest monthly cost growth of your last 6 complete months, held for every month ahead.',
      rates: rates('worst'),
    },
  ];
}
