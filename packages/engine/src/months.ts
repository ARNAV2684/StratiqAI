/**
 * Calendar maths on `YYYY-MM-DD` dates and `YYYY-MM` months, all in UTC (rules.md section 1).
 * Nothing here reads the clock: the "as of" date is always passed in.
 */
import type { IsoDate, IsoMonth } from './types';

const pad = (n: number): string => String(n).padStart(2, '0');

export function monthOf(date: IsoDate): IsoMonth {
  return date.slice(0, 7);
}

export function dayOf(date: IsoDate): number {
  return Number(date.slice(8, 10));
}

function monthIndex(month: IsoMonth): number {
  return Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1);
}

export function addMonths(month: IsoMonth, count: number): IsoMonth {
  const index = monthIndex(month) + count;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** How many months `to` is after `from` (negative if before). */
export function monthsApart(from: IsoMonth, to: IsoMonth): number {
  return monthIndex(to) - monthIndex(from);
}

export function daysInMonth(month: IsoMonth): number {
  const year = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  if (m === 2) return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

export function firstDay(month: IsoMonth): IsoDate {
  return `${month}-01`;
}

export function lastDay(month: IsoMonth): IsoDate {
  return `${month}-${pad(daysInMonth(month))}`;
}

/** Days since 1 Jan 1970 for a UTC date. */
function dayNumber(date: IsoDate): number {
  return Math.round(
    Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000,
  );
}

/** Whole days from `a` to `b` (negative if `b` is earlier). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return dayNumber(b) - dayNumber(a);
}

/** `202611` for `2026-11`: a month as a number, for result rows. */
export function monthNumber(month: IsoMonth): number {
  return Number(month.slice(0, 4)) * 100 + Number(month.slice(5, 7));
}

export interface MonthWindow {
  /**
   * The complete months, oldest first: wholly inside the covered period and ended on or before the
   * as-of date. "This month isn't finished yet" never appears here.
   */
  complete: IsoMonth[];
  /** The last complete month, or null when there is none. */
  last: IsoMonth | null;
  /** The month under way on the as-of date, or null when the as-of date is a month's last day. */
  current: IsoMonth | null;
  /** The first forecast month: the month after the last complete one (or the as-of month). */
  firstForecast: IsoMonth;
}

export function monthWindow(coveredFrom: IsoDate, asOf: IsoDate): MonthWindow {
  if (coveredFrom > asOf) throw new Error(`covered_from ${coveredFrom} is after the as-of date ${asOf}`);
  // The first month that starts on or after the first covered day.
  let month = dayOf(coveredFrom) === 1 ? monthOf(coveredFrom) : addMonths(monthOf(coveredFrom), 1);
  const complete: IsoMonth[] = [];
  while (lastDay(month) <= asOf) {
    complete.push(month);
    month = addMonths(month, 1);
  }
  const asOfMonth = monthOf(asOf);
  const current = lastDay(asOfMonth) === asOf ? null : asOfMonth;
  const last = complete.length > 0 ? complete[complete.length - 1]! : null;
  return { complete, last, current, firstForecast: last ? addMonths(last, 1) : asOfMonth };
}
