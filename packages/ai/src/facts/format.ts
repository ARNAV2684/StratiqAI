import type { Fact, Period } from './types';

/**
 * How a fact is written in words. Formatting only: no fact is combined with another.
 * The number checker accepts exactly these forms (and the rounded forms in docs/ai/checker.md).
 */

const MONTH_NAMES = [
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
] as const;

const group = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** `1720050` → `$17,200.50`; whole dollars drop the cents; negatives lead with a minus. */
export function formatCents(cents: number): string {
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / 100);
  const rest = abs % 100;
  const body = rest === 0 ? group(dollars) : `${group(dollars)}.${String(rest).padStart(2, '0')}`;
  return `${cents < 0 ? '-' : ''}$${body}`;
}

/** Tenths of a percent, rounded half away from zero, written with one decimal at most. */
function percentFromTenths(tenths: number, negative: boolean): string {
  const whole = Math.trunc(tenths / 10);
  const dec = tenths % 10;
  return `${negative && tenths !== 0 ? '-' : ''}${whole}${dec === 0 ? '' : `.${dec}`}%`;
}

/** A share in basis points: `1731` → `17.3%`; `1000` → `10%`. One decimal at most. */
export function formatBp(bp: number): string {
  return percentFromTenths(Math.round(Math.abs(bp) / 10), bp < 0);
}

/** A rate in parts per million: `184017` → `18.4%`; `5236` → `0.5%`; `-13306` → `-1.3%`. */
export function formatPpm(ppm: number): string {
  return percentFromTenths(Math.round(Math.abs(ppm) / 1000), ppm < 0);
}

/**
 * Runway as months × 100, written exactly as the engine saved it (two decimals, already cut down,
 * never rounded up; ADR-0042): `979` → `9.79 months`; `1300` → `13 months`; `100` → `1 month`.
 */
export function formatMonthsX100(value: number): string {
  const abs = Math.abs(value);
  const whole = Math.trunc(abs / 100);
  const rest = abs % 100;
  const text = `${value < 0 ? '-' : ''}${whole}${rest === 0 ? '' : `.${String(rest).padStart(2, '0')}`}`;
  return `${text} ${text === '1' ? 'month' : 'months'}`;
}

/** `202711` → `November 2027`. */
export function formatYyyymm(value: number): string {
  const year = Math.trunc(value / 100);
  const month = value % 100;
  return `${MONTH_NAMES[month - 1] ?? month} ${year}`;
}

/** `2027-05` → `May 2027`; `2026-11-12` → `November 12, 2026`. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  const name = MONTH_NAMES[Number(m) - 1] ?? m;
  return d ? `${name} ${Number(d)}, ${y}` : `${name} ${y}`;
}

export function formatFact(fact: Fact): string {
  switch (fact.unit) {
    case 'cents':
      return formatCents(fact.value);
    case 'bp':
      return formatBp(fact.value);
    case 'ppm':
      return formatPpm(fact.value);
    case 'months_x100':
      return formatMonthsX100(fact.value);
    case 'count':
      return group(fact.value);
    case 'yyyymm':
      return formatYyyymm(fact.value);
    case 'flag':
      return fact.value === 1 ? 'yes' : 'no';
    case 'date':
      return formatDate(fact.value);
    case 'text':
      return `"${fact.value}"`;
  }
}

/** "in October 2026", "as of October 31, 2026", "on the forecast". */
export function periodPhrase(p: Period): string {
  switch (p.kind) {
    case 'month':
      return `in ${formatDate(p.month)}`;
    case 'forecast_month':
      return `at the end of ${formatDate(p.month)}`;
    case 'as_of':
      return `as of ${formatDate(p.date)}`;
    case 'forecast':
      return 'on the forecast';
    case 'none':
      return '';
  }
}
