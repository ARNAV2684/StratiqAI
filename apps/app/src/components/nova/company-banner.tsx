'use client';
/**
 * S9.1.5 · The banner on every page for the practice company and for test companies, so nobody mistakes
 * sample or sandbox numbers for real money. A real company gets no banner.
 *
 * Anshuman's review, item 1 (agreed 2 Dec 2026): "Sample company. Synced live from QuickBooks and Stripe
 * sandbox accounts." That sentence is true of a test company, which syncs live from the sandboxes, so a
 * test company gets it as written. The practice company's books are generated, not synced
 * (docs/data/practice-company.md), so its banner says "Sample company" without claiming a live sync
 * (polish, 4 Dec 2026; on Arnav's review list).
 */
import { useMaybeRun } from './run-context';

export function CompanyBanner({ isTestCompany }: { isTestCompany: boolean }) {
  const run = useMaybeRun();
  const practice = run?.meta.is_mock ?? false;
  if (!practice && !isTestCompany) return null;
  return (
    <div
      data-slot="company-banner"
      role="note"
      className="no-print border-b border-rule bg-accent-soft px-md py-2xs text-center text-sm text-ink md:px-xl"
    >
      {practice ? (
        <>
          <span className="font-medium">Sample company.</span> Its QuickBooks and Stripe books are made up, so
          you can look around safely. Nothing here is anyone&apos;s real money.
        </>
      ) : (
        <>
          <span className="font-medium">Sample company.</span> Synced live from QuickBooks and Stripe sandbox
          accounts.
        </>
      )}
    </div>
  );
}
