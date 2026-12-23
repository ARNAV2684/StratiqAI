import { COMPANY_ROLE_LABELS, type MembershipWithCompany } from '@stratiq/db';
import { switchCompanyAction } from '@/lib/auth/switch-company';

/**
 * The company switcher (security sprint SEC2.C, ADR-0106). Shows the active company's name. For someone in
 * several companies, "Switch company" under it opens a short list of the others, each a plain form posting to
 * `switchCompanyAction`, which checks the membership again on the server. A native disclosure: it works
 * without JavaScript and from the keyboard. Someone in one company sees just the name, as before.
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
      <summary className="flex min-h-[44px] cursor-pointer list-none flex-col items-start justify-center text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
        <span className="max-w-full truncate" data-slot="company-name">
          {active.company.name}
        </span>
        <span className="flex items-center gap-2xs whitespace-nowrap text-xs font-normal">
          <span className="link">Switch company</span>
          <span aria-hidden className="text-muted transition-transform group-open:rotate-180">
            ▾
          </span>
        </span>
      </summary>
      <div className="mt-2xs space-y-3xs" role="group" aria-label="Your other companies">
        <div className="text-[0.6875rem] text-muted">Switch to</div>
        {others.map((m) => (
          <form key={m.company_id} action={switchCompanyAction}>
            <input type="hidden" name="companyId" value={m.company_id} />
            <button
              type="submit"
              className="flex min-h-[44px] w-full flex-col items-start justify-center rounded-md px-xs py-3xs text-left text-sm text-ink hover:bg-[var(--glass)] focus-visible:outline focus-visible:outline-2"
            >
              <span className="max-w-full break-words">{m.company.name}</span>
              <span className="text-[0.6875rem] text-muted">{COMPANY_ROLE_LABELS[m.role]}</span>
            </button>
          </form>
        ))}
      </div>
    </details>
  );
}
