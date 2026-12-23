import Link from 'next/link';
import {
  countLeadsByStatus,
  isLeadStage,
  isLeadStatus,
  isPlanCode,
  LEAD_STAGES,
  LEAD_STAGE_LABELS,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  listLeads,
  PLAN_CODES,
  PLAN_LABELS,
} from '@stratiq/db';
import { a, formatDate, StatusBadge } from '@/components/admin/ui';
import { requireStaff } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/** Leads list (S3.4.2): a tab per status, a search box, and filters for stage and plan. */
export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireStaff();
  const canAdd = session.staffRole === 'admin' || session.staffRole === 'sales';
  const params = await searchParams;
  const status = isLeadStatus(one(params.status))
    ? (one(params.status) as (typeof LEAD_STATUSES)[number])
    : undefined;
  const stage = isLeadStage(one(params.stage)) ? one(params.stage) : '';
  const plan = isPlanCode(one(params.plan)) ? one(params.plan) : '';
  const q = one(params.q).slice(0, 80);

  const supabase = await createClient();
  const [leads, counts] = await Promise.all([
    listLeads(supabase, { status, search: q, stage: stage || undefined, plan: plan || undefined }),
    countLeadsByStatus(supabase),
  ]);
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  const tabHref = (s?: string) => {
    const next = new URLSearchParams();
    if (s) next.set('status', s);
    if (q) next.set('q', q);
    if (stage) next.set('stage', stage);
    if (plan) next.set('plan', plan);
    const query = next.toString();
    return query ? `/admin/leads?${query}` : '/admin/leads';
  };
  const tab = (active: boolean) => `btn btn-sm ${active ? 'btn-primary' : ''}`;

  return (
    <main>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={a.h1}>Leads</h1>
          <p className={`mt-1 ${a.muted}`}>
            Everyone who asked for early access on the website, and everyone our team added.
          </p>
        </div>
        {canAdd ? (
          <Link href="/admin/leads/new" className={a.button}>
            Add client
          </Link>
        ) : null}
      </div>

      <nav aria-label="Lead status" className="mt-5 flex flex-wrap gap-2">
        <Link href={tabHref()} className={tab(!status)} aria-current={!status ? 'page' : undefined}>
          All ({total})
        </Link>
        {LEAD_STATUSES.map((s) => (
          <Link
            key={s}
            href={tabHref(s)}
            className={tab(status === s)}
            aria-current={status === s ? 'page' : undefined}
          >
            {LEAD_STATUS_LABELS[s]} ({counts[s]})
          </Link>
        ))}
      </nav>

      <form method="get" action="/admin/leads" className="mt-4 flex flex-wrap items-end gap-3" role="search">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <div className="min-w-64 flex-1">
          <label htmlFor="q" className={a.label}>
            Search
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Name, email or company"
            className={`mt-1 ${a.input}`}
          />
        </div>
        <div>
          <label htmlFor="stage" className={a.label}>
            Stage
          </label>
          <select id="stage" name="stage" defaultValue={stage} className={`mt-1 ${a.input}`}>
            <option value="">Any stage</option>
            {LEAD_STAGES.map((s) => (
              <option key={s} value={s}>
                {LEAD_STAGE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="plan" className={a.label}>
            Plan interest
          </label>
          <select id="plan" name="plan" defaultValue={plan} className={`mt-1 ${a.input}`}>
            <option value="">Any plan</option>
            {PLAN_CODES.map((p) => (
              <option key={p} value={p}>
                {PLAN_LABELS[p]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={a.button}>
          Apply
        </button>
        {q || stage || plan ? (
          <Link href={status ? `/admin/leads?status=${status}` : '/admin/leads'} className={a.link}>
            Clear
          </Link>
        ) : null}
      </form>

      {leads.length === 0 ? (
        <p className={`mt-8 ${a.muted}`} data-testid="no-leads">
          No leads match.{' '}
          {total === 0
            ? 'New requests from the website form show up here.'
            : 'Try another tab or clear the filters.'}
        </p>
      ) : (
        <table className="mt-6 w-full border-collapse" data-testid="leads-table">
          <thead>
            <tr>
              <th className={a.th}>Name</th>
              <th className={a.th}>Company</th>
              <th className={a.th}>Stage</th>
              <th className={a.th}>Plan interest</th>
              <th className={a.th}>Status</th>
              <th className={a.th}>Received (UTC)</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id} data-lead-email={lead.work_email}>
                <td className={a.td}>
                  <Link href={`/admin/leads/${lead.id}`} className={a.link}>
                    {lead.name}
                  </Link>
                  <div className={`text-xs ${a.muted}`}>{lead.work_email}</div>
                </td>
                <td className={a.td}>{lead.company}</td>
                <td className={a.td}>
                  {isLeadStage(lead.stage) ? LEAD_STAGE_LABELS[lead.stage] : lead.stage}
                </td>
                <td className={a.td}>
                  {isPlanCode(lead.plan_interest) ? PLAN_LABELS[lead.plan_interest] : '—'}
                  {lead.loi_interest ? (
                    <div className={`text-xs ${a.muted}`}>Wants a letter of intent</div>
                  ) : null}
                </td>
                <td className={a.td}>
                  <StatusBadge
                    status={lead.status}
                    label={isLeadStatus(lead.status) ? LEAD_STATUS_LABELS[lead.status] : lead.status}
                  />
                </td>
                <td className={a.td}>{formatDate(lead.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
