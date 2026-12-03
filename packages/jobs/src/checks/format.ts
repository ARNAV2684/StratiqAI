/**
 * Writing saved figures in words (checks.md: money in dollars and cents, dates as "December 1, 2026",
 * months as "March 2027"). Formatting only: nothing here adds, subtracts or compares figures.
 */
const MONTHS = [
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

/** 120000 → "$1,200.00"; −5000 → "−$50.00". */
export function money(cents: number): string {
  const sign = cents < 0 ? '−' : '';
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / 100).toLocaleString('en-US');
  const rest = String(abs % 100).padStart(2, '0');
  return `${sign}$${dollars}.${rest}`;
}

/** "2027-03" → "March 2027". */
export function monthName(month: string): string {
  const [y, m] = month.split('-');
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

/** "2026-12-01" (or a timestamp) → "December 1, 2026", read as a UTC calendar date. */
export function dateName(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${MONTHS[Number(m) - 1]} ${Number(d)}, ${y}`;
}

/** Basis points → "50.8%", one decimal, the way a share is written; 5000 → "50%". */
export function percentFromBp(bp: number): string {
  const whole = Math.trunc(bp / 100);
  const tenth = Math.trunc(Math.abs(bp % 100) / 10);
  return tenth === 0 ? `${whole}%` : `${whole}.${tenth}%`;
}

/** Parts per million → "18.4%", one decimal. */
export function percentFromPpm(ppm: number): string {
  return percentFromBp(Math.trunc(ppm / 100));
}

/** Calendar days between two dates, for "{days} days apart" (both dates are shown beside it). */
export function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`);
  return Math.abs(Math.round(ms / 86_400_000));
}

export const SOURCE_NAME = { stripe: 'Stripe', quickbooks: 'QuickBooks' } as const;
