/**
 * S11.4.4 (chunk H) · The empty chat's suggested questions, from the latest saved run (Arnav, 2 Dec 2026:
 * "What moved, said as a question"): runway always, then the latest moves in MRR and Gross Burn, worded by
 * which way the engine's saved change went. Only the sign of a saved change is read; nothing is worked out
 * here (rule 6). Without a saved change, the questions Nova answers anyway.
 */
import type { SavedRun } from '@stratiq/mock-run';

/**
 * Questions Nova answers today from the checked numbers (Arnav, 2 Dec 2026: "Swap to questions Nova answers
 * today"); also what a new chat suggests before a company's first run.
 */
export const FIXED_SUGGESTIONS = [
  'How long will our money last?',
  'What is our MRR?',
  'What drove the change in Gross Burn?',
] as const;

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

/** "this month" for the month the data reaches into, else the month with its year ("in October 2026"). */
function when(period: string, asOf: string): string | null {
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m) return null;
  if (asOf.startsWith(period)) return 'this month';
  const name = MONTHS[Number(m[2]) - 1];
  return name ? `in ${name} ${m[1]}` : null;
}

/** "Why did MRR go down this month?" from the saved tile, or null when the run saved no change. */
function moved(run: SavedRun, metric: string, name: string): string | null {
  const tile = run.facts.tiles[metric];
  if (!tile || tile.change === null || tile.change === 0) return null;
  const at = when(tile.period, run.company.data_as_of);
  if (!at) return null;
  return `Why did ${name} go ${tile.change > 0 ? 'up' : 'down'} ${at}?`;
}

export function suggestedQuestions(run: SavedRun | null): string[] {
  if (!run) return [...FIXED_SUGGESTIONS];
  const mrr = moved(run, 'mrr', 'MRR');
  const burn = moved(run, 'gross_burn', 'Gross Burn');
  return [FIXED_SUGGESTIONS[0], mrr ?? FIXED_SUGGESTIONS[1], burn ?? FIXED_SUGGESTIONS[2]];
}
