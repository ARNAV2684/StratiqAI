/**
 * S7.4.5 · Each Stripe payout matched to the bank deposit it became in QuickBooks, so the same money is
 * never counted twice (once as Stripe revenue, once as a deposit), with a match rate per company. Pure:
 * it takes the cleaned rows as plain shapes and returns the links; the database writes them to
 * `record_links` (kind `stripe_payout_bank_deposit`).
 *
 * The rule, in order:
 * - Only a paid, US-dollar, not-deleted payout with an arrival date inside the ledger we hold can be
 *   matched; the others are not counted in the rate.
 * - A candidate is a QuickBooks transaction with a line on a bank account for exactly the payout's
 *   amount (money in), dated from 1 day before to 5 days after the payout's arrival (banks post late,
 *   weekends).
 * - A transaction whose memo names the payout's ID wins. Otherwise the one closest in date wins; two
 *   equally close are left unmatched rather than guessed.
 * - Each transaction is used once. Payouts are matched oldest first.
 *
 * Real books rarely carry Stripe's payout ID, so the amount, bank account and date decide; the memo only
 * breaks ties.
 */

export interface PayoutForLink {
  /** The cleaned row's ID, `stripe:payout:po_…`. */
  id: string;
  amountCents: number;
  arrivalDate: string | null;
  currency: string;
  status: string;
  deleted: boolean;
}

export interface BankLineForLink {
  /** The QuickBooks transaction, `qb:txn:…`. */
  txnId: string;
  txnDate: string;
  /** Signed as the bank account shows it: money in is positive. */
  amountCents: number;
  currency: string;
  memo: string | null;
  deleted: boolean;
}

export interface PayoutLink {
  id: string;
  kind: 'stripe_payout_bank_deposit';
  stripe_payout_id: string;
  qb_txn_id: string;
}

export interface PayoutLinkResult {
  links: PayoutLink[];
  /** Payouts that could be matched (paid, USD, inside the ledger we hold). */
  matchable: number;
  /** Matchable payouts left without a deposit, and why. */
  unmatched: { payoutId: string; reason: 'no-deposit' | 'two-equally-close' }[];
}

export const DEPOSIT_DAYS_BEFORE = 1;
export const DEPOSIT_DAYS_AFTER = 5;

const DAY_MS = 24 * 3600_000;
const dayNumber = (isoDate: string): number =>
  Math.round(Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`) / DAY_MS);
const shortId = (id: string): string => id.slice(id.lastIndexOf(':') + 1);

export function linkPayoutsToDeposits(
  payouts: readonly PayoutForLink[],
  bankLines: readonly BankLineForLink[],
): PayoutLinkResult {
  const lines = bankLines.filter((l) => !l.deleted && l.currency === 'usd' && l.amountCents > 0);
  if (lines.length === 0) return { links: [], matchable: 0, unmatched: [] };
  const days = lines.map((l) => dayNumber(l.txnDate));
  const firstDay = Math.min(...days);
  const lastDay = Math.max(...days);

  const matchable = payouts
    .filter(
      (p) =>
        !p.deleted &&
        p.status === 'paid' &&
        p.currency === 'usd' &&
        p.arrivalDate !== null &&
        dayNumber(p.arrivalDate) >= firstDay &&
        dayNumber(p.arrivalDate) <= lastDay,
    )
    .sort((a, b) => (a.arrivalDate ?? '').localeCompare(b.arrivalDate ?? '') || a.id.localeCompare(b.id));

  const used = new Set<string>();
  const links: PayoutLink[] = [];
  const unmatched: PayoutLinkResult['unmatched'] = [];
  for (const payout of matchable) {
    const arrival = dayNumber(payout.arrivalDate!);
    const candidates = lines
      .filter((l) => !used.has(l.txnId) && l.amountCents === payout.amountCents)
      .map((l) => ({ line: l, gap: dayNumber(l.txnDate) - arrival }))
      .filter((c) => c.gap >= -DEPOSIT_DAYS_BEFORE && c.gap <= DEPOSIT_DAYS_AFTER);
    const named = candidates.filter((c) => (c.line.memo ?? '').includes(shortId(payout.id)));
    const pool = named.length > 0 ? named : candidates;
    const best = Math.min(...pool.map((c) => Math.abs(c.gap)));
    const closest = pool.filter((c) => Math.abs(c.gap) === best);
    const txnIds = new Set(closest.map((c) => c.line.txnId));
    if (txnIds.size === 0) {
      unmatched.push({ payoutId: payout.id, reason: 'no-deposit' });
      continue;
    }
    if (txnIds.size > 1) {
      unmatched.push({ payoutId: payout.id, reason: 'two-equally-close' });
      continue;
    }
    const txnId = [...txnIds][0]!;
    used.add(txnId);
    links.push({
      id: `link:payout:${shortId(payout.id)}`,
      kind: 'stripe_payout_bank_deposit',
      stripe_payout_id: payout.id,
      qb_txn_id: txnId,
    });
  }
  return { links, matchable: matchable.length, unmatched };
}
