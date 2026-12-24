/**
 * The review of 23 Dec 2026, item 13: the growth rate the forecast really used, with the rate before the cap.
 * Pure: it reads the engine's saved rates (`growth_*_raw`, `forecast_*_rate_used`) and writes words. The caps
 * themselves are the engine's (rules.md section 11); nothing is worked out here (rule 6).
 */
import { AS_OF, findResult, seriesOf, type SavedRun } from '@stratiq/mock-run';
import { ppm, type Case } from '@stratiq/ui/nova';

export type RateKind = 'revenue' | 'cost';

/** A monthly growth rate in ppm: from the books, then as used in months 1–12 and from month 13. */
export interface RateUsed {
  raw: number;
  first: number;
  later: number;
}

/** The first month that takes the second year's cap, and its place in the saved list (which starts at 0). */
const FROM_MONTH = 13;
const FROM_PLACE = 12;

interface WordOptions {
  /** A plus sign on growth, as the pages that compare two rates write it. */
  signed?: boolean;
  /** Said after the first rate: " a month". */
  unit?: string;
}

/** The saved rates of a case; null when the run has none. An older run without used rates gives the raw one. */
export function savedRate(run: SavedRun, c: Case, kind: RateKind): RateUsed | null {
  const raw = findResult(run, `growth_${kind}_raw`, AS_OF, c)?.value ?? null;
  if (raw === null) return null;
  const used = seriesOf(run, `forecast_${kind}_rate_used`, c);
  return { raw, first: used[0]?.value ?? raw, later: used[FROM_PLACE]?.value ?? raw };
}

export const wasCapped = (r: RateUsed): boolean => r.first !== r.raw || r.later !== r.raw;

/** "4.6%", or "20% (capped from 77.5%), then 10% from month 13". */
export function usedWords(r: RateUsed, digits = 2, { signed = false, unit = '' }: WordOptions = {}): string {
  // A whole percent, as the caps are, needs no decimals: "20%", not "20.00%".
  const say = (v: number) => `${signed && v > 0 ? '+' : ''}${ppm(v, v % 10_000 === 0 ? 0 : digits)}`;
  const from = ` (capped from ${say(r.raw)})`;
  const then = r.later === r.first ? '' : `, then ${say(r.later)} from month ${FROM_MONTH}`;
  if (!wasCapped(r)) return `${say(r.raw)}${unit}`;
  return r.first === r.raw ? `${say(r.raw)}${unit}${then}${from}` : `${say(r.first)}${unit}${from}${then}`;
}

/** A case's rate in words, from its saved run; a dash when there is none. */
export function rateUsedWords(
  run: SavedRun,
  c: Case,
  kind: RateKind,
  digits = 2,
  options?: WordOptions,
): string {
  const rate = savedRate(run, c, kind);
  return rate === null ? '—' : usedWords(rate, digits, options);
}

/** Said beside the books' own rates when the forecast held one back; null when no cap was reached. */
export function cappedNote(run: SavedRun, c: Case, digits = 2): string | null {
  const said = (['revenue', 'cost'] as const).flatMap((kind) => {
    const rate = savedRate(run, c, kind);
    if (rate === null || !wasCapped(rate)) return [];
    const name = kind === 'revenue' ? 'revenue' : 'spending';
    return [`${name} ${usedWords(rate, digits, { signed: true, unit: ' a month' })}`];
  });
  return said.length === 0 ? null : `The forecast caps growth: ${said.join('; ')}.`;
}
