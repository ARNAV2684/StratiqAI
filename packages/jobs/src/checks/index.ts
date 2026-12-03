/**
 * S13 chunk C · The checks (docs/engine/checks.md): fixed rules, no AI, over a saved engine run and the
 * connections' sync status. They raise findings; they never change a number (demo 5). Chunk D keeps the
 * findings as "Action required" items and runs the checks after every sync and every "Refresh now".
 */
import {
  bankAccountToConfirm,
  connectionBroken,
  customerConcentration,
  dataCheckFailed,
  dataOutOfDate,
  engineRunFailed,
  goodNews,
  growthCapped,
  nonUsdLeftOut,
  outOfCashNow,
  possibleDoubleRefund,
  possibleDuplicate,
  revenueGap,
  Rows,
  setupEntry,
  testModeIgnored,
  uncategorisedShare,
} from './rules';
import type { CheckInput, Finding, Priority } from './types';

export {
  CHECKS_VERSION,
  CONCENTRATION_BP,
  GOOD_NEWS_MIN_BP,
  RULES,
  STALE_AFTER_MS,
  type RuleId,
} from './rules';
export type * from './types';

const ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2, good_news: 3 };

/** Every finding for one company, most important first (then by rule and key, so the order is stable). */
export function runChecks(input: CheckInput): Finding[] {
  const rows = new Rows(input.rows);
  const findings = [
    ...connectionBroken(input),
    ...dataOutOfDate(input),
    ...engineRunFailed(input),
    ...dataCheckFailed(input, rows),
    ...outOfCashNow(input, rows),
    ...possibleDuplicate(input, rows),
    ...possibleDoubleRefund(input, rows),
    ...revenueGap(input, rows),
    ...growthCapped(input, rows),
    ...bankAccountToConfirm(input),
    ...nonUsdLeftOut(input, rows),
    ...customerConcentration(input, rows),
    ...uncategorisedShare(input, rows),
    ...setupEntry(input, rows),
    ...testModeIgnored(input, rows),
    ...goodNews(input, rows),
  ];
  return findings.sort(
    (a, b) => ORDER[a.priority] - ORDER[b.priority] || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
  );
}
