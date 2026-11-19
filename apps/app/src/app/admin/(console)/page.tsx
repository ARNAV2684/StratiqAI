import Link from 'next/link';
import {
  countLeadsByStatus,
  effectiveInviteStatus,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  listCompanies,
  listInvites,
} from '@stratiq/db';
import { a } from '@/components/admin/ui';
import { requireStaff } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await requireStaff();
  const denied = (await searchParams).denied === '1';
  const supabase = await createClient();
  const [leadCounts, companies, invites] = await Promise.all([
    countLeadsByStatus(supabase),
    listCompanies(supabase),
    listInvites(supabase),
  ]);
  const now = new Date();
  const openInvites = invites.filter((i) =>
    ['pending', 'not-sent'].includes(effectiveInviteStatus(i, now)),
  ).length;
  const onboarding = companies.filter((c) => !c.onboarding_completed_at).length;

  return (
    <main>
      <h1 className={a.h1}>Admin console</h1>
      {denied ? (
        <p
          role="alert"
          className="mt-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          Your staff role doesn&apos;t include that page.
        </p>
      ) : null}
      <p className={`mt-1 ${a.muted}`}>Leads, clients and invites. No client numbers are shown here.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <section className={a.card} aria-labelledby="leads-card">
          <h2 id="leads-card" className={a.h2}>
            <Link href="/admin/leads" className={a.link}>
              Leads
            </Link>
          </h2>
          <ul className="mt-3 space-y-1 text-sm">
            {LEAD_STATUSES.map((s) => (
              <li key={s} className="flex justify-between">
                <Link href={`/admin/leads?status=${s}`} className="hover:underline">
                  {LEAD_STATUS_LABELS[s]}
                </Link>
                <span data-count={s}>{leadCounts[s]}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className={a.card} aria-labelledby="clients-card">
          <h2 id="clients-card" className={a.h2}>
            <Link href="/admin/clients" className={a.link}>
              Clients
            </Link>
          </h2>
          <ul className="mt-3 space-y-1 text-sm">
            <li className="flex justify-between">
              <span>All companies</span>
              <span>{companies.length}</span>
            </li>
            <li className="flex justify-between">
              <span>Still onboarding</span>
              <span>{onboarding}</span>
            </li>
          </ul>
        </section>
        <section className={a.card} aria-labelledby="invites-card">
          <h2 id="invites-card" className={a.h2}>
            <Link href="/admin/invites" className={a.link}>
              Invites
            </Link>
          </h2>
          <ul className="mt-3 space-y-1 text-sm">
            <li className="flex justify-between">
              <span>Open</span>
              <span>{openInvites}</span>
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
