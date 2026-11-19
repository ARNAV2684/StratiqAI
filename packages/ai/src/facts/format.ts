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

/** `1250` → `12.5%`; `1200` → `12%`. One decimal at most. */
export function formatBps(bps: number): string {
  const tenths = Math.round(Math.abs(bps) / 10);
  const whole = Math.trunc(tenths / 10);
  const dec = tenths % 10;
  return `${bps < 0 ? '-' : ''}${whole}${dec === 0 ? '' : `.${dec}`}%`;
}

/**
 * `7` → `7 months`; `8.6` → `8.6 months`; `7.25` → `7.2 months`; `1` → `1 month`.
 * Months are cut down, never rounded up, so runway is never overstated (the engine does the same, ADR-0042).
 */
export function formatMonths(months: number): string {
  const tenths = Math.floor(months * 10 + 1e-9);
  const text = tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1);
  return `${text} ${text === '1' ? 'month' : 'months'}`;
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
    case 'bps':
      return formatBps(fact.value);
    case 'months':
      return formatMonths(fact.value);
    case 'count':
      return group(fact.value);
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
