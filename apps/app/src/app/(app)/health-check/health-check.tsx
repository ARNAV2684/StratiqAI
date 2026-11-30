'use client';
/**
 * Health Check (S2.2.5), from Nova's: the company's vital signs, then the checks Nova ran on the books.
 * V1 measures what the engine computes (rules.md); Nova's demo metrics that need data V1 doesn't read yet
 * (gross margin, NRR, CAC payback, burn multiple) are shown as arriving later. Every figure is a run value.
 */
import { AS_OF, findResult, seriesOf, type SavedRun, type Unit } from '@stratiq/mock-run';
import {
  ArrivesLater,
  HonestNote,
  PageHeader,
  Sparkline,
  StatusChip,
  bp,
  cents,
  count,
  Figures,
  formatValue,
  monthLong,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { CheckCircle2, AlertTriangle } from '@stratiq/ui/nova/kit';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';

interface Vital {
  metric: string;
  period: string;
  label: string;
  plain: string;
  open?: boolean;
}

const VITALS: Vital[] = [
  {
    metric: 'mrr',
    period: '2026-11',
    label: 'MRR',
    plain: 'Recurring revenue each month, so far in November',
    open: true,
  },
  { metric: 'arr', period: '2026-11', label: 'ARR', plain: 'MRR × 12: the yearly pace', open: true },
  {
    metric: 'active_customers',
    period: '2026-11',
    label: 'Paying customers',
    plain: 'Customers with a subscription today',
    open: true,
  },
  {
    metric: 'customer_churn_rate',
    period: '2026-11',
    label: 'Customer churn',
    plain: 'Share of customers who left this month',
    open: true,
  },
  {
    metric: 'mrr_churn_rate',
    period: '2026-11',
    label: 'MRR churn',
    plain: 'Share of MRR lost this month',
    open: true,
  },
  {
    metric: 'top_customer_concentration',
    period: '2026-10',
    label: 'Biggest customer',
    plain: 'Share of MRR from your largest customer',
  },
  {
    metric: 'top5_concentration',
    period: '2026-10',
    label: 'Top five customers',
    plain: 'Share of MRR from your five largest',
  },
  {
    metric: 'gross_burn',
    period: '2026-10',
    label: 'Gross Burn',
    plain: 'What it cost to run the company in October',
  },
];

function unitOf(run: SavedRun, metric: string, period: string): Unit {
  return findResult(run, metric, period)?.unit ?? 'unavailable';
}

export function HealthCheck() {
  const run = useRun();
  const v = (m: string, p: string) => findResult(run, m, p)?.value ?? null;
  const checks = [
    {
      label: 'The ledger rolls forward month to month',
      ok: v('rollforward_breaks', AS_OF) === 0,
      detail: `${count(v('rollforward_breaks', AS_OF))} breaks`,
    },
    {
      label: 'The P&L matches QuickBooks’ own report',
      ok: v('pnl_tieout_mismatches', AS_OF) === 0,
      detail: `${count(v('pnl_tieout_mismatches', AS_OF))} mismatches`,
    },
    {
      label: 'Cash matches QuickBooks’ balance sheet',
      ok: v('cash_tieout_mismatches', AS_OF) === 0,
      detail: `${count(v('cash_tieout_mismatches', AS_OF))} mismatches`,
    },
    {
      label: 'October revenue agrees with MRR',
      ok: v('revenue_check_warn', '2026-10') === 0,
      detail: 'Within the expected range',
    },
    {
      label: 'Under 10% of October spending is uncategorised',
      ok: v('uncategorised_flag', '2026-10') === 0,
      detail: `${bp(v('uncategorised_share', '2026-10'))} uncategorised`,
    },
    {
      label: 'No look-alike payments',
      ok: v('possible_duplicate_pairs', AS_OF) === 0,
      detail: `${count(v('possible_duplicate_pairs', AS_OF))} possible duplicate`,
    },
    {
      label: 'Every record is in US dollars',
      ok: (v('non_usd_ledger_lines', AS_OF) ?? 0) === 0 && (v('non_usd_stripe_invoices', AS_OF) ?? 0) === 0,
      detail: `${count(v('non_usd_ledger_lines', AS_OF))} ledger lines and ${count(v('non_usd_stripe_invoices', AS_OF))} Stripe invoice left out`,
    },
  ];
  const passed = checks.filter((c) => c.ok).length;

  usePageBriefing('health', [
    {
      anchor: 'vitals',
      // The practice story (two cancellations) is the practice company's alone.
      text: hasRunFacts(run)
        ? `Here are our vital signs. MRR is ${cents(v('mrr', '2026-11'), { compact: true })} so far in November. Two cancellations took it down from ${cents(v('mrr', '2026-10'), { compact: true })}, so that's the one I'd watch.`
        : 'Here are our vital signs, straight from your saved numbers.',
    },
    {
      anchor: 'checks',
      text: hasRunFacts(run)
        ? `Before showing you any of this, I ran ${checks.length} checks on the books. ${passed} passed, and the rest are waiting for you in Alerts.`
        : 'The checks Nova runs on your books arrive with your next numbers.',
    },
  ]);

  return (
    <div>
      <PageHeader
        title="How healthy is the business?"
        sub={`Your vital signs from the books and Stripe, as of ${monthLong(run.company.data_as_of.slice(0, 7))}, and the checks Nova ran before showing any of them.`}
      />
      <section data-nova="vitals">
        <div className="panels sm:grid-cols-2 xl:grid-cols-4">
          {VITALS.map((m) => {
            const value = v(m.metric, m.period);
            const s = seriesOf(run, m.metric)
              .slice(-12)
              .map((r) => r.value ?? 0);
            return (
              <article key={m.metric} className="flex flex-col p-lg">
                <h3 className="text-md">{m.label}</h3>
                <p className="text-xs text-muted">{m.plain}</p>
                <div className="mt-md flex items-end justify-between gap-xs">
                  <span className={`num text-3xl tracking-[-0.03em] text-ink ${m.open ? 'italic' : ''}`}>
                    {formatValue(value, unitOf(run, m.metric, m.period))}
                  </span>
                  {s.length > 1 && <Sparkline data={s} />}
                </div>
                <div className="mt-auto pt-xs">{m.open && <HonestNote state="open_month" />}</div>
              </article>
            );
          })}
        </div>
      </section>

      {!hasRunFacts(run) && (
        <section data-nova="checks" className="mt-xl">
          <NotReadyYet title="What Nova checked" as="h2">
            The checks on your books (revenue against MRR, uncategorised spending and the rest) arrive with
            your next numbers.
          </NotReadyYet>
        </section>
      )}
      {hasRunFacts(run) && (
        <section data-nova="checks" className="panel mt-xl p-lg">
          <div className="flex flex-wrap items-center justify-between gap-xs">
            <h2 className="text-lg">What Nova checked</h2>
            <StatusChip tone={passed === checks.length ? 'gain' : 'warn'}>
              <span className="num">{passed}</span> of <span className="num">{checks.length}</span> passed
            </StatusChip>
          </div>
          <ul className="mt-md">
            {checks.map((c) => (
              <li
                key={c.label}
                className="flex items-start justify-between gap-sm border-b border-rule py-xs last:border-b-0"
              >
                <span className="flex gap-xs">
                  {c.ok ? (
                    <CheckCircle2 size={16} aria-label="Passed" className="mt-[3px] shrink-0 text-ok" />
                  ) : (
                    <AlertTriangle
                      size={16}
                      aria-label="Needs a look"
                      className="mt-[3px] shrink-0 text-warn"
                    />
                  )}
                  <span>
                    <span className="block text-sm text-ink">{c.label}</span>
                    <span className="block text-xs text-muted">
                      <Figures text={c.detail} />
                    </span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-xl grid gap-md md:grid-cols-2">
        <ArrivesLater title="Gross margin, NRR, CAC payback, burn multiple" when="after V1">
          Nova’s demo showed these from payroll, CRM and bank data. V1 reads QuickBooks and Stripe only, so
          they come back with those connections.
        </ArrivesLater>
        <ArrivesLater title="Default alive" when="S9">
          Whether today’s growth reaches profit before the money runs out, worked out by the engine.
        </ArrivesLater>
      </div>
    </div>
  );
}
