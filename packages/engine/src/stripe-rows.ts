/** Which Stripe rows a run counts (rules.md section 1): shared by MRR and the double-refund check. */
import type { Company } from './types';

/** USD, not deleted, and (for a live company) not test mode (OQ17, OQ18). */
export function countedStripeRows<
  T extends { currency: string; deleted_at: string | null; livemode: boolean },
>(company: Company, rows: readonly T[]): T[] {
  return rows.filter(
    (r) => r.currency === 'usd' && r.deleted_at === null && (company.is_test_company || r.livemode),
  );
}
