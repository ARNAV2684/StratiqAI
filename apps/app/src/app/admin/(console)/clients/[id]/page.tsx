import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  COMPANY_ROLE_LABELS,
  getCompany,
  getOnboardingProgress,
  isLeadStage,
  isPlanCode,
  LEAD_STAGE_LABELS,
  listCompanyMembers,
  listConnections,
  listInvites,
  listSyncRuns,
  PLAN_LABELS,
} from '@stratiq/db';
import { ActionForm } from '@/components/action-form';
import { ClientData } from '@/components/admin/client-data';
import { InvitesTable } from '@/components/admin/invites-table';
import { ManageClient } from '@/components/admin/manage-client';
import { ResetTwoStep } from '@/components/admin/reset-two-step';
import { a, Badge, formatDate, StatusBadge } from '@/components/admin/ui';
import { clientHealth } from '@/lib/admin/client-health';
import { requireStaff } from '@/lib/auth/session';
import { isBreakGlassOpen } from '@/lib/break-glass';
import { ONBOARDING_STAGE_LABELS, onboardingStage } from '@/lib/onboarding/summary';
import { progressLabel, STEPS, stepStatus, type StepStatus } from '@/lib/onboarding/steps';
import { createClient } from '@/lib/supabase/server';
import { closeBreakGlassAction, openBreakGlassAction } from '../../actions';

const STEP_STATUS_LABELS: Record<StepStatus, string> = {
  done: 'done',
  skipped: 'skipped',
  failed: 'needs a retry',
  todo: 'to do',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One client (S3.4.4 to S3.4.6): its details, people and invites, and break-glass access.
 * Nothing on this page is a financial number.
 */
export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ invited?: string; invite_failed?: string }>;
}) {
  const session = await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const company = await getCompany(supabase, id);
  if (!company) notFound();
  const flags = await searchParams;

  const [members, invites, { data: accesses }, progress, connections, runs] = await Promise.all([
    listCompanyMembers(supabase, id),
    listInvites(supabase, { companyId: id }),
    supabase
      .from('break_glass_access')
      .select('*')
      .eq('company_id', id)
      .order('opened_at', { ascending: false })
      .limit(20),
    getOnboardingProgress(supabase, id),
    listConnections(supabase, id),
    listSyncRuns(supabase, { companyId: id, limit: 50 }),
  ]);
  // Break-glass, the lost-phone reset and Refresh now: the same two roles.
  const canSupport = session.staffRole === 'admin' || session.staffRole === 'support';
  const canManage = session.staffRole === 'admin' || session.staffRole === 'sales';
  const stage = onboardingStage(company);

  const facts: [string, string][] = [
    ['Legal name', company.legal_name || '—'],
    ['Website', company.website || '—'],
    ['Stage', isLeadStage(company.stage) ? LEAD_STAGE_LABELS[company.stage] : '—'],
    ['Team size', company.team_size ? String(company.team_size) : '—'],
    ['Plan', isPlanCode(company.plan_code) ? PLAN_LABELS[company.plan_code] : '—'],
    ['Timezone', company.timezone],
    ['Currency', company.currency],
    ['Created (UTC)', formatDate(company.created_at)],
  ];

  return (
    <main>
      <p className="text-sm">
        <Link href="/admin/clients" className={a.link}>
          Clients
        </Link>{' '}
        / {company.name}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className={a.h1}>{company.name}</h1>
        <StatusBadge status={company.status} />
        {company.is_test ? <Badge>Test company</Badge> : null}
      </div>

      {flags.invited ? (
        <p
          role="status"
          className="mt-4 rounded-card border border-ok bg-ok-soft px-sm py-xs text-sm text-ink"
        >
          Client created and the invite is on its way to the founder. The link works for 24 hours.
        </p>
      ) : null}
      {flags.invite_failed ? (
        <p
          role="alert"
          className="mt-4 rounded-card border border-bad bg-bad-soft px-sm py-xs text-sm text-ink"
        >
          The client was created, but the invite email couldn&apos;t be sent. Use &quot;Send&quot; under
          Invites below.
        </p>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={a.card} aria-labelledby="details-heading">
          <h2 id="details-heading" className={a.h2}>
            Details
          </h2>
          <dl className="mt-3 grid grid-cols-[140px_1fr] gap-y-2 text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className={a.muted}>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={a.card} aria-labelledby="onboarding-heading">
          <h2 id="onboarding-heading" className={a.h2}>
            Onboarding
          </h2>
          <p className="mt-3 text-sm" data-onboarding={stage}>
            {ONBOARDING_STAGE_LABELS[stage]}
            {company.onboarding_completed_at ? ` on ${formatDate(company.onboarding_completed_at)}` : ''}
          </p>
          {progress ? (
            <>
              {stage === 'in-progress' ? (
                <p className={`mt-1 text-sm ${a.muted}`} data-onboarding-step>
                  {progressLabel(progress)}
                </p>
              ) : null}
              <ol className="mt-3 space-y-1 text-sm" aria-label="Onboarding steps">
                {STEPS.map((step, i) => {
                  // The password belongs to a person: until somebody accepts the invite, it is still to do.
                  const status =
                    step.key === 'password' && stage === 'invited' ? 'todo' : stepStatus(progress, step.key);
                  return (
                    <li key={step.key} data-step={step.key} data-status={status}>
                      {i + 1}. {step.label}:{' '}
                      <span className={status === 'todo' ? a.muted : ''}>{STEP_STATUS_LABELS[status]}</span>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : null}
          <h3 className={`mt-5 ${a.h2}`}>People</h3>
          {members.length === 0 ? (
            <p className={`mt-2 text-sm ${a.muted}`}>Nobody has joined yet.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {members.map((m) => (
                <li key={m.user_id} data-member={m.email}>
                  {m.email} · {COMPANY_ROLE_LABELS[m.role]}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ClientData
        companyId={company.id}
        health={clientHealth(company.id, connections, runs, new Date().getTime())}
        runs={runs.slice(0, 10)}
        canRefresh={canSupport && company.status !== 'closed'}
      />

      {canManage ? <ManageClient company={company} /> : null}

      <section className={`mt-6 ${a.card}`} aria-labelledby="invites-heading">
        <h2 id="invites-heading" className={a.h2}>
          Invites
        </h2>
        <InvitesTable invites={invites} canManage={session.staffRole !== 'support'} showCompany={false} />
      </section>

      <ResetTwoStep companyId={company.id} members={members} canReset={canSupport} />

      <section className={`mt-6 ${a.card} border-warn`} aria-labelledby="break-glass-heading">
        <h2 id="break-glass-heading" className={a.h2}>
          Break-glass access to this client&apos;s numbers
        </h2>
        <p className={`mt-1 text-sm ${a.muted}`}>
          Staff can&apos;t read a client&apos;s numbers. If a support case needs it, open time-limited access
          with a written reason. It covers you and this client only, ends by itself, and is written to the
          audit log.
        </p>
        {canSupport ? (
          <ActionForm
            action={openBreakGlassAction}
            submitLabel="Open access"
            pendingLabel="Opening…"
            className="mt-4 space-y-3"
            buttonClassName={a.button}
          >
            <input type="hidden" name="company_id" value={company.id} />
            <div>
              <label htmlFor="reason" className={a.label}>
                Reason
              </label>
              <input
                id="reason"
                name="reason"
                required
                minLength={10}
                maxLength={500}
                placeholder="For example: support ticket 123, the founder asked us to check the first sync"
                className={`mt-1 ${a.input}`}
              />
            </div>
            <div className="max-w-40">
              <label htmlFor="minutes" className={a.label}>
                For how long
              </label>
              <select id="minutes" name="minutes" defaultValue="60" className={`mt-1 ${a.input}`}>
                <option value="15">15 minutes</option>
                <option value="60">1 hour</option>
                <option value="240">4 hours</option>
              </select>
            </div>
          </ActionForm>
        ) : (
          <p className="mt-3 text-sm">Sales staff can&apos;t open break-glass access.</p>
        )}

        {accesses && accesses.length > 0 ? (
          <table className="mt-5 w-full border-collapse" data-testid="break-glass-table">
            <thead>
              <tr>
                <th className={a.th}>Opened (UTC)</th>
                <th className={a.th}>Reason</th>
                <th className={a.th}>State</th>
                <th className={a.th}></th>
              </tr>
            </thead>
            <tbody>
              {accesses.map((access) => {
                const active = isBreakGlassOpen(access);
                return (
                  <tr key={access.id}>
                    <td className={a.td}>{formatDate(access.opened_at)}</td>
                    <td className={a.td}>{access.reason}</td>
                    <td className={a.td}>
                      {active ? (
                        <Badge tone="amber">Open until {formatDate(access.expires_at)}</Badge>
                      ) : (
                        <Badge>{access.closed_at ? 'Closed' : 'Ended'}</Badge>
                      )}
                    </td>
                    <td className={a.td}>
                      {active ? (
                        <ActionForm
                          action={closeBreakGlassAction}
                          submitLabel="Close now"
                          pendingLabel="Closing…"
                          className=""
                          buttonClassName={a.buttonQuiet}
                        >
                          <input type="hidden" name="access_id" value={access.id} />
                          <input type="hidden" name="company_id" value={company.id} />
                        </ActionForm>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </section>
    </main>
  );
}
