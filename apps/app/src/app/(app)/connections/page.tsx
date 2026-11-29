import type { Metadata } from 'next';
import { roleAtLeast } from '@stratiq/db';
import { requireOnboardedMember } from '@/lib/auth/session';
import { loadQuickBooksStatus } from '@/lib/quickbooks/load';
import { connectResultLine } from '@/lib/quickbooks/status';
import { loadStripeStatus } from '@/lib/stripe-data/load';
import { createAdminClient } from '@/lib/supabase/admin';
import { Connections } from './connections';

export const metadata: Metadata = { title: 'Connections · StratiqAI' };
export const dynamic = 'force-dynamic';

/**
 * Connections (S2.2.5): the company's live Stripe (S6.5.3) and QuickBooks (S7.6.1) status.
 * `?quickbooks=<result>` is what Intuit's page sent back (the connect callback).
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ quickbooks?: string }> }) {
  const session = await requireOnboardedMember();
  const company = session.membership.company;
  const canManage = roleAtLeast(session.membership.role, 'admin');
  const db = createAdminClient({ userId: session.user.id });
  const [stripe, quickbooks, { quickbooks: result }] = await Promise.all([
    loadStripeStatus(db, company.id),
    loadQuickBooksStatus(db, company.id),
    searchParams,
  ]);
  return (
    <Connections
      stripe={{ view: stripe, timeZone: company.timezone, canManage }}
      quickbooks={{
        view: quickbooks,
        timeZone: company.timezone,
        canManage,
        message: connectResultLine(result),
      }}
    />
  );
}
