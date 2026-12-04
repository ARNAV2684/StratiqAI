/**
 * Months in sentences (polish item 7, Anshuman, 4 Dec 2026): every month carries its year, and a
 * month's figure says whether the month is over ("(full month)") or still under way ("so far").
 */
import { monthLong } from '@stratiq/ui/nova';
import type { SavedRun } from '@stratiq/mock-run';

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
