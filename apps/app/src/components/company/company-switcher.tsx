import { ChevronDown } from '@stratiq/ui/nova/kit';
import { COMPANY_ROLE_LABELS, type MembershipWithCompany } from '@stratiq/db';
import { switchCompanyAction } from '@/lib/auth/switch-company';
import { buttonSecondary } from '../styles';

/**
 * The company switcher (security sprint SEC2.C, ADR-0106). Shows the active company's name. For someone in
 * several companies, the "Switch company" button under it opens a short list of the others, each a plain form posting to
 * `switchCompanyAction`, which checks the membership again on the server. A native disclosure: it works
 * without JavaScript and from the keyboard. Someone in one company sees just the name, as before.
 *
 * At the foot of the menu it is laid out by the row it sits in (`className="contents"`): the name and "Sign out"
 * share the first line, and the button takes the whole line below.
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
      <div className="min-w-0 truncate text-sm font-medium text-ink" data-slot="company-name">
        {active.company.name}
      </div>
    );
  }
  return (
    <div className={className} data-slot="company-switcher">
      <div className="min-w-0 flex-1">
        <div className="text-[0.6875rem] text-muted">Company</div>
        <div className="truncate text-sm font-semibold text-ink" data-slot="company-name">
          {active.company.name}
        </div>
      </div>
      <details className="group order-last mb-xs mt-2xs basis-full">
        <summary
          className={`${buttonSecondary} min-h-[44px] w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
        >
          Switch company
          <ChevronDown
            aria-hidden
            size={16}
            className="shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="mt-xs space-y-2xs" role="group" aria-label="Your other companies">
          <div className="text-[0.6875rem] text-muted">Switch to</div>
          {others.map((m) => (
            <form key={m.company_id} action={switchCompanyAction}>
              <input type="hidden" name="companyId" value={m.company_id} />
              <button
                type="submit"
                className="flex min-h-[44px] w-full cursor-pointer flex-col items-start justify-center rounded-md border border-rule bg-[var(--glass)] px-sm py-2xs text-left text-sm font-medium text-ink hover:border-rule-2 focus-visible:outline focus-visible:outline-2"
              >
                <span className="max-w-full break-words">{m.company.name}</span>
                <span className="text-[0.6875rem] font-normal text-muted">{COMPANY_ROLE_LABELS[m.role]}</span>
              </button>
            </form>
          ))}
        </div>
      </details>
    </div>
  );
}
