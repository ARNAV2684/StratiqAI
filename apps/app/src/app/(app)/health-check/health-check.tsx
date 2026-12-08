'use client';
/**
 * Health Check (S2.2.5), from Nova's: the company's vital signs, then the checks Nova ran on the books.
 * V1 measures what the engine computes (rules.md); Nova's demo metrics that need data V1 doesn't read yet
 * (gross margin, NRR, CAC payback, burn multiple) are shown as arriving later. Every figure is a run value.
 *
 * The redesign, step 4 (8 Dec 2026): revenue against spending leads, on dark glass.
 */
import { AS_OF, findResult, seriesOf, type SavedRun, type Unit } from '@stratiq/mock-run';
import {
  ArrivesLater,
  PageHeader,
  StatusChip,
  bp,
  cents,
  count,
  Figures,
  formatValue,
  monthCount,
  monthLong,
  monthShort,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { CheckCircle2, AlertTriangle } from '@stratiq/ui/nova/kit';
import { useSearchParams } from 'next/navigation';
import { PartsRing, Spark, Zones } from '@/components/charts/charts';
import { SpeedBars } from '@/components/charts/speed-bars';
import { Smoke } from '@/components/look/smoke';
import { NotReadyYet } from '@/components/nova/not-ready';
import { Words } from '@/components/nova/words';
import { useRun } from '@/components/nova/run-context';
import { InsightChip, InsightMore } from '@/components/nova/insights/key-insights';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { signedRate } from '@/lib/forecast/case-assumption';
import { allInsights, type KeyInsight } from '@/lib/insights/key-insights';
import { cashFlowPositiveMonth, lastsWholeForecast } from '@/lib/format/month-words';
import { hasRunFacts } from '@/lib/run/company-run';
import { parseView, previousMonth, rangeMonths } from '@/lib/shell/date-range';

/** "vs Sep: $20,800 · +3.2%", from the saved months; nothing when last month has no MRR. */
function MrrAgainstLastMonth({ run, month }: { run: SavedRun; month: string }) {
  const previous = previousMonth(month);
  const before = findResult(run, 'mrr', previous)?.value ?? null;
  const growth = findResult(run, 'mrr_growth', month);
  if (before === null) return null;
  const g = growth && growth.unit !== 'unavailable' ? growth.value : null;
  return (
    <p className="mt-2xs text-xs text-muted" data-slot="mrr-vs-last-month">
      vs {monthShort(previous)}: <span className="num text-ink-2">{cents(before)}</span>
      {g !== null && (
        <>
          {' · '}
          <span className={`num ${g > 0 ? 'text-ok' : g < 0 ? 'text-bad' : 'text-ink-2'}`}>
            {g > 0 ? '+' : ''}
            {bp(g)}
          </span>
        </>
      )}
    </p>
  );
}

/** The badge's own zones (the engine's `healthBadge`), in months of runway on the base case. */
const ZONES_AHEAD = [
  { to: 12, name: 'Act now', cls: 'z-act' },
  { to: 18, name: 'Not yet', cls: 'z-watch' },
  { to: 24, name: 'Healthy', cls: 'z-ok' },
];
const ZONES_BEHIND = [
  { to: 18, name: 'Act now', cls: 'z-act' },
  { to: 24, name: 'Watch', cls: 'z-watch' },
];

/** Review fix 12 (6 Dec 2026): which grows faster, and whether the runway leaves time for it. */
function RevenueVsSpending({ run, insight, digits }: { run: SavedRun; insight: KeyInsight; digits: number }) {
  const at = (m: string) => findResult(run, m, AS_OF, 'base')?.value ?? null;
  const revenue = at('growth_revenue_raw');
  const cost = at('growth_cost_raw');
  const months = at('projected_runway_months_from_now');
  const never = cashFlowPositiveMonth(run, 'base') !== null;
  const lasts = never || lastsWholeForecast(run, 'base') || months === null;
  const words = never ? 'Never runs out' : lasts ? '24+ months' : monthCount(months);
  return (
    <section
      data-nova="health-badge"
      className="panel deep plasma card"
      style={{ ['--smoke' as string]: 0.28 }}
    >
      <Smoke />
      <div className="card-h">
        <h2>{insight.title}</h2>
        <InsightChip insight={insight} />
      </div>
      <p className="sub">Which grows faster, and whether the runway leaves time for it.</p>
      <div className="pulse">
        <div className="min-w-0">
          <SpeedBars
            bars={[
              {
                name: 'Revenue, a month',
                size: revenue ?? 0,
                text: signedRate(revenue, digits),
                fill: 'var(--ice)',
              },
              { name: 'Spending, a month', size: cost ?? 0, text: signedRate(cost, digits), fill: '#ffffff' },
            ]}
          />
          <p className="mt-md text-sm leading-relaxed text-ink">
            <Figures text={insight.what} />
          </p>
        </div>
        <div className="min-w-0">
          <h3 className="text-md">Months of money on the base case</h3>
          <Zones
            months={lasts ? 24 : (months ?? 0)}
            words={words}
            zones={(revenue ?? 0) > (cost ?? 0) ? ZONES_AHEAD : ZONES_BEHIND}
            label={`Months of money on the base case: ${words}.`}
          />
        </div>
      </div>
      <InsightMore insight={insight} />
    </section>
  );
}

interface Vital {
  metric: string;
  label: string;
  /** The plain line, for the range's last whole month ("October 2026"). */
  plain: (month: string) => string;
}

/**
 * S9 piece F: every vital reads the range's last whole month and names it (Arnav, 1 Dec 2026: "Follow the
 * date range"). Before, they read the practice months (November so far, October) by name.
 */
const VITALS: Vital[] = [
  { metric: 'mrr', label: 'MRR', plain: (m) => `Recurring revenue each month, in ${m} (full month)` },
  { metric: 'arr', label: 'ARR', plain: () => 'MRR × 12: the yearly pace' },
  {
    metric: 'active_customers',
    label: 'Paying customers',
    plain: (m) => `Customers with a subscription in ${m}`,
  },
  {
    metric: 'customer_churn_rate',
    label: 'Customer churn',
    plain: (m) => `Share of customers who left in ${m} (full month)`,
  },
  { metric: 'mrr_churn_rate', label: 'MRR churn', plain: (m) => `Share of MRR lost in ${m} (full month)` },
  {
    metric: 'top_customer_concentration',
    label: 'Biggest customer',
    plain: () => 'Share of MRR from your largest customer',
  },
  {
    metric: 'top5_concentration',
    label: 'Top five customers',
    plain: () => 'Share of MRR from your five largest',
  },
  {
    metric: 'gross_burn',
    label: 'Gross Burn',
    plain: (m) => `What it cost to run the company in ${m} (full month)`,
  },
];

function unitOf(run: SavedRun, metric: string, period: string): Unit {
  return findResult(run, metric, period)?.unit ?? 'unavailable';
}

export function HealthCheck() {
  const run = useRun();
  const [rateDigits] = useRateDigits();
  const range = rangeMonths(parseView(useSearchParams()).range, run.company.data_as_of);
  const month = range.to;
  // Polish item 7 (4 Dec 2026): the month with its year, "October 2026".
  const monthName = monthLong(month);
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
      label: `${monthName} revenue agrees with MRR`,
      ok: v('revenue_check_warn', month) === 0,
      detail: 'Within the expected range',
    },
    {
      label: `Under 10% of ${monthName} spending is uncategorised`,
      ok: v('uncategorised_flag', month) === 0,
      detail: `${bp(v('uncategorised_share', month))} uncategorised`,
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
  // The practice story (its cancellations) is told from the run's revenue insight, with the insight's months.
  const revenue = hasRunFacts(run) ? run.facts.insights.find((i) => i.area === 'revenue') : undefined;

  usePageBriefing('health', [
    {
      anchor: 'vitals',
      // The practice story (two cancellations) is the practice company's alone.
      text: revenue
        ? `Here are our vital signs. MRR is ${cents(v('mrr', revenue.period), { compact: true })}${revenue.in_flight ? ' so far' : ''} in ${monthLong(revenue.period)}, ${revenue.change < 0 ? 'down' : 'up'} from ${cents(v('mrr', revenue.previous_period), { compact: true })}${revenue.change < 0 ? ", so that's the one I'd watch" : ''}.`
        : 'Here are our vital signs, straight from your saved numbers.',
    },
    {
      anchor: 'checks',
      text: hasRunFacts(run)
        ? `Before showing you any of this, I ran ${checks.length} checks on the books. ${passed} passed, and the rest are waiting for you in Alerts.`
        : 'The checks Nova runs on your books arrive with your next numbers.',
    },
  ]);

  const trend = allInsights(run, rateDigits).find((i) => i.id === 'trend');
  return (
    <div className="stack">
      <PageHeader
        title="How healthy is the business?"
        sub={`Your vital signs from the books and Stripe for ${monthLong(month)}, and the checks Nova ran before showing any of them.`}
      />
      {trend && <RevenueVsSpending run={run} insight={trend} digits={rateDigits} />}
      <section data-nova="vitals" className="grid gap-sm">
        <div className="sec">
          <h2>Vital signs</h2>
          <p className="sub">{monthName}</p>
        </div>
        <div className="panels sm:grid-cols-2 xl:grid-cols-4">
          {VITALS.map((m) => {
            const value = v(m.metric, month);
            const s = seriesOf(run, m.metric)
              .filter((r) => r.period >= range.from && r.period <= range.to)
              .map((r) => r.value ?? 0);
            return (
              <article key={m.metric} className="flex flex-col p-lg">
                <h3 className="text-md">{m.label}</h3>
                <p className="text-xs text-muted">{m.plain(monthName)}</p>
                <div className="num mt-sm text-3xl tracking-[-0.03em] text-ink">
                  {formatValue(value, unitOf(run, m.metric, month))}
                </div>
                {/* Review fix 11 (6 Dec 2026): MRR against last month, from the saved MRR and MRR growth. */}
                {m.metric === 'mrr' && <MrrAgainstLastMonth run={run} month={month} />}
                <div className="mt-auto pt-sm">
                  <Spark values={s} h={56} area />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <Words
        words={[
          ['MRR', 'Monthly recurring revenue: what customers pay you every month on their plans.'],
          ['ARR', 'Annual recurring revenue: MRR × 12, the yearly pace.'],
          ['Churn', 'Customers, or MRR, that left during the month.'],
          ['Gross Burn', 'What it cost to run the company in the month, before any money in.'],
          ['Runway', 'How many months the cash in the bank lasts.'],
        ]}
      />

      {!hasRunFacts(run) && (
        <section data-nova="checks">
          {/* Review fix 17 (6 Dec 2026): "Coming soon" on What Nova checked. */}
          <NotReadyYet title="What Nova checked" as="h2" label="Coming soon">
            The checks Nova runs on your books (revenue against MRR, uncategorised spending and the rest) are
            coming soon.
          </NotReadyYet>
        </section>
      )}
      {hasRunFacts(run) && (
        <section data-nova="checks" className="panel card">
          <div className="flex flex-wrap items-center justify-between gap-xs">
            <h2 className="text-lg">What Nova checked</h2>
            <StatusChip tone={passed === checks.length ? 'gain' : 'warn'}>
              <span className="num">{passed}</span> of <span className="num">{checks.length}</span> passed
            </StatusChip>
          </div>
          <div className="mt-md grid items-center gap-lg md:grid-cols-[200px_minmax(0,1fr)]">
            <PartsRing
              parts={checks.map((c) => c.ok)}
              words={`${passed}/${checks.length}`}
              label={`${passed} of ${checks.length} checks passed`}
            />
            <ul>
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
          </div>
        </section>
      )}

      <div className="grid gap-md md:grid-cols-2">
        <ArrivesLater title="Gross margin, NRR, CAC payback, burn multiple" when="after V1">
          Nova’s demo showed these from payroll, CRM and bank data. V1 reads QuickBooks and Stripe only, so
          they come back with those connections.
        </ArrivesLater>
      </div>
    </div>
  );
}
