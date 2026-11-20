// Command Center: Arnav's vision sketch, built.
// One reading leads (months of money left) beside Nova's plain-English read; then last month, in vs out and this month's budget,
// cut from one surface; then the pinned vital signs as a row of readings.
import { motion, useReducedMotion } from 'framer-motion';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, CheckCircle2, FileText, Pin, ShieldCheck } from 'lucide-react';
import clsx from 'clsx';
import { BRAND, MONTH_PROGRESS } from '@/config/brand';
import { CATEGORY_LABEL, NOVEMBER_BUDGET, OCTOBER_VARIANCE_REASON } from '@/data/company';
import { categoryDeltas, LAST, planVsActual, PREV, SERIES, SNAP } from '@/engine/metrics';
import { CHECKS, CHECKS_ALL_PASS, CHECKS_PASSED, CHECKS_TOTAL, FLAGGED, SYNCED_AT } from '@/engine/checks';
import { TraceLink } from '@/components/SourceTrace';
import { money, months, pct } from '@/engine/format';
import { growthNeededToBeAlive, outcome, SCENARIOS } from '@/engine/projection';
import { METRICS, metricById, PINNABLE } from '@/engine/catalog';
import RunwayChart from '@/components/RunwayChart';
import Sparkline from '@/components/Sparkline';
import { CountUp, MathReveal, Modal, PageHeader, Segmented, StatusChip } from '@/components/ui';
import { useApp, type MetricId } from '@/state/app';
import { usePageBriefing } from '@/nova/usePageBriefing';

const CHANGE_REASON: Partial<Record<string, string>> = {
  payroll: 'Maya joined as a senior engineer',
  marketing: 'launch video and Product Hunt ads',
  hosting: 'more customer data processed',
  software: 'two new tools',
  other: 'fewer travel expenses',
  contractors: 'design contractor hours',
};

const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };

const ask = (q: string) => window.dispatchEvent(new CustomEvent('nova:ask', { detail: q }));

function TrustLine() {
  const [open, setOpen] = useState(false);
  return (
    <div data-nova="trust" className="mb-xl flex flex-wrap items-center gap-x-lg gap-y-xs border-y border-rule py-sm text-sm text-muted">
      <span>
        Books synced overnight at <span className="tabular text-ink-2">{SYNCED_AT}</span>
      </span>
      <span className={clsx('flex items-center gap-2xs', CHECKS_ALL_PASS ? 'text-ok' : 'text-warn')}>
        <ShieldCheck size={16} aria-hidden="true" /> {CHECKS_PASSED} of {CHECKS_TOTAL} checks passed
      </span>
      <span>
        {FLAGGED.length} items sent to {BRAND.accountant} for review
      </span>
      <button type="button" onClick={() => setOpen(true)} className="link ml-auto">
        See the checks
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="What I checked overnight">
        <p className="-mt-xs mb-md text-md text-ink-2">Before I tell you anything, I make sure the numbers agree with each other and with your bank, Stripe, Gusto and QuickBooks.</p>
        <ul>
          {CHECKS.map((c) => (
            <li key={c.label} className="flex items-start justify-between gap-sm border-b border-rule py-xs">
              <div className="flex gap-xs">
                <CheckCircle2 size={16} aria-hidden="true" className={clsx('mt-[3px] shrink-0', c.passed === c.count ? 'text-ok' : 'text-warn')} />
                <div>
                  <div className="text-sm text-ink">{c.label}</div>
                  <div className="text-xs text-muted">
                    {c.detail}
                    {c.live && ', computed live'}
                  </div>
                </div>
              </div>
              <span className="num shrink-0 text-sm text-ink-2">
                {c.passed}/{c.count}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-md rounded-card bg-warn-soft p-md">
          <h3 className="text-sm font-medium">I wasn’t sure, so I asked {BRAND.accountant}</h3>
          {FLAGGED.map((f) => (
            <p key={f.payee} className="mt-2xs text-sm text-ink-2">
              <span className="text-ink">{f.payee}</span> <span className="num">{money(f.amount)}</span>: {f.why}
            </p>
          ))}
        </div>
      </Modal>
    </div>
  );
}

function Hero() {
  const { scenario, setScenario } = useApp();
  const out = outcome(SCENARIOS[scenario]);
  const need = growthNeededToBeAlive(SCENARIOS.base.spendGrowth);
  return (
    <div className="panels xl:grid-cols-[minmax(0,1fr)_380px]">
      <section data-nova="hero-chart" className="p-lg md:p-xl">
        <h2 className="label">Months of money left, {SCENARIOS[scenario].label.toLowerCase()} path</h2>
        <div className="mt-xs flex items-baseline gap-sm">
          <span className="reading">{isFinite(out.runway) ? <CountUp value={out.runway} format={(n) => n.toFixed(1)} /> : '30+'}</span>
          <span className="text-xl text-ink-2">months</span>
        </div>
        <p className="mt-sm max-w-md text-md text-ink-2">
          {out.cashOutLabel ? (
            <>
              Money runs out around <span className="text-ink">{out.cashOutLabel}</span> if this path holds.
            </>
          ) : (
            <>On this path we never run out; we turn profitable in {out.breakEvenLabel}.</>
          )}
        </p>
        <div className="mt-xl flex flex-wrap items-center gap-x-md gap-y-xs border-t border-rule pt-md">
          <Segmented
            value={scenario}
            onChange={(v) => setScenario(v)}
            options={[
              { id: 'worst', label: 'Tough' },
              { id: 'base', label: 'Expected' },
              { id: 'best', label: 'Strong' },
            ]}
          />
          <span className="w-full min-w-0 text-sm text-muted sm:w-auto sm:flex-1">{SCENARIOS[scenario].plain}</span>
        </div>
        <div className="mt-md">
          <RunwayChart selected={scenario} />
        </div>
        <ul className="mt-xs flex flex-wrap items-center gap-x-lg gap-y-2xs text-sm text-muted" aria-label="Chart key">
          <li className="flex items-center gap-xs">
            <span aria-hidden="true" className="w-4 border-t-2 border-ink-2" /> Actual cash
          </li>
          <li className="flex items-center gap-xs">
            <span aria-hidden="true" className="w-4 border-t-2 border-cool" /> Projection
          </li>
          <li className="flex items-center gap-xs">
            <span aria-hidden="true" className="w-4 border-t border-dashed border-muted" /> Other paths
          </li>
        </ul>
      </section>

      <section data-nova="hero-read" className="flex flex-col p-lg md:p-xl">
        <h2 className="label">In plain English</h2>
        <p className="mt-sm text-xl leading-[1.4] text-ink">
          We have <span className="tabular">{money(SNAP.cash, { compact: true })}</span> in the bank and lose about <span className="tabular">{money(SNAP.netBurn, { compact: true })}</span> a month. Sales grow{' '}
          <span className="tabular">{pct(SNAP.revGrowth6)}</span> a month, so that loss is slowly shrinking.
        </p>
        <dl className="mt-lg">
          {[
            ['Money in the bank', money(SNAP.cash), 'Cash balance'],
            ['Lost last month', money(SNAP.netBurn), 'Net burn'],
            ['Simple math (no growth)', months(SNAP.simpleRunway), 'Cash ÷ 3-mo avg burn'],
          ].map(([a, b, c]) => (
            <div key={a} className="flex items-end justify-between gap-sm border-b border-rule py-sm first:border-t">
              <dt>
                <div className="text-sm text-ink">{a}</div>
                <div className="text-xs text-muted">{c}</div>
              </dt>
              <dd className="num text-md text-ink">{b}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-lg rounded-card bg-paper-3 p-md">
          <div className="flex items-center justify-between gap-xs">
            <h3 className="text-md">Default alive?</h3>
            <StatusChip tone="warn">Not yet</StatusChip>
          </div>
          <p className="mt-2xs text-sm text-ink-2">
            Growing <span className="tabular text-ink">{pct(need)}</span> a month instead of <span className="tabular">{pct(SCENARIOS.base.revGrowth)}</span> gets us to profit before the money runs out.
          </p>
        </div>
        <button type="button" onClick={() => ask('Are we default alive?')} className="btn mt-lg self-start">
          Ask {BRAND.assistant} why
        </button>
      </section>
    </div>
  );
}

function PreviousMonth() {
  const deltas = categoryDeltas().slice(0, 2);
  const r = LAST.record;
  const openTrace = useApp((st) => st.openTrace);
  return (
    <section data-nova="prev-month" className="flex flex-col p-lg">
      <div className="flex items-center justify-between gap-xs">
        <h2 className="text-lg">Last month, October</h2>
        <StatusChip tone="mute">Books closed</StatusChip>
      </div>
      <div className="mt-md space-y-sm">
        <Row label="Money in" tech="Revenue" value={money(LAST.revenue)} delta={LAST.revenue / PREV.revenue - 1} good="up" />
        <Row label="Money out" tech="Gross burn" value={money(LAST.spend)} delta={LAST.spend / PREV.spend - 1} good="down" />
        <Row label="We lost" tech="Net burn" value={money(LAST.netBurn)} delta={LAST.netBurn / PREV.netBurn - 1} good="down" />
      </div>
      <PlanVsActual />
      <div className="mt-lg">
        <h3 className="label mb-xs">What changed vs September</h3>
        <ul className="space-y-xs">
          {deltas.map((d) => (
            <li key={d.category} className="flex gap-sm text-sm">
              <span className={clsx('num w-[64px] shrink-0 text-right', d.delta > 0 ? 'text-bad' : 'text-ok')}>{money(d.delta, { sign: true, compact: true })}</span>
              <span className="text-ink-2">
                <button type="button" onClick={() => openTrace(d.category)} className="link" title="Trace to source">
                  {CATEGORY_LABEL[d.category]}
                </button>
                : {CHANGE_REASON[d.category] ?? 'normal variation'}
              </span>
            </li>
          ))}
          <li className="flex gap-sm text-sm">
            <span className="num w-[64px] shrink-0 text-right text-ok">
              +{r.newCustomers}/−{r.churnedCustomers}
            </span>
            <span className="text-ink-2">
              <span className="text-ink">Customers</span>: {r.customers} paying now
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
}

function PlanVsActual() {
  const p = planVsActual();
  const top = p.lines.filter((l) => l.diff > 0).slice(0, 2);
  return (
    <div data-nova="plan-actual" className="mt-lg rounded-card bg-paper-3 p-md">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-ink">Plan vs actual</h3>
        <TraceLink id="spend" label="Trace" />
      </div>
      <p className="mt-xs text-sm text-ink-2">
        We said we’d spend <span className="tabular text-ink">{money(p.spend.plan, { compact: true })}</span>. We spent <span className="tabular text-ink">{money(p.spend.actual, { compact: true })}</span>.
      </p>
      <p className="mt-2xs text-sm text-ink-2">
        We said we’d bring in <span className="tabular text-ink">{money(p.revenue.plan, { compact: true })}</span>. We brought in <span className="tabular text-ink">{money(p.revenue.actual, { compact: true })}</span>.
      </p>
      <ul className="mt-xs space-y-3xs text-sm text-muted">
        {top.map((l) => (
          <li key={l.category}>
            <span className="num text-bad">{money(l.diff, { sign: true, compact: true })}</span> {CATEGORY_LABEL[l.category].toLowerCase()}: {OCTOBER_VARIANCE_REASON[l.category] ?? 'over plan'}
          </li>
        ))}
        <li>
          <span className="num text-ok">{money(p.revenue.diff, { sign: true, compact: true })}</span> money in: {OCTOBER_VARIANCE_REASON.revenue}
        </li>
      </ul>
    </div>
  );
}

function Row({ label, tech, value, delta, good }: { label: string; tech: string; value: string; delta: number; good: 'up' | 'down' }) {
  const isGood = good === 'up' ? delta >= 0 : delta <= 0;
  const Icon = delta >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="flex items-end justify-between gap-sm">
      <div>
        <div className="text-md text-ink">{label}</div>
        <div className="text-xs text-muted">{tech}</div>
      </div>
      <div className="text-right">
        <div className="num text-lg text-ink">{value}</div>
        <div className={clsx('num flex items-center justify-end gap-3xs text-xs', isGood ? 'text-ok' : 'text-bad')}>
          <Icon size={14} aria-hidden="true" /> {pct(Math.abs(delta))} vs Sep
        </div>
      </div>
    </div>
  );
}

function InVsOut() {
  const data = SERIES.map((p) => ({ label: p.label, in: p.revenue, out: p.spend }));
  const ratioNow = SNAP.revenue / SNAP.spend;
  const ratioThen = SERIES[0].revenue / SERIES[0].spend;
  return (
    <section data-nova="in-out" className="flex flex-1 flex-col p-lg">
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <h2 className="text-lg">Money in vs money out</h2>
        <ul className="flex gap-md text-xs text-muted" aria-label="Chart key">
          <li className="flex items-center gap-2xs">
            <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-cool" />
            In
          </li>
          <li className="flex items-center gap-2xs">
            <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-rule-2" />
            Out
          </li>
        </ul>
      </div>
      <p className="mt-sm text-lg leading-snug text-ink">
        We now earn <span className="tabular">{Math.round(ratioNow * 100)}¢</span> for every $1 we spend, up from <span className="tabular">{Math.round(ratioThen * 100)}¢</span> a year ago.
      </p>
      <div className="mt-md min-h-[240px] flex-1" role="img" aria-label="Twelve months of money in against money out; money in grows every month.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: 'var(--color-rule)' }} interval={1} />
            <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={TICK} tickLine={false} axisLine={false} width={56} />
            <Tooltip
              cursor={{ fill: 'var(--color-paper-3)' }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as { in: number; out: number };
                return (
                  <div className="rounded-card border border-rule-2 bg-paper-2 px-sm py-xs text-sm">
                    <div className="text-xs text-muted">{label}</div>
                    <div className="mt-3xs flex gap-sm">
                      <span>
                        In <span className="num">{money(p.in)}</span>
                      </span>
                      <span>
                        Out <span className="num">{money(p.out)}</span>
                      </span>
                    </div>
                    <div className="text-ink-2">We lost {money(p.out - p.in)} this month.</div>
                  </div>
                );
              }}
            />
            <Bar dataKey="out" fill="var(--color-rule-2)" radius={[2, 2, 0, 0]} maxBarSize={14} />
            <Bar dataKey="in" fill="var(--color-cool)" radius={[2, 2, 0, 0]} maxBarSize={14} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function CurrentBudget() {
  const reduce = useReducedMotion();
  const total = NOVEMBER_BUDGET.reduce((a, b) => a + b.budget, 0);
  const spent = NOVEMBER_BUDGET.reduce((a, b) => a + b.spent, 0);
  return (
    <section data-nova="budget" className="flex flex-col p-lg">
      <div className="flex items-center justify-between gap-xs">
        <h2 className="text-lg">This month’s budget</h2>
        <span className="num text-xs text-muted">Day 12 of 30</span>
      </div>
      <div className="mt-sm flex items-baseline justify-between">
        <span className="num text-2xl text-ink">{money(spent, { compact: true })}</span>
        <span className="num text-sm text-muted">of {money(total, { compact: true })}</span>
      </div>
      <ul className="mt-md space-y-sm">
        {NOVEMBER_BUDGET.map((b) => {
          const used = b.spent / b.budget;
          const ahead = used > MONTH_PROGRESS + 0.2 && b.category !== 'rent' && b.category !== 'payroll';
          return (
            <li key={b.category} title={b.note}>
              <div className="mb-2xs flex items-center justify-between gap-xs text-sm">
                <span className={ahead ? 'text-ink' : 'text-ink-2'}>{CATEGORY_LABEL[b.category]}</span>
                {ahead ? <span className="chip chip-warn">Ahead of pace</span> : <span className="num text-xs text-muted">{pct(used, 0)}</span>}
              </div>
              <div className="relative h-1.5 overflow-hidden rounded-full bg-paper-3">
                <motion.div
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: Math.min(used, 1) }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className={clsx('h-full w-full origin-left rounded-full', ahead ? 'bg-warn' : 'bg-cool')}
                />
                <span aria-hidden="true" className="absolute bottom-0 top-0 w-px bg-ink" style={{ left: `${MONTH_PROGRESS * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-md text-sm text-muted">The tick marks where spending “should” be today (40% through the month).</p>
    </section>
  );
}

function VitalSigns() {
  const { pinned, setPinned } = useApp();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<MetricId[]>(pinned);
  return (
    <section data-nova="vitals" className="mt-2xl">
      <div className="mb-md flex items-end justify-between gap-sm">
        <h2 className="text-2xl">Vital signs</h2>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setDraft(pinned);
            setOpen(true);
          }}
        >
          <Pin size={14} aria-hidden="true" /> Pin metrics
        </button>
      </div>
      <div className={clsx('panels sm:grid-cols-2', pinned.length >= 4 ? 'xl:grid-cols-4' : pinned.length === 3 ? 'xl:grid-cols-3' : '')}>
        {pinned.map((id) => {
          const m = metricById(id);
          return (
            <article key={id} className="flex h-full flex-col p-lg">
              <div className="flex items-start justify-between gap-xs">
                <div>
                  <h3 className="text-md">{m.short}</h3>
                  <div className="text-xs text-muted">{m.tech}</div>
                </div>
                <StatusChip tone={m.status.tone}>{m.status.word}</StatusChip>
              </div>
              <div className="mt-md flex items-end justify-between gap-xs">
                <span className="num text-3xl tracking-[-0.03em] text-ink">{m.value}</span>
                {m.spark && <Sparkline data={m.spark} color={m.status.tone === 'warn' ? 'var(--color-warn)' : 'var(--color-cool)'} />}
              </div>
              <p className="mt-xs text-sm text-ink-2">{m.plain}</p>
              <div className="mt-auto pt-sm">
                <MathReveal lines={m.math} trace={m.trace} />
              </div>
            </article>
          );
        })}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Pin your vital signs">
        <p className="mb-md text-md text-ink-2">Pick up to 4 numbers to keep on your Command Center. {BRAND.assistant} explains each one in plain English.</p>
        <div className="grid gap-xs sm:grid-cols-2">
          {PINNABLE.map((id) => {
            const m = METRICS.find((x) => x.id === id)!;
            const on = draft.includes(id);
            const full = !on && draft.length >= 4;
            return (
              <button
                type="button"
                key={id}
                onClick={() => setDraft((d) => (on ? d.filter((x) => x !== id) : d.length < 4 ? [...d, id] : d))}
                className={clsx('rounded-pill border p-sm text-left transition-colors duration-short active:translate-y-px', on ? 'border-cool bg-cool-soft' : 'border-rule hover:border-muted', full && 'cursor-not-allowed opacity-55')}
                aria-pressed={on}
                aria-disabled={full}
              >
                <div className="text-sm font-medium text-ink">{m.short}</div>
                <div className="flex gap-xs text-xs text-muted">
                  <span>{m.tech}</span>
                  <span className="num">{m.value}</span>
                </div>
              </button>
            );
          })}
        </div>
        <div className="mt-lg flex items-center justify-between">
          <span className="num text-sm text-muted">{draft.length}/4 pinned</span>
          <div className="flex gap-xs">
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!draft.length}
              onClick={() => {
                setPinned(draft);
                setOpen(false);
              }}
            >
              Save
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

export default function Command() {
  const mk = NOVEMBER_BUDGET.find((b) => b.category === 'marketing')!;
  const pva = planVsActual();
  usePageBriefing('command', [
    {
      anchor: 'hero-chart',
      title: 'Morning briefing',
      text: `Good morning, ${BRAND.founder}. I synced the books overnight and all ${CHECKS_TOTAL} checks passed. We have ${money(SNAP.cash, { compact: true })} in the bank. If nothing changes, that lasts about ${months(outcome(SCENARIOS.base).runway)}, until ${outcome(SCENARIOS.base).cashOutLabel}.`,
      math: [`Cash ${money(SNAP.cash)}`, `Expected path: money in +${pct(SCENARIOS.base.revGrowth)}/mo, money out +${pct(SCENARIOS.base.spendGrowth)}/mo`],
    },
    {
      anchor: 'hero-read',
      title: 'In plain English',
      text: `We lose about ${money(SNAP.netBurn, { compact: true })} a month, which is normal for our stage. Because sales grow ${pct(SNAP.revGrowth6)} a month, that loss keeps shrinking. We're not "default alive" yet, but we're close.`,
    },
    {
      anchor: 'plan-actual',
      title: 'Last month',
      text: `October: we said we'd spend ${money(pva.spend.plan, { compact: true })} and we spent ${money(pva.spend.actual, { compact: true })}, mostly because Maya started three weeks early. The good news: we brought in ${money(pva.revenue.diff, { compact: true })} more than planned.`,
      math: [`Planned spend ${money(pva.spend.plan)}, actual ${money(pva.spend.actual)}, ${money(pva.spend.diff, { sign: true })}`, `Planned money in ${money(pva.revenue.plan)}, actual ${money(pva.revenue.actual)}, ${money(pva.revenue.diff, { sign: true })}`],
    },
    {
      anchor: 'in-out',
      title: 'The trend that matters',
      text: `Money coming in has grown every single month this year. We now earn ${Math.round((SNAP.revenue / SNAP.spend) * 100)} cents for every dollar we spend.`,
    },
    {
      anchor: 'budget',
      title: 'One thing to watch',
      mood: 'alert',
      text: `November marketing is already at ${pct(mk.spent / mk.budget, 0)} of budget, and we're only 12 days in. I'd hold new ad spend until December.`,
    },
    {
      anchor: 'command-bar',
      title: 'Ask me anything',
      text: `Thinking about a big decision? Just ask, for example whether we can afford two more engineers. I'll run the numbers.`,
      cta: { label: 'Ask: can we hire two engineers?', question: 'Can we afford to hire two engineers?' },
    },
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Command Center · October books closed"
        title={<>We’re healthy. {months(outcome(SCENARIOS.base).runway)} of money left.</>}
        sub={`Sales are up ${pct(SNAP.mrrGrowthMoM)} this month and customers are sticking. Spending rose faster than usual in October; ${BRAND.assistant} has two suggestions.`}
        right={
          <div className="flex flex-wrap gap-xs">
            <Link to="/report" className="btn">
              <FileText size={16} aria-hidden="true" /> Board report
            </Link>
            <button type="button" className="btn btn-primary" onClick={() => ask('Can we afford to hire two engineers?')}>
              Ask {BRAND.assistant}
            </button>
          </div>
        }
      />
      <TrustLine />
      <Hero />
      <div className="panels mt-xl lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)]">
        <PreviousMonth />
        <div className="order-last flex lg:col-span-2 xl:order-none xl:col-span-1">
          <InVsOut />
        </div>
        <CurrentBudget />
      </div>
      <VitalSigns />
    </div>
  );
}
