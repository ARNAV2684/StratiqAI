// Health Check: every finance concept, in founder language. One ledger, a row per number:
// the plain sentence leads, the finance term follows, why it matters and what to do sit beneath, the math one click away.
import { useState } from 'react';
import { BRAND } from '@/config/brand';
import { METRICS, type MetricDef } from '@/engine/catalog';
import Sparkline from '@/components/Sparkline';
import { MathReveal, PageHeader, Segmented, StatusChip } from '@/components/ui';
import { usePageBriefing } from '@/nova/usePageBriefing';
import { SNAP } from '@/engine/metrics';

const FOUNDER = ['runway', 'netBurn', 'moneyIn', 'growth', 'margin', 'churn', 'moneyOut', 'cash'];

const QUESTION: Record<string, string> = {
  runway: 'How long will our money last?',
  netBurn: 'Where is our money going?',
  moneyIn: 'How fast are we growing?',
  growth: 'Are we default alive?',
  margin: 'What is gross margin?',
  churn: 'What is churn?',
  moneyOut: 'How could we cut costs without layoffs?',
  cash: 'How long will our money last?',
  burnMultiple: 'What is burn multiple?',
  nrr: 'What is net revenue retention?',
  cacPayback: 'What is CAC?',
  ruleOf40: 'Are we default alive?',
  arr: 'What is ARR?',
};

function MetricRow({ m }: { m: MetricDef }) {
  return (
    <article data-nova={`metric-${m.id}`} className="grid gap-x-xl gap-y-md p-lg lg:grid-cols-[220px_minmax(0,1fr)_200px]">
      <div>
        <h2 className="text-lg">{m.short}</h2>
        <div className="mt-3xs text-sm text-muted">Finance term: {m.tech}</div>
        <div className="mt-sm">
          <StatusChip tone={m.status.tone}>{m.status.word}</StatusChip>
        </div>
      </div>
      <div className="min-w-0">
        <p className="max-w-[48ch] text-xl leading-[1.4] text-ink">{m.plain}</p>
        <dl className="mt-md grid gap-md sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-ink">Why it matters</dt>
            <dd className="mt-3xs text-sm text-ink-2">{m.why}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-ink">What to do</dt>
            <dd className="mt-3xs text-sm text-ink-2">{m.todo}</dd>
          </div>
        </dl>
        <div className="mt-md flex flex-wrap items-start gap-x-lg gap-y-xs">
          <MathReveal lines={m.math} trace={m.trace} />
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('nova:ask', { detail: QUESTION[m.id] ?? `What is ${m.tech}?` }))} className="link text-sm">
            Ask {BRAND.assistant}
          </button>
        </div>
      </div>
      <div className="flex flex-row items-end justify-between gap-sm lg:flex-col lg:items-end lg:justify-start">
        <div className="num whitespace-nowrap text-reading-s tracking-[-0.03em] text-ink">{m.value}</div>
        {m.spark && <Sparkline data={m.spark} width={120} height={32} color={m.status.tone === 'warn' ? 'var(--color-warn)' : 'var(--color-cool)'} />}
      </div>
    </article>
  );
}

export default function Health() {
  const [view, setView] = useState<'founder' | 'investor'>('founder');
  const list = view === 'founder' ? FOUNDER.map((id) => METRICS.find((m) => m.id === id)!) : METRICS.filter((m) => m.investor);

  usePageBriefing('health', [
    {
      anchor: 'metric-runway',
      title: 'Health check',
      text: `Every number here is explained the way I'd explain it over coffee: what it means, why it matters, and what to do. Most of our vitals look healthy.`,
    },
    {
      anchor: 'metric-netBurn',
      title: 'Worth watching',
      mood: 'alert',
      text: `The one I'd watch: we lost more money in October than in September. It's mostly a planned hire, but new spending should be tied to growth.`,
    },
    {
      anchor: 'health-toggle',
      title: 'Investor view',
      text: `Switch to the investor view to see what VCs will look at, like burn multiple. Ours is ${SNAP.burnMultiple.toFixed(1)}: we spend $${SNAP.burnMultiple.toFixed(2)} for every new dollar of yearly revenue.`,
    },
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Health Check"
        title="How healthy is the business?"
        sub="Every number explained in plain English first, the finance term second, and the math one click away."
        right={
          <div data-nova="health-toggle">
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { id: 'founder', label: 'Founder view' },
                { id: 'investor', label: 'What investors see' },
              ]}
            />
          </div>
        }
      />
      <div key={view} className="panels">
        {list.map((m) => (
          <MetricRow key={m.id} m={m} />
        ))}
      </div>
    </div>
  );
}
