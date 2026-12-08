/**
 * "What Nova checked": the run's checks on the books, each passed or needing a look (Health Check and Alerts).
 * The checks come from `bookChecks`; this only lists them.
 */
import { AlertTriangle, CheckCircle2 } from '@stratiq/ui/nova/kit';
import { Figures, StatusChip } from '@stratiq/ui/nova';
import type { BookCheck } from '@/lib/run/book-checks';

export const passedOf = (checks: readonly BookCheck[]): number => checks.filter((c) => c.ok).length;

/** "4 of 7 passed". */
export function PassedChip({ checks }: { checks: readonly BookCheck[] }) {
  const passed = passedOf(checks);
  return (
    <StatusChip tone={passed === checks.length ? 'gain' : 'warn'}>
      <span className="num">{passed}</span> of <span className="num">{checks.length}</span> passed
    </StatusChip>
  );
}

export function CheckList({ checks }: { checks: readonly BookCheck[] }) {
  return (
    <ul>
      {checks.map((c) => (
        <li key={c.id} className="flex gap-xs border-b border-rule py-xs last:border-b-0">
          {c.ok ? (
            <CheckCircle2 size={16} aria-label="Passed" className="mt-[3px] shrink-0 text-ok" />
          ) : (
            <AlertTriangle size={16} aria-label="Needs a look" className="mt-[3px] shrink-0 text-warn" />
          )}
          <span>
            <span className="block text-sm text-ink">{c.label}</span>
            <span className="block text-xs text-muted">
              <Figures text={c.detail} />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
