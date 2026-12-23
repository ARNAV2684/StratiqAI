import Link from 'next/link';
import {
  countLeadsByStatus,
  countOpenInvites,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  listCompanies,
  readsByItself,
} from '@stratiq/db';
import { Attention } from '@/components/admin/attention';
import { a } from '@/components/admin/ui';
import { loadAttention } from '@/lib/admin/load-health';
import { requireStaff } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await requireStaff();
  const denied = (await searchParams).denied === '1';
  const supabase = await createClient();
  const [leadCounts, companies, openInvites, attention] = await Promise.all([
    countLeadsByStatus(supabase),
    listCompanies(supabase),
    countOpenInvites(supabase, new Date()),
    loadAttention(supabase),
  ]);
  const onboarding = companies.filter((c) => !c.onboarding_completed_at && readsByItself(c.status)).length;

  return (
    <main>
      <h1 className={a.h1}>Admin console</h1>
      {denied ? (
        <p
          role="alert"
          className="mt-3 rounded-card border border-warn bg-warn-soft px-sm py-xs text-sm text-ink"
        >
          Your staff role doesn&apos;t include that page.
        </p>
      ) : null}
      <p className={`mt-1 ${a.muted}`}>Leads, clients and invites. No client numbers are shown here.</p>

      <Attention items={attention} />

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
