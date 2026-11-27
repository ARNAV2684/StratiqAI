import type { Metadata } from 'next';
import { roleAtLeast } from '@stratiq/db';
import { requireOnboardedMember } from '@/lib/auth/session';
import { loadStripeStatus } from '@/lib/stripe-data/load';
import { createAdminClient } from '@/lib/supabase/admin';
import { Connections } from './connections';

export const metadata: Metadata = { title: 'Connections · StratiqAI' };
export const dynamic = 'force-dynamic';

/** Connections (S2.2.5): the company's live Stripe status (S6.5.3); QuickBooks arrives in S7. */
export default async function Page() {
  const session = await requireOnboardedMember();
  const company = session.membership.company;
  const view = await loadStripeStatus(createAdminClient({ userId: session.user.id }), company.id);
  return (
    <Connections
      stripe={{ view, timeZone: company.timezone, canManage: roleAtLeast(session.membership.role, 'admin') }}
    />
  );
}
