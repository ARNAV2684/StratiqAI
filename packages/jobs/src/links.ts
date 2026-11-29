import { linkPayoutsToDeposits } from '@stratiq/connectors/quickbooks';
import { readPayoutLinkInputs, writePayoutLinks } from '@stratiq/db/connectors';
import type { Db } from '@stratiq/db';

/**
 * S7.4.5 · After either source syncs: match the company's Stripe payouts to the QuickBooks bank deposits
 * they became, and save the links. Returns the counts for the sync record (the match rate is
 * `payouts_matched / payouts_matchable`). Counts only, never amounts.
 */
export async function matchPayoutsToDeposits(
  db: Db,
  companyId: string,
  syncedAt: string,
): Promise<{ payouts_matchable: number; payouts_matched: number }> {
  const { payouts, bankLines } = await readPayoutLinkInputs(db, companyId);
  const result = linkPayoutsToDeposits(payouts, bankLines);
  await writePayoutLinks(db, { companyId, links: result.links, syncedAt });
  return { payouts_matchable: result.matchable, payouts_matched: result.links.length };
}
