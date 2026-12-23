import { COMPANY_ROLE_LABELS, type CompanyRole } from '@stratiq/db';
import { resetTwoStepAction } from '@/app/admin/(console)/actions';
import { ActionForm } from '@/components/action-form';
import { a } from '@/components/admin/ui';

/** Security sprint SEC3.C · A lost phone: staff take two-step sign-in off one person's login, with a reason. */
export function ResetTwoStep({
  companyId,
  members,
  canReset,
}: {
  companyId: string;
  members: { user_id: string; email: string; role: CompanyRole }[];
  canReset: boolean;
}) {
  return (
    <section className={`mt-6 ${a.card} border-warn`} aria-labelledby="reset-two-step-heading">
      <h2 id="reset-two-step-heading" className={a.h2}>
        Lost phone
      </h2>
      <p className={`mt-1 text-sm ${a.muted}`}>
        If someone can&apos;t get their sign-in code any more, you can reset two-step sign-in for them. They
        are signed out everywhere, and only their password protects them until they set up a new phone. So
        first check it is really them: call them on a number you already had, never one from the request.
      </p>
      {!canReset ? (
        <p className="mt-3 text-sm">Sales staff can&apos;t reset two-step sign-in.</p>
      ) : members.length === 0 ? (
        <p className="mt-3 text-sm">Nobody has joined yet.</p>
      ) : (
        <ActionForm
          action={resetTwoStepAction}
          submitLabel="Reset two-step sign-in"
          pendingLabel="Resetting…"
          className="mt-4 space-y-3"
          buttonClassName={a.button}
        >
          <input type="hidden" name="company_id" value={companyId} />
          <div>
            <label htmlFor="reset-person" className={a.label}>
              Person
            </label>
            <select id="reset-person" name="user_id" required defaultValue="" className={`mt-1 ${a.input}`}>
              <option value="" disabled>
                Choose a person
              </option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.email} · {COMPANY_ROLE_LABELS[m.role]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="reset-reason" className={a.label}>
              Reason
            </label>
            <input
              id="reset-reason"
              name="reason"
              required
              minLength={10}
              maxLength={500}
              placeholder="For example: new phone, called back on the number from the contract"
              className={`mt-1 ${a.input}`}
            />
            <p className={`mt-1 text-xs ${a.muted}`}>
              Kept in the audit log, where the company&apos;s owner and admins can read it.
            </p>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="checked" required className="mt-1" />
            <span>I checked who is asking, and not only by email.</span>
          </label>
        </ActionForm>
      )}
    </section>
  );
}
