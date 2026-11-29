/**
 * Whole-number maths for money, rates and shares (rules.md section 1, ADR-0057).
 *
 * - Money is integer cents.
 * - A growth rate is parts per million (ppm): 20% = 200,000.
 * - A share is basis points (bp): 10% = 1,000.
 * - Every division rounds half away from zero, except where a caller asks to round down.
 *
 * Products are done in BigInt so nothing is lost above 2^53 and results are the same on every machine.
 */

export const PPM = 1_000_000;
export const BP = 10_000;

function assertInteger(value: number, what: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(`${what} must be a whole number, got ${value}`);
}

/** numerator ÷ denominator, rounded half away from zero. */
export function divRound(numerator: number, denominator: number): number {
  return mulDivRound(numerator, 1, denominator);
}

/** a × b ÷ c, rounded half away from zero. */
export function mulDivRound(a: number, b: number, c: number): number {
  assertInteger(a, 'a');
  assertInteger(b, 'b');
  assertInteger(c, 'c');
  if (c === 0) throw new Error('Division by zero');
  let n = BigInt(a) * BigInt(b);
  let d = BigInt(c);
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const negative = n < 0n;
  const abs = negative ? -n : n;
  const q = (abs * 2n + d) / (d * 2n);
  return Number(negative ? -q : q);
}

/** a × b ÷ c, rounded down (toward minus infinity). Used for runway, so it is never overstated. */
export function mulDivFloor(a: number, b: number, c: number): number {
  assertInteger(a, 'a');
  assertInteger(b, 'b');
  assertInteger(c, 'c');
  if (c === 0) throw new Error('Division by zero');
  let n = BigInt(a) * BigInt(b);
  let d = BigInt(c);
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  let q = n / d;
  if (n % d !== 0n && n < 0n) q -= 1n;
  return Number(q);
}

export function sum(values: readonly number[]): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

/** The mean of whole numbers, rounded half away from zero. Null for an empty list. */
export function meanRound(values: readonly number[]): number | null {
  return values.length === 0 ? null : divRound(sum(values), values.length);
}

/** part ÷ whole in basis points. Null when the whole is zero. */
export function shareBp(part: number, whole: number): number | null {
  return whole === 0 ? null : mulDivRound(part, BP, whole);
}

/** Grow an amount by a rate in ppm: amount × (1 + rate). */
export function grow(amountCents: number, ratePpm: number): number {
  return mulDivRound(amountCents, PPM + ratePpm, PPM);
}

export function clamp(value: number, low: number, high: number): number {
  return value < low ? low : value > high ? high : value;
}
