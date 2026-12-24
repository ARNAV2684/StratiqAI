/**
 * Months in sentences (polish item 7, Anshuman, 4 Dec 2026): every month carries its year, and a
 * month's figure says whether the month is over ("(full month)") or still under way ("so far").
 */
import { monthCount, monthLong, monthsX100 } from '@stratiq/ui/nova';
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

/**
 * ADR-0101 (Spec section 5): the month a case turns cash-flow positive when its cash never runs out, as
 * the engine saved it (`yyyymm`); null when the case runs out or lasts the forecast without turning.
 */
export function cashFlowPositiveMonth(run: SavedRun, c: 'base' | 'best' | 'worst' = 'base'): number | null {
  const positive = run.results.some(
    (r) => r.metric === 'projected_runway_status:cash_flow_positive' && r.scenario === c && r.value === 1,
  );
  if (!positive) return null;
  const month = findResult(run, 'cash_flow_positive_month', AS_OF, c)?.value;
  return typeof month === 'number' ? month : null;
}

type Case = 'base' | 'best' | 'worst';

/** What the forecast's runway takes for granted (Anshuman's review of 23 Dec 2026, item 02). */
export const IF_GROWTH = 'if past growth continues';

const saved = (run: SavedRun, metric: string, c: Case | '' = ''): number | null => {
  const row = findResult(run, metric, AS_OF, c);
  return row && row.unit !== 'unavailable' ? row.value : null;
};

/** Whether the bank is at zero or below today: the engine then saves no run-out month for any case. */
export const outOfCash = (run: SavedRun, c: Case): boolean =>
  run.results.some(
    (r) => r.metric === 'projected_runway_status:out_of_cash_now' && r.scenario === c && r.value === 1,
  );

/** Said in place of a run-out month when the money is gone already. */
export const OUT_NOW = 'Out of cash now';

/** "12 months", or "24+ months" for a case whose cash lasts the forecast; null when there is no forecast. */
function monthsAhead(run: SavedRun, c: Case): string | null {
  if (cashFlowPositiveMonth(run, c) !== null || lastsWholeForecast(run, c)) return '24+ months';
  const n = saved(run, 'projected_runway_months_from_now', c);
  return n === null ? null : monthCount(n);
}

/**
 * How long a case's money lasts: "lasts 12 months if past growth continues (until October 2027)", or "lasts
 * 24+ months", with the month it turns cash-flow positive beside it when the engine saved one. Only Base
 * follows past growth, so only Base says so. Never "never runs out" (the review of 23 Dec 2026, item 03).
 */
export function lastsWords(run: SavedRun, c: Case = 'base'): string {
  if (outOfCash(run, c)) return 'has run out already';
  const how = c === 'base' ? ` ${IF_GROWTH}` : '';
  const positive = cashFlowPositiveMonth(run, c);
  if (positive !== null) return `lasts 24+ months${how} (cash-flow positive by ${monthLong(positive)})`;
  if (lastsWholeForecast(run, c)) return `lasts 24+ months${how}`;
  const until = monthLong(saved(run, 'projected_runway_month', c));
  const months = monthsAhead(run, c);
  return months === null ? `lasts until ${until}${how}` : `lasts ${months}${how} (until ${until})`;
}

/** A case's run-out month for a short line: "May 2027", "24+ months" when it lasts, or "Out of cash now". */
export function outMonthWords(run: SavedRun, c: Case): string {
  if (outOfCash(run, c)) return OUT_NOW;
  if (cashFlowPositiveMonth(run, c) !== null || lastsWholeForecast(run, c)) return '24+ months';
  return monthLong(saved(run, 'projected_runway_month', c));
}

/** Said in place of a month figure when more came in than went out over the last 6 months (rules.md §10). */
export const NOT_BURNING = 'You’re not burning cash right now.';

/**
 * Nova's greeting: "At today’s burn, cash lasts 9.79 months. If past growth continues, it lasts 12 months."
 * A part with nothing saved is left out; empty when neither is saved.
 */
export function runwayGreeting(run: SavedRun): string {
  if (outOfCash(run, 'base')) return 'Your cash is already at zero or below.';
  const now = saved(run, 'current_runway_months');
  const average = saved(run, 'current_runway_average_net_cash_burn');
  const today =
    now !== null
      ? `At today’s burn, cash lasts ${monthsX100(now)}.`
      : average !== null && average <= 0
        ? NOT_BURNING
        : null;
  const ahead = monthsAhead(run, 'base');
  return [
    today,
    ahead === null ? null : `If past growth continues, ${now === null ? 'cash' : 'it'} lasts ${ahead}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * The stretch of history behind Base's growth (ADR-0111): "from the last 12 months", or "over your 8 months of
 * history" with fewer changes than that. A run saved before the rule averaged the whole history, and says so.
 */
export function baseSpan(run: SavedRun): string {
  const changes = saved(run, 'growth_base_changes');
  if (changes === null) return 'over your whole history';
  if (changes >= 12) return 'from the last 12 months';
  const history = saved(run, 'history_months');
  return history === null ? 'over your whole history' : `over your ${monthCount(history)} of history`;
}
