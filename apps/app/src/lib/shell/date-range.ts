/**
 * The one date range for every page, and "Compare to previous period" (S9.1.2). Arnav, 30 Nov 2026:
 * "Top bar, 5 choices": Last 3 months, Last 6 months, Last 12 months (the default), Year to date and
 * All (24 months), whole months only, with the compare switch beside it. Both are kept in the link
 * (`?range=6m&compare=1`), so a shared link opens the same view.
 *
 * This file only chooses which months a page shows. It never adds, averages or compares numbers: "compare"
 * puts two saved numbers side by side (rule 6, flaw 2 on the S9 page). Pages follow the range in chunks C
 * and D.
 */

export const DATE_RANGES = [
  { id: '3m', label: 'Last 3 months', months: 3 },
  { id: '6m', label: 'Last 6 months', months: 6 },
  { id: '12m', label: 'Last 12 months', months: 12 },
  { id: 'ytd', label: 'Year to date', months: null },
  { id: 'all', label: 'All (24 months)', months: 24 },
] as const;

export type RangeId = (typeof DATE_RANGES)[number]['id'];

/** What the founder is looking at: the range, and whether the previous period sits beside it. */
export interface View {
  range: RangeId;
  compare: boolean;
}

export const DEFAULT_VIEW: View = { range: '12m', compare: false };

const isRange = (v: string | null): v is RangeId => DATE_RANGES.some((r) => r.id === v);

/** The view a link asks for. Anything unknown is the default, never an error. */
export function parseView(params: Pick<URLSearchParams, 'get'>): View {
  const range = params.get('range');
  return { range: isRange(range) ? range : DEFAULT_VIEW.range, compare: params.get('compare') === '1' };
}

/** The view as link words. The default adds nothing, so plain links stay plain. */
export function viewQuery(view: View): string {
  const q = new URLSearchParams();
  if (view.range !== DEFAULT_VIEW.range) q.set('range', view.range);
  if (view.compare) q.set('compare', '1');
  return q.toString();
}

/** A link to another page that keeps the founder's view, and only the view. */
export function withView(path: string, params: Pick<URLSearchParams, 'get'>): string {
  const query = viewQuery(parseView(params));
  return query ? `${path}?${query}` : path;
}

/** A month as 'YYYY-MM', moved by `by` months. */
function shift(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** The month a day falls in: '2026-11-19' → '2026-11'. */
export const monthOf = (day: string): string => day.slice(0, 7);

/** The month before 'YYYY-MM'. */
export const previousMonth = (month: string): string => shift(month, -1);

/** Every month from `from` to `to` ('YYYY-MM', both included), oldest first. Months only; no figure is touched. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to; m = shift(m, 1)) out.push(m);
  return out;
}

/** The last whole month in data as of `asOf` ('YYYY-MM-DD'): its own month once its last day is in. */
export function lastCompleteMonth(asOf: string): string {
  const [y, m, d] = asOf.split('-').map(Number) as [number, number, number];
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const month = asOf.slice(0, 7);
  return d === daysInMonth ? month : shift(month, -1);
}

export interface RangeMonths {
  from: string;
  to: string;
  months: number;
  /** What "Compare to previous period" sits beside: the months just before, or for YTD the same months last year. */
  previous: { from: string; to: string };
}

/** The whole months a choice covers, for data as of `asOf`, and the period before them. */
export function rangeMonths(range: RangeId, asOf: string): RangeMonths {
  const to = lastCompleteMonth(asOf);
  const fixed = DATE_RANGES.find((r) => r.id === range)?.months;
  const months = fixed ?? Number(to.slice(5, 7));
  const from = shift(to, -(months - 1));
  // Year to date sits beside the same months last year (Arnav, 30 Nov 2026: "Same months last year");
  // every other choice beside the months just before it.
  const previous =
    range === 'ytd'
      ? { from: shift(from, -12), to: shift(to, -12) }
      : { from: shift(from, -months), to: shift(from, -1) };
  return { from, to, months, previous };
}

/**
 * S9 piece F · In January no month of the new year is whole yet, so "Year to date" covers all of last year
 * (`rangeMonths`), and says so beside the choice (Arnav, 1 Dec 2026: "Last year, and say so").
 */
export function rangeNote(range: RangeId, asOf: string): string | null {
  if (range !== 'ytd') return null;
  return rangeMonths(range, asOf).to.slice(0, 4) < asOf.slice(0, 4)
    ? 'No whole month this year yet, showing last year.'
    : null;
}
