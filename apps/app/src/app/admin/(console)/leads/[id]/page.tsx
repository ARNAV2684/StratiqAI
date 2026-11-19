import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getLead,
  isLeadStage,
  isPlanCode,
  LEAD_STAGE_LABELS,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  listAuditForRow,
  PLAN_CODES,
  PLAN_LABELS,
} from '@stratiq/db';
import { ActionForm } from '@/components/action-form';
import { a, formatDate } from '@/components/admin/ui';
import { requireStaff } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { convertLeadAction, updateLeadAction } from '../../actions';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function describeChange(details: unknown): string {
  const d = (details ?? {}) as { changed?: string[]; status?: { from?: string; to?: string } | string };
  const parts: string[] = [];
  if (d.status && typeof d.status === 'object' && d.status.to)
    parts.push(`status: ${d.status.from ?? '—'} → ${d.status.to}`);
  const others = (d.changed ?? []).filter((c) => c !== 'status');
  if (others.length) parts.push(`changed: ${others.join(', ')}`);
  return parts.join(' · ');
}

/** Lead detail (S3.4.2, S3.4.3): the answers, notes and status, the history, and "Convert to client". */
export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const lead = await getLead(supabase, id);
  if (!lead) notFound();
  // Only staff admins may read the audit log; for others this comes back empty.
  const history = await listAuditForRow(supabase, 'leads', lead.id, 25);
  const canEdit = session.staffRole === 'admin' || session.staffRole === 'sales';
  const converted = Boolean(lead.converted_company_id);

  const facts: [string, string][] = [
    ['Work email', lead.work_email],
    ['Company', lead.company],
    ['Stage', isLeadStage(lead.stage) ? LEAD_STAGE_LABELS[lead.stage] : lead.stage],
    ['Plan they asked about', isPlanCode(lead.plan_interest) ? PLAN_LABELS[lead.plan_interest] : 'Not said'],
    ['Interested in a letter of intent', lead.loi_interest ? 'Yes' : 'No'],
    ['How they heard about us', lead.heard_from || 'Not said'],
    ['Received (UTC)', formatDate(lead.created_at)],
  ];

  return (
    <main>
      <p className="text-sm">
        <Link href="/admin/leads" className={a.link}>
          Leads
        </Link>{' '}
        / {lead.name}
      </p>
      <h1 className={`mt-1 ${a.h1}`}>{lead.name}</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className={a.card} aria-labelledby="answers-heading">
            <h2 id="answers-heading" className={a.h2}>
              What they told us
            </h2>
            <dl className="mt-3 grid grid-cols-[220px_1fr] gap-y-2 text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className={a.muted}>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {lead.challenge ? (
              <>
                <h3 className={`mt-4 text-sm ${a.muted}`}>Their biggest finance challenge</h3>
                <p className="mt-1 text-sm whitespace-pre-wrap">{lead.challenge}</p>
              </>
            ) : null}
          </section>

          <section className={a.card} aria-labelledby="work-heading">
            <h2 id="work-heading" className={a.h2}>
              Status and notes
            </h2>
            {canEdit ? (
              <ActionForm
                action={updateLeadAction}
                submitLabel="Save"
                pendingLabel="Saving…"
                className="mt-3 space-y-4"
                buttonClassName={a.button}
              >
                <input type="hidden" name="lead_id" value={lead.id} />
                <div className="max-w-xs">
                  <label htmlFor="status" className={a.label}>
                    Status
                  </label>
                  <select id="status" name="status" defaultValue={lead.status} className={`mt-1 ${a.input}`}>
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {LEAD_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="notes" className={a.label}>
                    Notes
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={6}
                    defaultValue={lead.notes}
                    maxLength={10000}
                    className={`mt-1 ${a.input}`}
                  />
                  <p className={`mt-1 text-xs ${a.muted}`}>
                    For the team only. Changes are logged (that a note changed, never its words).
                  </p>
                </div>
              </ActionForm>
            ) : (
              <p className={`mt-2 text-sm ${a.muted}`}>
                Support staff can read leads. Changing them needs the admin or sales role.
              </p>
            )}
          </section>

          {history.length > 0 ? (
            <section className={a.card} aria-labelledby="history-heading">
              <h2 id="history-heading" className={a.h2}>
                History
              </h2>
              <ol className="mt-3 space-y-1.5 text-sm" data-testid="lead-history">
                {history.map((h) => (
                  <li key={h.id}>
                    <span className={a.muted}>{formatDate(h.occurred_at)}</span> · {h.action}
                    {describeChange(h.details) ? ` · ${describeChange(h.details)}` : ''}
                    <span className={a.muted}> · by {h.actor_type}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        <aside>
          <section className={a.card} aria-labelledby="convert-heading">
            <h2 id="convert-heading" className={a.h2}>
              Convert to client
            </h2>
            {converted ? (
              <p className="mt-2 text-sm">
                Converted on {formatDate(lead.converted_at)}.{' '}
                <Link href={`/admin/clients/${lead.converted_company_id}`} className={a.link}>
                  Open the client
                </Link>
              </p>
            ) : canEdit ? (
              <>
                <p className={`mt-1 mb-3 text-sm ${a.muted}`}>
                  Creates the company &quot;{lead.company}&quot;, marks this lead closed (won), and emails{' '}
                  {lead.work_email} an invite to set their own password as the owner.
                </p>
                <ActionForm
                  action={convertLeadAction}
                  submitLabel="Convert and send invite"
                  pendingLabel="Converting…"
                  buttonClassName={a.button}
                >
                  <input type="hidden" name="lead_id" value={lead.id} />
                  <div>
                    <label htmlFor="plan" className={a.label}>
                      Plan
                    </label>
                    <select
                      id="plan"
                      name="plan"
                      defaultValue={isPlanCode(lead.plan_interest) ? lead.plan_interest : 'design-partner'}
                      className={`mt-1 ${a.input}`}
                    >
                      {PLAN_CODES.map((p) => (
                        <option key={p} value={p}>
                          {PLAN_LABELS[p]}
                        </option>
                      ))}
                    </select>
                  </div>
                </ActionForm>
              </>
            ) : (
              <p className={`mt-2 text-sm ${a.muted}`}>Converting a lead needs the admin or sales role.</p>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
