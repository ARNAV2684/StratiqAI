import { ChevronDown } from '@stratiq/ui/nova/kit';
import { COMPANY_ROLE_LABELS, type MembershipWithCompany } from '@stratiq/db';
import { switchCompanyAction } from '@/lib/auth/switch-company';
import { CompanyBadge, SwitchRow } from './switch-row';

/**
 * The company switcher (security sprint SEC2.C, ADR-0106), for someone in several companies: a glass card with
 * the active company and "Switch company", which opens a short list of the others. Each is a plain form posting to
 * `switchCompanyAction`, which checks the membership again on the server. A native disclosure: it works
 * without JavaScript and from the keyboard. Someone in one company has nothing to switch, so it shows nothing.
 *
 * The look is `.co-*` in pages.css: frosted glass in one quiet tone.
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
    // Keyed by the active company, so the card closes once another one is open.
    <details key={active.company_id} className={`co-switch ${className}`} data-slot="company-switcher">
      <summary>
        <CompanyBadge name={active.company.name} />
        <span className="min-w-0 flex-1">
          <span
            className="line-clamp-2 break-words text-sm font-semibold text-ink"
            data-slot="active-company"
          >
            {active.company.name}
          </span>
          <span className="block text-xs font-medium text-ink-2">Switch company</span>
        </span>
        <span className="co-chevron" aria-hidden>
          <ChevronDown size={14} />
        </span>
      </summary>
      <div className="co-list" role="group" aria-label="Your other companies">
        {others.map((m) => (
          <form key={m.company_id} action={switchCompanyAction}>
            <input type="hidden" name="companyId" value={m.company_id} />
            <SwitchRow name={m.company.name} role={COMPANY_ROLE_LABELS[m.role]} />
          </form>
        ))}
      </div>
    </details>
  );
}
