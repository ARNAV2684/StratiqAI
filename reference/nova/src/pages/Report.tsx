// Board Report: a monthly investor update Nova drafts from the books. Set on paper in both modes so it prints cleanly.
import { useRef } from 'react';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { Copy, Printer, ShieldCheck } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { money, months, pct } from '@/engine/format';
import { SERIES, SNAP } from '@/engine/metrics';
import { BASE } from '@/engine/projection';
import { PageHeader } from '@/components/ui';
import { useApp } from '@/state/app';
import { usePageBriefing } from '@/nova/usePageBriefing';

const KPIS = [
  ['Monthly subscription income (MRR)', money(SNAP.mrr), `+${pct(SNAP.mrrGrowthMoM)} MoM`],
  ['Annual run-rate (ARR)', money(SNAP.arr, { compact: true }), `${pct(SNAP.annualGrowth, 0)} annualised growth`],
  ['Paying customers', String(SNAP.customers), '+3 new, 1 churned'],
  ['Net revenue retention', pct(SNAP.nrr, 0), 'trailing 12 months'],
  ['Cash in bank', money(SNAP.cash, { compact: true }), '31 Oct 2026'],
  ['Net burn', money(SNAP.netBurn, { compact: true }), `${money(SNAP.avgNetBurn3, { compact: true })} 3-mo avg`],
  ['Runway', months(BASE.runway), `cash-out ${BASE.cashOutLabel}`],
  ['Gross margin', pct(SNAP.grossMargin, 0), 'after hosting & fees'],
];

export default function Report() {
  const toast = useApp((s) => s.toast);
  const doc = useRef<HTMLElement>(null);
  usePageBriefing('report', [
    {
      anchor: 'report-doc',
      title: 'Board report',
      text: `I drafted October's investor update from the books: headline numbers, wins, challenges and one clear ask. ${BRAND.accountant} has already verified the figures. Review it, then print or send.`,
    },
  ]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(doc.current?.innerText ?? '');
      toast('Copied as an email. Paste it into Gmail or Superhuman.', 'gain');
    } catch {
      toast('Your browser blocked the clipboard. Select the update and copy it instead.', 'warn');
    }
  };

  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Board Report"
          title="October investor update"
          sub={`Drafted by ${BRAND.assistant}. Every number is pulled from the math engine and checked by ${BRAND.accountant}. Edit anything before you send.`}
          right={
            <div className="flex flex-wrap gap-xs">
              <button type="button" className="btn" onClick={copy}>
                <Copy size={16} aria-hidden="true" /> Copy as email
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" /> Print or save PDF
              </button>
            </div>
          }
        />
      </div>

      <article ref={doc} data-nova="report-doc" className="mx-auto max-w-[860px] rounded-card border border-rule bg-print-paper p-xl text-print-ink md:p-2xl print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-md border-b border-print-rule pb-lg">
          <div>
            <h2 className="text-3xl">{BRAND.company} investor update</h2>
            <dl className="mt-xs space-y-3xs text-sm text-print-muted">
              <div className="flex gap-2xs">
                <dt>Month:</dt>
                <dd>October 2026</dd>
              </div>
              <div className="flex gap-2xs">
                <dt>To:</dt>
                <dd>{BRAND.investorLead} and angel investors</dd>
              </div>
              <div className="flex gap-2xs">
                <dt>From:</dt>
                <dd>{BRAND.founderFull}, CEO</dd>
              </div>
            </dl>
          </div>
          <div className="flex items-center gap-2xs text-sm font-medium text-print-ink">
            <ShieldCheck size={16} aria-hidden="true" /> Figures verified by {BRAND.accountant}
          </div>
        </header>

        <section className="mt-lg">
          <h3 className="text-lg">The short version</h3>
          <ul className="mt-xs list-disc space-y-2xs pl-lg text-md leading-relaxed marker:text-print-muted">
            <li>
              Monthly subscription income reached <b className="font-medium">{money(SNAP.mrr)}</b>, up {pct(SNAP.mrrGrowthMoM)}, our 12th straight month of growth.
            </li>
            <li>We hired a senior engineer (Maya) to ship the integrations customers keep asking for.</li>
            <li>
              <b className="font-medium">{months(BASE.runway)}</b> of runway on our current plan. We expect to raise a Series A in Q3 2027.
            </li>
          </ul>
        </section>

        <section className="mt-xl grid grid-cols-2 border-t border-print-rule md:grid-cols-4">
          {KPIS.map(([l, v, s]) => (
            <div key={l} className="border-b border-print-rule py-md pr-md">
              <div className="text-xs leading-tight text-print-muted">{l}</div>
              <div className="num mt-2xs text-xl tracking-[-0.02em]">{v}</div>
              <div className="text-xs text-print-muted">{s}</div>
            </div>
          ))}
        </section>

        <section className="mt-xl">
          <h3 className="text-lg">Monthly subscription income, last 12 months</h3>
          <div className="mt-sm h-[180px]" role="img" aria-label="Monthly subscription income for the last 12 months, rising every month">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart accessibilityLayer={false} data={SERIES.map((p) => ({ label: p.label, mrr: p.mrr }))} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fill: 'var(--color-print-muted)', fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'var(--color-print-rule)' }} />
                <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={{ fill: 'var(--color-print-muted)', fontSize: 12 }} tickLine={false} axisLine={false} width={52} />
                <Bar dataKey="mrr" fill="var(--color-print-ink)" radius={[2, 2, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="mt-xl grid gap-xl md:grid-cols-2">
          <section>
            <h3 className="text-lg">Wins</h3>
            <ul className="mt-xs list-disc space-y-xs pl-lg text-md leading-relaxed marker:text-print-muted">
              <li>Closed Summit Retail Group, our largest annual contract ($15K invoice going out this month).</li>
              <li>Brightwave Media expanded their plan (+$1,000/month).</li>
              <li>The 8% price increase in August is holding with no drop in close rate.</li>
            </ul>
          </section>
          <section>
            <h3 className="text-lg">Challenges</h3>
            <ul className="mt-xs list-disc space-y-xs pl-lg text-md leading-relaxed marker:text-print-muted">
              <li>Spending grew faster than revenue in October (one hire + a conference). Our burn multiple is {SNAP.burnMultiple.toFixed(1)}x; target is under 2x.</li>
              <li>{money(24_800)} of invoices are more than 30 days late; we’re collecting actively.</li>
            </ul>
          </section>
        </div>

        <section className="mt-xl border-t-2 border-print-ink pt-md">
          <h3 className="text-lg">Our ask</h3>
          <p className="mt-xs text-md leading-relaxed">Intros to heads of finance at logistics companies with 200 to 2,000 employees. They convert 2x better than any other segment for us.</p>
        </section>

        <footer className="mt-xl flex flex-wrap items-center justify-between gap-xs border-t border-print-rule pt-md text-xs text-print-muted">
          <span>
            Drafted by {BRAND.assistant} ({BRAND.product}) from QuickBooks, Stripe, Mercury and Gusto, reviewed by {BRAND.founder}
          </span>
          <span className="num">Generated 12 Nov 2026</span>
        </footer>
      </article>
    </div>
  );
}
