/**
 * Nova's formatting (S2.2.2): turns a saved run's stored values into words. FORMATTING ONLY.
 *
 * A run stores integers in units (`docs/engine/saved-run-contract.md`): money in cents, shares in basis
 * points, runway in months × 100, months as 202711. These helpers only change how a stored value is
 * written ("$793,403", "13.0%", "November 2027"). They never combine two values: a change, a total or a
 * ratio comes from the run itself (rule 6, lesson E18).
 */

const MINUS = '−';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface CentsOptions {
  /** Short form for charts and tight spaces: $412.6K, $1.2M. */
  compact?: boolean;
  /** Always show a sign, for a change: "+$900". */
  sign?: boolean;
}

/** A stored amount in cents, written in dollars: `79340259` → "$793,403". */
export function cents(value: number | null | undefined, options: CentsOptions = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const dollars = Math.abs(value) / 100;
  let body: string;
  if (options.compact && dollars >= 1000) {
    const [div, suffix] = dollars >= 1_000_000 ? [1_000_000, 'M'] : [1_000, 'K'];
    const scaled = dollars / div;
    body = `${scaled.toFixed(scaled >= 100 ? 0 : 1).replace(/\.0$/, '')}${suffix}`;
  } else {
    body = Math.round(dollars).toLocaleString('en-US');
  }
  const sign = value < 0 ? MINUS : options.sign && value > 0 ? '+' : '';
  return `${sign}$${body}`;
}

/** A stored share in basis points, as a percentage: `1300` → "13.0%". */
export function bp(value: number | null | undefined, digits = 1, sign = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const s = value < 0 ? MINUS : sign && value > 0 ? '+' : '';
  return `${s}${(Math.abs(value) / 100).toFixed(digits)}%`;
}

/**
 * A stored runway in months × 100, written as saved, the way Nova says it: `979` → "9.79 months",
 * `1300` → "13 months", `100` → "1 month". Two decimals, cut down and never rounded up (ADR-0042,
 * docs/ai/checker.md; Arnav, 2 Dec 2026: "Pages say 9.79, like Nova"). Before, 979 read "9.8 months".
 */
export function monthsX100(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.trunc(Math.abs(value));
  const whole = Math.trunc(abs / 100);
  const rest = abs % 100;
  const n = `${value < 0 && abs > 0 ? MINUS : ''}${whole}${rest === 0 ? '' : `.${String(rest).padStart(2, '0')}`}`;
  return `${n} ${n === '1' ? 'month' : 'months'}`;
}

/** A whole number of months: `13` → "13 months". */
export function monthCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value} ${value === 1 ? 'month' : 'months'}`;
}

function parts(month: number | string): [number, number] | null {
  const text = String(month);
  const m = /^(\d{4})-?(\d{2})$/.exec(text);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]) - 1];
}

/** A month (`202711` or `"2027-11"`) written long: "November 2027". */
export function monthLong(month: number | string | null | undefined): string {
  if (month === null || month === undefined) return '—';
  const p = parts(month);
  return p ? `${MONTHS_LONG[p[1]]} ${p[0]}` : '—';
}

/** A month written short for chart axes: "Nov '27". */
export function monthShort(month: number | string | null | undefined): string {
  if (month === null || month === undefined) return '—';
  const p = parts(month);
  return p ? `${MONTHS[p[1]]} '${String(p[0]).slice(2)}` : '—';
}

/** A date `YYYY-MM-DD` written for people: "Thu 19 Nov 2026". */
export function dayLong(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** A count with thousands separators: `1284` → "1,284". */
export function count(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US');
}

/** A stored growth rate in parts per million, as a percentage: `52360` → "5.2%". */
export function ppm(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value < 0 ? MINUS : ''}${(Math.abs(value) / 10000).toFixed(digits)}%`;
}
