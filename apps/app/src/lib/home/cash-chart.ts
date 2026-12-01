/**
 * What Home's 24-month cash chart draws (S9.2.3), read from the saved run (rule 6):
 * - the actual month-end cash of the months the top bar's range covers (Arnav, 30 Nov 2026: "Yes, follow the
 *   range"). A month whose saved cash is missing is left out, never drawn as zero (rules.md §2: "unknown,
 *   never zero");
 * - the saved ending cash of the 24 forecast months for Base, Best and Worst (the band is drawn between Best and
 *   Worst);
 * - where lower confidence starts: the first forecast month the engine saved as lower confidence
 *   (`forecast_lower_confidence`, S10 E0: months 13–24, or every month under 6 months of history). A run saved
 *   before that figure existed falls back to the read API's same rule (`resultStatus`, rules.md §11 and §20).
 *   Arnav, 30 Nov 2026: the words are "Lower confidence".
 */
import { FIRST_YEAR_MONTHS, SHORT_HISTORY_MONTHS } from '@stratiq/engine';
import { AS_OF, findResult, seriesOf, type SavedRun } from '@stratiq/mock-run';
import type { Case, CashPoint } from '@stratiq/ui/nova';
import { rangeMonths, type View } from '@/lib/shell/date-range';

export interface CashChart {
  history: CashPoint[];
  paths: Record<Case, CashPoint[]>;
  /** The first lower-confidence forecast month ('YYYY-MM'), or null when there is none. */
  lowerFrom: string | null;
  /** The chart key's words for the lower-confidence months. */
  lowerNote: string;
}

/** A metric's saved monthly figures as chart points, oldest first; months with no saved figure are left out. */
const points = (run: SavedRun, metric: string, scenario: '' | Case = ''): CashPoint[] =>
  seriesOf(run, metric, scenario).flatMap((r) =>
    r.value === null ? [] : [{ month: r.period, cents: r.value }],
  );

export function cashChart(run: SavedRun, view: View): CashChart {
  const range = rangeMonths(view.range, run.company.data_as_of);
  const history = points(run, 'cash_month_end').filter((p) => p.month >= range.from && p.month <= range.to);
  const paths = {
    base: points(run, 'forecast_ending_cash', 'base'),
    best: points(run, 'forecast_ending_cash', 'best'),
    worst: points(run, 'forecast_ending_cash', 'worst'),
  };
  const historyMonths = findResult(run, 'history_months', AS_OF)?.value ?? 0;
  const short = historyMonths < SHORT_HISTORY_MONTHS;
  const flags = seriesOf(run, 'forecast_lower_confidence');
  const lowerFrom =
    flags.length > 0
      ? (flags.find((f) => f.value === 1)?.period ?? null)
      : ((short ? paths.base[0] : paths.base[FIRST_YEAR_MONTHS])?.month ?? null);
  return {
    history,
    paths,
    lowerFrom,
    lowerNote: short
      ? `Lower confidence (under ${SHORT_HISTORY_MONTHS} months of history)`
      : 'Lower confidence (months 13–24)',
  };
}
