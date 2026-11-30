/**
 * What Home's 24-month cash chart draws (S9.2.3), read from the saved run (rule 6):
 * - the actual month-end cash of the months the top bar's range covers (Arnav, 30 Nov 2026: "Yes, follow the
 *   range");
 * - the saved ending cash of the 24 forecast months for Base, Best and Worst (the band is drawn between Best and
 *   Worst);
 * - where the lower-confidence months start: the 13th forecast month (`docs/engine/rules.md` §11: months 1–12
 *   "standard", 13–24 "lower").
 */
import { seriesOf, type SavedRun } from '@stratiq/mock-run';
import type { Case, CashPoint } from '@stratiq/ui/nova';
import { rangeMonths, type View } from '@/lib/shell/date-range';

export interface CashChart {
  history: CashPoint[];
  paths: Record<Case, CashPoint[]>;
  /** The first lower-confidence forecast month ('YYYY-MM'), or null with fewer than 13 forecast months. */
  lowerFrom: string | null;
}

const points = (run: SavedRun, metric: string, scenario: '' | Case = ''): CashPoint[] =>
  seriesOf(run, metric, scenario).map((r) => ({ month: r.period, cents: r.value ?? 0 }));

export function cashChart(run: SavedRun, view: View): CashChart {
  const range = rangeMonths(view.range, run.company.data_as_of);
  const history = points(run, 'cash_month_end').filter((p) => p.month >= range.from && p.month <= range.to);
  const paths = {
    base: points(run, 'forecast_ending_cash', 'base'),
    best: points(run, 'forecast_ending_cash', 'best'),
    worst: points(run, 'forecast_ending_cash', 'worst'),
  };
  return { history, paths, lowerFrom: paths.base[12]?.month ?? null };
}
