/**
 * Polish item 5 (Anshuman's review of 1 Dec 2026, agreed 2 Dec): each case's own assumption in "Show the
 * math", with the rates it really uses. The rule is rules.md section 11 (Cash-Flow Projection Logic Spec
 * section 8): Base is the average of the last 12 monthly changes (ADR-0111); Worst and Best take the worst and best single month of the last 6.
 *
 * Pure: it reads the saved rows (`growth_*_raw`, `growth_*_month`, `growth_*_bound:…`) and writes words.
 * It never works a number out (rule 6).
 */
import { AS_OF, findResult, type SavedRun } from '@stratiq/mock-run';
import { monthLong, ppm, type Case } from '@stratiq/ui/nova';
import { baseSpan } from '@/lib/format/month-words';
import { rateUsedWords } from './rate-used';

/** The line beside the case switcher. */
export function casePlain(run: SavedRun, c: Case): string {
  if (c === 'best') return 'If every month goes like your best month of the last 6.';
  if (c === 'worst') return 'If every month goes like your hardest month of the last 6.';
  return `Forecast: assumes revenue and spending keep growing at their average rate ${baseSpan(run)}.`;
}

/** A stored rate as a signed percentage: `5236` → "+0.52%"; `-13306` → "−1.33%". */
export function signedRate(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined) return '—';
  return `${value > 0 ? '+' : ''}${ppm(value, digits)}`;
}

type Kind = 'revenue' | 'cost';

/** Where Worst's or Best's rate came from: "May 2026", or why Base's rate was used. */
function source(run: SavedRun, c: Exclude<Case, 'base'>, kind: Kind): string {
  const month = findResult(run, `growth_${kind}_month`, AS_OF, c)?.value ?? null;
  if (month !== null) return monthLong(month);
  if (findResult(run, `growth_${kind}_bound:range_unavailable`, AS_OF, c)?.value === 1)
    return 'Base’s rate: fewer than 2 months to compare';
  // rules.md section 11: the month was on the wrong side of Base, so the case holds Base's rate.
  if (findResult(run, `growth_${kind}_bound:set_to_base`, AS_OF, c)?.value === 1)
    return `Base’s rate: no month of the last 6 was ${c === 'best' ? 'better' : 'worse'} than Base`;
  return 'Base’s rate';
}

/** The assumption line for a case, in words, with the months Worst and Best came from. */
export function caseAssumption(run: SavedRun, c: Case): string {
  if (c === 'base')
    return `Base, the current trend: the average monthly revenue growth and burn growth ${baseSpan(run)}`;
  const [rev, burn] = c === 'worst' ? ['lowest', 'highest'] : ['highest', 'lowest'];
  return `${c === 'worst' ? 'Worst' : 'Best'}: the ${rev} monthly revenue growth (${source(run, c, 'revenue')}) and the ${burn} monthly burn growth (${source(run, c, 'cost')}) of the last 6 complete months`;
}

/** The rates the case really uses, with the rate before a cap (item 13 of the review of 23 Dec 2026): "Revenue +0.52% a month, burn −1.33% a month". */
export function caseRates(run: SavedRun, c: Case, digits = 2): string {
  const words = (kind: Kind) => rateUsedWords(run, c, kind, digits, { signed: true, unit: ' a month' });
  return `Revenue ${words('revenue')}, burn ${words('cost')}`;
}
