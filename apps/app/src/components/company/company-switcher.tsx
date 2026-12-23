import { ChevronDown } from '@stratiq/ui/nova/kit';
import { COMPANY_ROLE_LABELS, type MembershipWithCompany } from '@stratiq/db';
import { switchCompanyAction } from '@/lib/auth/switch-company';

/**
 * The company switcher (security sprint SEC2.C, ADR-0106), for someone in several companies: a box with the
 * active company's name and "Switch", which opens a short list of the others. Each is a plain form posting to
 * `switchCompanyAction`, which checks the membership again on the server. A native disclosure: it works
 * without JavaScript and from the keyboard. Someone in one company has nothing to switch, so it shows nothing.
 *
 * It sits at the top of the menu, under the logo: at the foot it was below the fold on a laptop (Arnav,
 * 23 Dec 2026: "i have to scrolldown to see switch company button").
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
  if (others.length === 0) return null;
  return (
    <details className={`group shrink-0 ${className}`} data-slot="company-switcher">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-xs rounded-md border border-rule-2 bg-[var(--glass)] px-sm py-2xs text-ink hover:border-ink [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[0.6875rem] text-muted">Company</span>
          <span className="line-clamp-2 break-words text-sm font-semibold" data-slot="active-company">
            {active.company.name}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3xs text-xs font-medium">
          Switch
          <span className="visually-hidden"> company</span>
          <ChevronDown aria-hidden size={16} className="transition-transform group-open:rotate-180" />
        </span>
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
  );
}
