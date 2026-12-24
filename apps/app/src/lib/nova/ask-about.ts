/**
 * S11.4.3 · "Ask Nova about this" in the rows drawer. Arnav, 2 Dec 2026: "In the rows drawer", and "Show it
 * only where Nova answers that number": the drawer offers a question only for the numbers Nova answers
 * directly, each worded like the cards' own ("What’s behind our Net Cash Burn for October 2026?") and carrying
 * the number it is about. The seam (`ask-about.test.ts`) checks each one is answered about that number.
 *
 * Not offered yet (Nova answers a different number first, or none; checked on the free stand-in, 2 Dec 2026):
 * P&L lines (Income, Expenses, Cost of goods sold), one vendor's spending, one customer's or plan's MRR, MRR's
 * moves (New, Expansion, Contraction, Churned: total MRR comes first), the cash-out month (months from now
 * comes first), single forecast months, and any number with no saved value. On the board for Nova's next
 * backend turn.
 */
import { AS_OF, type Scenario } from '@stratiq/mock-run';
import type { NovaPrefill } from './prefill';

/** The numbers the drawer asks about, in the words Nova answers them by. */
const ASKED: Record<string, string> = {
  available_cash: 'cash in the bank',
  projected_runway_months_from_now: 'runway if past growth continues',
  gross_burn: 'Gross Burn',
  cash_burn: 'Cash Burn',
  operating_net_burn: 'Operating Net Burn',
  net_cash_burn: 'Net Cash Burn',
  mrr: 'MRR',
  arr: 'ARR',
  net_income: 'Net income',
  lowest_projected_balance: 'lowest projected balance',
};

const CASES: Record<string, string> = { base: 'Base', best: 'Best', worst: 'Worst' };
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
];

/** "for October 2026", "today", or null for a period the drawer doesn't word. */
function when(period: string): string | null {
  if (period === AS_OF) return 'today';
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  return m ? `for ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : null;
}

/** A saved number as the drawer has it; `value` null when the run saves none (a case where cash never runs out). */
export interface AskedNumber {
  metric: string;
  period: string;
  scenario: string;
  value: number | null;
}

/** The drawer's question for a saved number, or null where Nova doesn't answer that number directly. */
export function drawerQuestion(key: AskedNumber, runId: string): NovaPrefill | null {
  const name = ASKED[key.metric];
  const at = when(key.period);
  if (!name || !at || !runId || key.value === null) return null;
  const kase = CASES[key.scenario] ? ` on the ${CASES[key.scenario]} case` : '';
  return {
    question: `What’s behind our ${name} ${at}${kase}?`,
    about: { run_id: runId, metric: key.metric, period: key.period, scenario: key.scenario as Scenario },
  };
}
