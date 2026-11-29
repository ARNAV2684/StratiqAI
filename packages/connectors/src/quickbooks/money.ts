/**
 * Money and month helpers. Amounts are whole cents everywhere, and are read from QuickBooks' decimal
 * strings without ever passing through a floating-point number, so nothing is lost to rounding.
 */

/** "1,234.56" → 123456. "-362.07" → -36207. "" or anything unreadable → null. */
export function parseCents(text: string | null | undefined): number | null {
  if (text === null || text === undefined) return null;
  const cleaned = text.replace(/[,\s$]/g, '');
  const match = /^(-?)(\d*)(?:\.(\d+))?$/.exec(cleaned);
  if (!match || (match[2] === '' && match[3] === undefined)) return null;
  const whole = match[2] === '' ? '0' : (match[2] ?? '0');
  const fraction = ((match[3] ?? '') + '00').slice(0, 2);
  // A third decimal place would be silently cut: refuse it instead, so a strange amount is noticed.
  if ((match[3] ?? '').length > 2 && /[1-9]/.test((match[3] ?? '').slice(2))) return null;
  const cents = Number(whole) * 100 + Number(fraction);
  if (!Number.isSafeInteger(cents)) return null;
  return match[1] === '-' ? -cents : cents;
}

/** A calendar month, `YYYY-MM`. */
export type Month = string;

const pad = (n: number): string => String(n).padStart(2, '0');

export const monthOf = (isoDate: string): Month => isoDate.slice(0, 7);
export const isMonth = (value: string): value is Month => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

export function monthStart(month: Month): string {
  return `${month}-01`;
}

export function monthEnd(month: Month): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return `${month}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
}

export function addMonths(month: Month, delta: number): Month {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** Every month from `first` to `last`, both included, oldest first. */
export function monthsBetween(first: Month, last: Month): Month[] {
  const out: Month[] = [];
  for (let m = first; m <= last; m = addMonths(m, 1)) out.push(m);
  return out;
}

export function monthOfMs(ms: number): Month {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/**
 * The months a first load reads: the current month and the 24 before it, always.
 *
 * QuickBooks' `CompanyStartDate` is not used to shorten it (lesson E30, 29 Nov 2026): Intuit sets it to
 * the day the QuickBooks company was opened, and a company whose books were moved in from elsewhere (or
 * Intuit's sandbox) holds history from before that day. A younger company's earlier months are empty,
 * which costs one small request each; its full history is still read (owner's Q16).
 */
export function loadWindow(nowMs: number, months = 24): Month[] {
  const last = monthOfMs(nowMs);
  return monthsBetween(addMonths(last, -months), last);
}
