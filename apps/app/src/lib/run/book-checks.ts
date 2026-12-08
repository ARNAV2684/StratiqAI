/**
 * The checks on the books that every run saves (Health Check and Alerts: "What Nova checked"). A check whose
 * rows the run doesn't hold wasn't run, so it is left out: never shown as passed, never as failed.
 *
 * Pure: saved rows looked up and written in words (rule 6).
 */
import { AS_OF, findResult, type SavedRun } from '@stratiq/mock-run';
import { bp, cents, count, monthLong } from '@stratiq/ui/nova';

export interface BookCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

const many = (n: number, one: string, more: string) => `${count(n)} ${n === 1 ? one : more}`;

export function bookChecks(run: SavedRun, month: string): BookCheck[] {
  const v = (metric: string, period: string) => findResult(run, metric, period)?.value ?? null;
  const name = monthLong(month);
  const rolls = v('rollforward_breaks', AS_OF);
  const pnl = v('pnl_tieout_mismatches', AS_OF);
  const cash = v('cash_tieout_mismatches', AS_OF);
  const gapWarn = v('revenue_check_warn', month);
  const gap = v('revenue_check_gap', month);
  const loose = v('uncategorised_flag', month);
  const twins = v('possible_duplicate_pairs', AS_OF);
  const lines = v('non_usd_ledger_lines', AS_OF);
  const invoices = v('non_usd_stripe_invoices', AS_OF);
  const checks: (BookCheck | null)[] = [
    rolls === null
      ? null
      : {
          id: 'rollforward',
          label: 'The ledger rolls forward month to month',
          ok: rolls === 0,
          detail: many(rolls, 'break', 'breaks'),
        },
    pnl === null
      ? null
      : {
          id: 'pnl',
          label: 'The P&L matches QuickBooks’ own report',
          ok: pnl === 0,
          detail: many(pnl, 'mismatch', 'mismatches'),
        },
    cash === null
      ? null
      : {
          id: 'cash',
          label: 'Cash matches QuickBooks’ balance sheet',
          ok: cash === 0,
          detail: many(cash, 'mismatch', 'mismatches'),
        },
    gapWarn === null
      ? null
      : {
          id: 'revenue',
          label: `${name} revenue agrees with MRR`,
          ok: gapWarn === 0,
          detail:
            gapWarn === 0
              ? 'Within the expected range'
              : gap === null
                ? 'Further apart than expected'
                : `${cents(gap)} apart`,
        },
    loose === null
      ? null
      : {
          id: 'uncategorised',
          label: `Under 10% of ${name} spending is uncategorised`,
          ok: loose === 0,
          detail: `${bp(v('uncategorised_share', month))} uncategorised`,
        },
    twins === null
      ? null
      : {
          id: 'duplicates',
          label: 'No look-alike payments',
          ok: twins === 0,
          detail: many(twins, 'possible duplicate', 'possible duplicates'),
        },
    lines === null && invoices === null
      ? null
      : {
          id: 'dollars',
          label: 'Every record is in US dollars',
          ok: (lines ?? 0) === 0 && (invoices ?? 0) === 0,
          detail: `${many(lines ?? 0, 'ledger line', 'ledger lines')} and ${many(invoices ?? 0, 'Stripe invoice', 'Stripe invoices')} left out`,
        },
  ];
  return checks.filter((c): c is BookCheck => c !== null);
}
