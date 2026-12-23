import { isPlanCode, PLAN_CODES, PLAN_LABELS, type Row } from '@stratiq/db';
import { editClientAction, setClientStatusAction } from '@/app/admin/(console)/actions';
import { ActionForm } from '@/components/action-form';
import { a } from './ui';

const NOW: Record<string, string> = {
  paused: 'Paused. We don’t read their data by ourselves or send the morning email. They can still sign in.',
  closed: 'Closed. Nobody at this company can open it. Their data is kept.',
};

/** Edit a client's name and plan; pause, close or reopen it. Admin and sales (24 Dec 2026). */
export function ManageClient({
  company,
}: {
  company: Pick<Row<'companies'>, 'id' | 'name' | 'plan_code' | 'status'>;
}) {
  const id = <input type="hidden" name="company_id" value={company.id} />;
  const change = (to: string, label: string, children?: React.ReactNode, danger = false) => (
    <ActionForm
      key={to}
      action={setClientStatusAction}
      submitLabel={label}
      pendingLabel="Saving…"
      className="space-y-3"
      buttonClassName={danger ? a.buttonDanger : a.buttonQuiet}
    >
      {id}
      <input type="hidden" name="to" value={to} />
      {children}
    </ActionForm>
  );
  const open = company.status !== 'paused' && company.status !== 'closed';

  return (
    <section className={`mt-6 ${a.card}`} aria-labelledby="manage-heading">
      <h2 id="manage-heading" className={a.h2}>
        Manage client
      </h2>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <ActionForm
          action={editClientAction}
          submitLabel="Save"
          pendingLabel="Saving…"
          buttonClassName={a.button}
        >
          {id}
          <div>
            <label htmlFor="client-name" className={a.label}>
              Company name
            </label>
            <input
              id="client-name"
              name="name"
              className={`mt-1 ${a.input}`}
              defaultValue={company.name}
              maxLength={160}
              required
            />
          </div>
          <div>
            <label htmlFor="client-plan" className={a.label}>
              Plan
            </label>
            {/* Keyed by the stored plan: after a save, React would otherwise put the old one back. */}
            <select
              key={company.plan_code}
              id="client-plan"
              name="plan"
              className={`mt-1 ${a.input}`}
              defaultValue={isPlanCode(company.plan_code) ? company.plan_code : ''}
              required
            >
              <option value="">Choose…</option>
              {PLAN_CODES.map((p) => (
                <option key={p} value={p}>
                  {PLAN_LABELS[p]}
                </option>
              ))}
            </select>
          </div>
        </ActionForm>

        <div className="space-y-5 text-sm">
          {open ? (
            <div className="space-y-2">
              <p className={a.muted}>
                Pausing stops our automatic reads and the morning email. They can still sign in.
              </p>
              {change('paused', 'Pause client')}
            </div>
          ) : (
            <div className="space-y-2">
              <p>{NOW[company.status]}</p>
              {change('open', 'Reopen client')}
            </div>
          )}
          {company.status !== 'closed' ? (
            <div className="space-y-2 border-t border-rule pt-4">
              <p className={a.muted}>
                Closing also stops everyone at the company from opening it. Nothing is deleted, and you can
                reopen it.
              </p>
              {change(
                'closed',
                'Close client',
                <label className="flex items-start gap-2">
                  <input type="checkbox" name="sure" className="mt-1" />
                  <span>I’m sure: nobody at {company.name} should be able to open it.</span>
                </label>,
                true,
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
