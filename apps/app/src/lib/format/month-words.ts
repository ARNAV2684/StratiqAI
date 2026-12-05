/**
 * Months in sentences (polish item 7, Anshuman, 4 Dec 2026): every month carries its year, and a
 * month's figure says whether the month is over ("(full month)") or still under way ("so far").
 */
import { monthLong } from '@stratiq/ui/nova';
import { AS_OF, findResult, type SavedRun } from '@stratiq/mock-run';

/** "in October 2026 (full month)" or, for the month still under way, "so far in November 2026". */
export function forMonth(period: string, inFlight: boolean): string {
  return inFlight ? `so far in ${monthLong(period)}` : `in ${monthLong(period)} (full month)`;
}

const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

/** The customers whose revenue went to zero in the revenue insight's month (they cancelled). */
export function cancelledCustomers(run: SavedRun): { names: string[]; period: string } | null {
  const revenue = run.facts.insights.find((i) => i.area === 'revenue');
  if (!revenue) return null;
  const names = revenue.movers
    .filter((m) => m.kind === 'customer' && m.current === 0 && m.previous > 0)
    .map((m) => m.name);
  return names.length > 0 ? { names, period: revenue.period } : null;
}

/** "Two customers cancelled in November 2026" (null when nobody cancelled). */
export function cancelledSentence(run: SavedRun): string | null {
  const c = cancelledCustomers(run);
  if (!c) return null;
  const n = c.names.length;
  const who = n === 1 ? 'One customer' : `${COUNT_WORDS[n] ?? String(n)} customers`;
  return `${who} cancelled in ${monthLong(c.period)}`;
}

/**
 * Whether a case's money lasts the whole 24-month forecast: the engine saves no run-out month then, so a
 * sentence built on the month read "until —" (fix, Arnav 5 Dec 2026: "More than 24 months").
 */
export function lastsWholeForecast(run: SavedRun, c: 'base' | 'best' | 'worst' = 'base'): boolean {
  return run.results.some(
    (r) => r.metric === 'projected_runway_status:more_than_24_months' && r.scenario === c && r.value === 1,
  );
}

/** "lasts until July 2027", or "lasts more than 24 months" when the case never runs out in the forecast. */
export function lastsWords(run: SavedRun, c: 'base' | 'best' | 'worst' = 'base'): string {
  if (lastsWholeForecast(run, c)) return 'lasts more than 24 months';
  return `lasts until ${monthLong(findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null)}`;
}

/** The worst (or any) case's run-out month for a short line: "May 2027", or "more than 24 months". */
export function outMonthWords(run: SavedRun, c: 'base' | 'best' | 'worst'): string {
  if (lastsWholeForecast(run, c)) return 'more than 24 months';
  return monthLong(findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null);
}
