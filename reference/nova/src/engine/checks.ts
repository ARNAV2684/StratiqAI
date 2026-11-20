// The overnight checks Nova runs before it says a word. Some are computed live from the data;
// the rest stand in for reconciliations the real backend will run against QuickBooks, Stripe, Gusto and the bank.
import { HISTORY, OPENING_CASH } from '@/data/company';
import { FLAGGED_FOR_ACCOUNTANT, OCTOBER_LEDGER, TREASURY_BALANCE, type LedgerGroup } from '@/data/ledger';
import { revenueOf, SERIES, SNAP, spendOf } from './metrics';
import { expectedFor } from './trace';

export interface CheckGroup {
  label: string;
  detail: string;
  count: number;
  passed: number;
  live: boolean; // true = actually computed in the browser right now
}

const ledgerGroups = Object.keys(OCTOBER_LEDGER) as LedgerGroup[];
const ledgerTies = ledgerGroups.filter((g) => OCTOBER_LEDGER[g].reduce((a, l) => a + l.amount, 0) === expectedFor(g)).length;

let running = OPENING_CASH;
const rollForward = HISTORY.filter((r, i) => {
  running += revenueOf(r) - spendOf(r) + r.financing;
  return Math.round(running) === Math.round(SERIES[i].cash);
}).length;

// Bank accounts (operating + treasury) must add up to the ledger's closing cash, with no negative account.
const bankTies = SNAP.cash - TREASURY_BALANCE > 0 && SNAP.cash === SERIES[SERIES.length - 1].cash ? 1 : 0;

export const CHECKS: CheckGroup[] = [
  { label: 'Bank balance matches the books', detail: 'Mercury balances = ledger cash', count: 1, passed: bankTies, live: true },
  { label: 'October totals trace to transactions', detail: 'Every line on screen adds up from its payments', count: ledgerGroups.length, passed: ledgerTies, live: true },
  { label: 'Cash rolls forward, month to month', detail: 'Opening + in − out + funding = closing, for 12 months', count: HISTORY.length, passed: rollForward, live: true },
  { label: 'Stripe payouts matched to deposits', detail: 'One check per paying customer', count: SNAP.customers, passed: SNAP.customers, live: false },
  { label: 'Payroll matches Gusto', detail: 'Each person × 2 runs, plus run totals', count: SNAP.headcount * 2 + 2, passed: SNAP.headcount * 2 + 2, live: false },
  { label: 'Bills matched to purchase records', detail: 'Vendor bills vs card + ACH payments', count: 58, passed: 58, live: false },
  { label: 'Every transaction categorised', detail: 'Rules + Nova; unsure ones go to your accountant', count: 41, passed: 41, live: false },
  { label: 'Duplicate & anomaly scan', detail: 'Double charges, odd amounts, new vendors', count: 21, passed: 21, live: false },
];

export const CHECKS_TOTAL = CHECKS.reduce((a, c) => a + c.count, 0);
export const CHECKS_PASSED = CHECKS.reduce((a, c) => a + c.passed, 0);
export const CHECKS_ALL_PASS = CHECKS_PASSED === CHECKS_TOTAL;
export const FLAGGED = FLAGGED_FOR_ACCOUNTANT;

// The time the books finished syncing — the demo's "this morning".
export const SYNCED_AT = '6:52 AM';
