/**
 * Decimal places on growth rates (polish item 8, Anshuman, 4 Dec 2026): the founder picks 1 to 4 places in
 * Settings. Only how a rate is written changes; the engine keeps every rate at full precision (parts per
 * million). Like "Hide numbers", the choice lives in a cookie the root layout reads, so a page never shows
 * one rounding and then swaps to another.
 */

/** The cookie that remembers the choice. The root layout reads it. */
export const RATE_DIGITS_COOKIE = 'stratiq-rate-digits';

export const RATE_DIGIT_CHOICES = [1, 2, 3, 4] as const;
export type RateDigits = (typeof RATE_DIGIT_CHOICES)[number];

/** Two places unless the founder picked another: "+0.52% a month". */
export const DEFAULT_RATE_DIGITS: RateDigits = 2;

/** The cookie's value as a choice; anything else is the default. */
export function rateDigitsFrom(value: string | undefined): RateDigits {
  const n = Number(value);
  return (RATE_DIGIT_CHOICES as readonly number[]).includes(n) ? (n as RateDigits) : DEFAULT_RATE_DIGITS;
}

/** Remember the choice on this computer for a year. */
export function saveRateDigits(digits: RateDigits) {
  document.cookie = `${RATE_DIGITS_COOKIE}=${digits}; path=/; max-age=31536000; samesite=lax`;
}
