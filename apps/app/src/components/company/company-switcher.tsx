import { COMPANY_ROLE_LABELS, type MembershipWithCompany } from '@stratiq/db';
import { switchCompanyAction } from '@/lib/auth/switch-company';

/**
 * The company switcher (security sprint SEC2.C, ADR-0106). Shows the active company's name; for someone in
 * several companies it opens a short list of the others, each a plain form posting to `switchCompanyAction`,
 * which checks the membership again on the server. A native disclosure: it works without JavaScript and
 * from the keyboard. Someone in one company sees just the name, as before.
 */
export function CompanySwitcher({
  active,
  memberships,
  className = '',
}: {
  active: MembershipWithCompany;
  memberships: MembershipWithCompany[];
  className?: string;
}) {
  const others = memberships.filter((m) => m.company_id !== active.company_id);
  if (others.length === 0) {
    return (
      <div className={`min-w-0 truncate text-sm font-medium text-ink ${className}`} data-slot="company-name">
        {active.company.name}
      </div>
    );
  }
  return (
    <details className={`group min-w-0 ${className}`} data-slot="company-switcher">
      <summary
        className="flex min-h-[44px] cursor-pointer list-none items-center gap-2xs text-sm font-medium text-ink [&::-webkit-details-marker]:hidden"
        aria-label={`${active.company.name}. Switch company`}
      >
        <span className="min-w-0 truncate" data-slot="company-name">
          {active.company.name}
        </span>
        <span aria-hidden className="text-xs text-muted transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="mt-2xs space-y-3xs" role="group" aria-label="Your other companies">
        <div className="text-[0.6875rem] text-muted">Switch to</div>
        {others.map((m) => (
          <form key={m.company_id} action={switchCompanyAction}>
            <input type="hidden" name="companyId" value={m.company_id} />
            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-between gap-xs rounded-md px-xs text-left text-sm text-ink hover:bg-[var(--glass)] focus-visible:outline focus-visible:outline-2"
            >
              <span className="min-w-0 truncate">{m.company.name}</span>
              <span className="shrink-0 text-[0.6875rem] text-muted">{COMPANY_ROLE_LABELS[m.role]}</span>
            </button>
          </form>
        ))}
      </div>
    </details>
  );
}
