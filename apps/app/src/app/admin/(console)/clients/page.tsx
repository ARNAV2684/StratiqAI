import Link from 'next/link';
import {
  isLeadStage,
  isPlanCode,
  LEAD_STAGE_LABELS,
  listCompanies,
  listConnections,
  listOnboardingProgress,
  PLAN_LABELS,
} from '@stratiq/db';
import { a, Badge, formatDate, StatusBadge } from '@/components/admin/ui';
import { clientHealth, SOURCE_NAMES } from '@/lib/admin/client-health';
import { recentSyncs } from '@/lib/admin/load-health';
import { requireStaff } from '@/lib/auth/session';
import { ONBOARDING_STAGE_LABELS, onboardingStage } from '@/lib/onboarding/summary';
import { progressLabel } from '@/lib/onboarding/steps';
import { createClient } from '@/lib/supabase/server';

const STAGE_TONE = { invited: 'amber', 'in-progress': 'blue', complete: 'green' } as const;

/** Clients list (S3.4.4): every company and how far its onboarding has got. No numbers. */
export default async function ClientsPage() {
  await requireStaff();
  const supabase = await createClient();
  const nowMs = new Date().getTime();
  const [companies, progressRows, connections, runs] = await Promise.all([
    listCompanies(supabase),
    listOnboardingProgress(supabase),
    listConnections(supabase),
    recentSyncs(supabase, nowMs),
  ]);
  const progress = new Map(progressRows.map((row) => [row.company_id, row]));
  return (
    <main>
      <h1 className={a.h1}>Clients</h1>
      <p className={`mt-1 ${a.muted}`}>
        Every client company, where it is on the way in, and whether its data is working. A client&apos;s
        numbers are never shown here.
      </p>
      {companies.length === 0 ? (
        <p className={`mt-8 ${a.muted}`}>
          No clients yet. Convert a lead, or press Add client on the Leads page.
        </p>
      ) : (
        <table className="mt-6 w-full border-collapse" data-testid="clients-table">
          <thead>
            <tr>
              <th className={a.th}>Company</th>
              <th className={a.th}>Plan</th>
              <th className={a.th}>Stage</th>
              <th className={a.th}>Status</th>
              <th className={a.th}>Onboarding</th>
              <th className={a.th}>QuickBooks</th>
              <th className={a.th}>Stripe</th>
              <th className={a.th}>Created (UTC)</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((c) => {
              const stage = onboardingStage(c);
              const steps = progress.get(c.id);
              return (
                <tr key={c.id} data-company={c.name}>
                  <td className={a.td}>
                    <Link href={`/admin/clients/${c.id}`} className={a.link}>
                      {c.name}
                    </Link>
                    {c.is_test ? (
                      <span className="ml-2">
                        <Badge>Test company</Badge>
                      </span>
                    ) : null}
                  </td>
                  <td className={a.td}>{isPlanCode(c.plan_code) ? PLAN_LABELS[c.plan_code] : '—'}</td>
                  <td className={a.td}>{isLeadStage(c.stage) ? LEAD_STAGE_LABELS[c.stage] : '—'}</td>
                  <td className={a.td}>
                    <StatusBadge status={c.status} />
                  </td>
                  <td className={a.td} data-onboarding={stage}>
                    <Badge tone={STAGE_TONE[stage]}>{ONBOARDING_STAGE_LABELS[stage]}</Badge>
                    {stage === 'in-progress' && steps ? (
                      <div className={`mt-1 text-xs ${a.muted}`} data-onboarding-step>
                        {progressLabel(steps)}
                      </div>
                    ) : null}
                  </td>
                  {clientHealth(c.id, connections, runs, nowMs).map((h) => (
                    <td key={h.source} className={a.td} data-source={SOURCE_NAMES[h.source]}>
                      <Badge tone={h.tone}>{h.label}</Badge>
                      {h.lastSyncedAt ? (
                        <div className={`mt-1 text-xs ${a.muted}`}>Read {formatDate(h.lastSyncedAt)}</div>
                      ) : null}
                    </td>
                  ))}
                  <td className={a.td}>{formatDate(c.created_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </main>
  );
}
