import type { Metadata } from 'next';
import { CompanySwitcher } from '@/components/company/company-switcher';

export const metadata: Metadata = { title: 'Company switcher · StratiqAI design' };

/**
 * The company switcher (security sprint SEC2.C) with made-up companies, as it sits at the top of the menu.
 * A design page: no sign-in, no data. Its buttons post to the real switch action, which refuses them here
 * (nobody is signed in) and goes to sign-in.
 */
const m = (company_id: string, name: string, role: 'owner' | 'advisor' | 'admin' | 'member' | 'viewer') =>
  ({ company_id, role, created_at: '', company: { id: company_id, name } }) as never;
const acme = m('0c000000-0000-4000-8000-00000000000a', 'Acme Robotics', 'admin');
const others = [
  m('0c000000-0000-4000-8000-00000000000b', 'Globex Analytics', 'advisor'),
  m('0c000000-0000-4000-8000-00000000000c', 'Initech Payments, a very long company name', 'owner'),
];

export default function CompanySwitcherDesign() {
  return (
    <main className="mx-auto grid max-w-3xl gap-lg p-lg sm:grid-cols-2">
      <section aria-label="One company" className="rounded-lg border border-rule bg-[var(--glass)] p-md">
        <h2 className="mb-sm text-xs text-muted">One company (nothing to switch)</h2>
        <CompanySwitcher active={acme} memberships={[acme]} />
      </section>
      <section
        aria-label="Several companies"
        className="rounded-lg border border-rule bg-[var(--glass)] p-md"
      >
        <h2 className="mb-sm text-xs text-muted">A CFO with three clients</h2>
        <CompanySwitcher active={acme} memberships={[acme, ...others]} />
      </section>
    </main>
  );
}
