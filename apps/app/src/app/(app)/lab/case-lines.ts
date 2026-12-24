/**
 * S10.3.1 · One line on how each case is built, from the saved run: the rule (rules.md section 11) and the
 * case's own saved growth rates, with the rate before a cap. Nothing is worked out here.
 */
import type { SavedRun } from '@stratiq/mock-run';
import type { Case } from '@stratiq/ui/nova';
import { savedRate, usedWords } from '@/lib/forecast/rate-used';
import { baseSpan } from '@/lib/format/month-words';

export interface CaseLine {
  name: string;
  how: string;
  /** "Revenue +0.5% a month, costs −1.3%": the case's saved rates, or null when the run has none. */
  rates: string | null;
}

/** `digits`: decimal places on the rates, the founder's choice in Settings (polish item 8). */
export function caseLines(run: SavedRun, digits = 2): CaseLine[] {
  const rates = (c: Case) => {
    const revenue = savedRate(run, c, 'revenue');
    const cost = savedRate(run, c, 'cost');
    return revenue && cost
      ? `Revenue ${usedWords(revenue, digits, { signed: true, unit: ' a month' })}, costs ${usedWords(cost, digits, { signed: true })}`
      : null;
  };
  return [
    {
      name: 'Base',
      how: `Your average monthly growth ${baseSpan(run)}, carried forward.`,
      rates: rates('base'),
    },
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
