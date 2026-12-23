/**
 * Review fix 5 (Arnav, 6 Dec 2026): "Nova's read of this month" on Command Center for every company, not
 * only the practice tour. The practice run carries its tiles; a real run doesn't save tiles yet (S8.8), so
 * its read is looked up straight from the saved rows: cash today, Net Cash Burn in the last complete month,
 * MRR in the newest month (the month under way when it has one), and runway at today's burn.
 *
 * Pure: picks saved rows and months, never works a number out (rule 6).
 */
import { AS_OF, findResult, statusKey, type SavedRun } from '@stratiq/mock-run';
import { lastCompleteMonth } from '@/lib/shell/date-range';

export interface MonthFigure {
  value: number;
  period: string;
  /** The month is still under way ("so far in …"). */
  open: boolean;
}

export interface NovaReadFigures {
  cash: number | null;
  burn: MonthFigure;
  mrr: MonthFigure;
  /** Runway at today's burn, months × 100; null when the company isn't burning cash. */
  runwayX100: number | null;
}

/** One month's saved figure, or null when the run has none. */
export function monthly(run: SavedRun, metric: string, period: string): MonthFigure | null {
  const row = findResult(run, metric, period);
  if (!row || row.unit === 'unavailable' || row.value === null) return null;
  const state = run.facts.statuses?.[statusKey(metric, period, '')];
  return { value: row.value, period, open: state === 'open_month' };
}

export function novaReadFigures(run: SavedRun): NovaReadFigures | null {
  const cash = findResult(run, 'available_cash', AS_OF)?.value ?? null;
  const t = run.facts.tiles;
  if (run.facts.is_mock && t.net_cash_burn && t.mrr && t.current_runway) {
    return {
      cash,
      burn: {
        value: t.net_cash_burn.value ?? 0,
        period: t.net_cash_burn.period,
        open: t.net_cash_burn.state === 'open_month',
      },
      mrr: { value: t.mrr.value ?? 0, period: t.mrr.period, open: t.mrr.state === 'open_month' },
      runwayX100: t.current_runway.value,
    };
  }
  const asOf = run.company.data_as_of;
  if (!asOf) return null;
  const complete = lastCompleteMonth(asOf);
  const burn = monthly(run, 'net_cash_burn', complete);
  // MRR: the month under way when it has a figure (like the practice tile), else the last complete month.
  const mrr = monthly(run, 'mrr', asOf.slice(0, 7)) ?? monthly(run, 'mrr', complete);
  if (!burn || !mrr) return null;
  const runway = findResult(run, 'current_runway_months', AS_OF);
  return {
    cash,
    burn: { ...burn, open: false },
    mrr: mrr.period > complete ? { ...mrr, open: true } : mrr,
    runwayX100: runway && runway.unit !== 'unavailable' ? runway.value : null,
  };
}
