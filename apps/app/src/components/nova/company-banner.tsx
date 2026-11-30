'use client';
/**
 * S9.1.5 · The banner on every page for the practice company and for test companies, so nobody mistakes
 * practice or sandbox numbers for real money. A real company gets no banner.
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
          <span className="font-medium">Practice numbers.</span> This is a made-up company, so you can look
          around safely. Nothing here is anyone&apos;s real money.
        </>
      ) : (
        <>
          <span className="font-medium">Test company.</span> Connected to sandbox accounts, not real money.
        </>
      )}
    </div>
  );
}
