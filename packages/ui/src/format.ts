/**
 * Formatting helpers (S2.4). FORMATTING ONLY.
 *
 * Components never calculate a metric. They receive finished values from a saved engine run
 * and turn them into text with these helpers. Nothing here adds, divides or compares metrics.
 * USD only in V1.
 */

const MINUS = '−'; // a real minus sign, not a hyphen

export interface MoneyOptions {
  /** Show cents. Default false: whole dollars. */
  cents?: boolean;
  /** Short form for charts and tight spaces: $412.6K, $1.2M. */
  compact?: boolean;
  /** Always show a sign, e.g. "+$900" for a change. */
  sign?: boolean;
}

/** `412600` → "$412,600". Negative values use a real minus sign: "−$36,200". */
export function formatMoney(value: number, options: MoneyOptions = {}): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  let body: string;
  if (options.compact && abs >= 1000) {
    const [div, suffix] = abs >= 1_000_000_000 ? [1e9, 'B'] : abs >= 1_000_000 ? [1e6, 'M'] : [1e3, 'K'];
    const scaled = abs / div;
    const digits = scaled >= 100 ? 0 : 1;
    body = `${stripTrailingZero(scaled.toFixed(digits))}${suffix}`;
  } else {
    const digits = options.cents ? 2 : 0;
    body = abs.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }
  const sign = value < 0 ? MINUS : options.sign && value > 0 ? '+' : '';
  return `${sign}$${body}`;
}

function stripTrailingZero(text: string): string {
  return text.endsWith('.0') ? text.slice(0, -2) : text;
}

export interface PercentOptions {
  /** Decimal places. Default 1. */
  decimals?: number;
  /** Always show a sign, e.g. "+5.5%". */
  sign?: boolean;
}

/** Takes a ratio: `0.055` → "5.5%". */
export function formatPercent(ratio: number, options: PercentOptions = {}): string {
  if (!Number.isFinite(ratio)) return '—';
  const decimals = options.decimals ?? 1;
  const pct = Math.abs(ratio * 100).toFixed(decimals);
  const sign = ratio < 0 ? MINUS : options.sign && ratio > 0 ? '+' : '';
  return `${sign}${pct}%`;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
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

/** `"2026-10"` → "Oct 2026" (or "October 2026" with `long`). Also accepts a full ISO date. */
export function formatMonth(isoMonth: string, options: { long?: boolean } = {}): string {
  const match = /^(\d{4})-(\d{2})/.exec(isoMonth);
  if (!match) return isoMonth;
  const index = Number(match[2]) - 1;
  const name = (options.long ? MONTHS_LONG : MONTHS_SHORT)[index];
  return name ? `${name} ${match[1]}` : isoMonth;
}

/** `"2026-10-31"` → "31 Oct 2026". */
export function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const name = MONTHS_SHORT[Number(match[2]) - 1];
  return name ? `${Number(match[3])} ${name} ${match[1]}` : isoDate;
}

/** A runway length: `12` → "12.0 months", `1` → "1.0 month". */
export function formatMonthsCount(months: number, options: { decimals?: number } = {}): string {
  if (!Number.isFinite(months)) return '—';
  const text = months.toFixed(options.decimals ?? 1);
  return `${text} ${Number(text) === 1 ? 'month' : 'months'}`;
}

/** A whole number with thousands separators: `1240` → "1,240". */
export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return Math.round(value).toLocaleString('en-US');
}
