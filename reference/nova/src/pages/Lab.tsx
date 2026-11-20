// Decision Lab: "What if…?" Layer decisions on a scenario and watch the runway move.
import { motion, useReducedMotion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Area, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BookmarkPlus, Minus, Plus, UserPlus, Landmark, UserMinus, Handshake, Scissors, Tag } from 'lucide-react';
import clsx from 'clsx';
import { BRAND } from '@/config/brand';
import { money, months, pct, projMonthLabel } from '@/engine/format';
import { SNAP } from '@/engine/metrics';
import { ENGINEER_COST, outcome, runwayWaterfall, SCENARIOS, type Decision, type DecisionKind, type ScenarioId } from '@/engine/projection';
import { PageHeader, Segmented, StatusChip } from '@/components/ui';
import { useApp } from '@/state/app';
import RunwayWaterfall from '@/components/RunwayWaterfall';
import { usePageBriefing } from '@/nova/usePageBriefing';

interface LeverDef {
  kind: DecisionKind;
  title: string;
  plain: string;
  icon: typeof UserPlus;
  amount: { min: number; max: number; step: number; label: string; fmt: (n: number) => string };
  effect: 'cost' | 'gain';
}

const LEVERS: LeverDef[] = [
  { kind: 'hire', title: 'Hire people', plain: 'Each person costs salary + taxes + benefits, every month.', icon: UserPlus, amount: { min: 6_000, max: 20_000, step: 500, label: 'Cost per person / month', fmt: (n) => money(n) }, effect: 'cost' },
  { kind: 'raise', title: 'Raise a round', plain: 'Investor money lands in the bank in one go.', icon: Landmark, amount: { min: 250_000, max: 6_000_000, step: 250_000, label: 'Amount raised', fmt: (n) => money(n, { compact: true }) }, effect: 'gain' },
  { kind: 'deal', title: 'Win a big customer', plain: 'Adds monthly subscription income from the start month.', icon: Handshake, amount: { min: 1_000, max: 20_000, step: 500, label: 'New monthly income', fmt: (n) => `${money(n)}/mo` }, effect: 'gain' },
  { kind: 'churn', title: 'Lose a customer', plain: 'Removes their monthly subscription income.', icon: UserMinus, amount: { min: 500, max: 10_000, step: 250, label: 'Monthly income lost', fmt: (n) => `${money(n)}/mo` }, effect: 'cost' },
  { kind: 'cut', title: 'Cut a cost', plain: 'Tools, events, office: anything that isn’t the team.', icon: Scissors, amount: { min: 500, max: 30_000, step: 250, label: 'Monthly saving', fmt: (n) => `${money(n)}/mo` }, effect: 'gain' },
  { kind: 'price', title: 'Raise prices', plain: 'A price increase applied to all monthly income.', icon: Tag, amount: { min: 0.02, max: 0.3, step: 0.01, label: 'Price increase', fmt: (n) => pct(n, 0) }, effect: 'gain' },
];

const DEFAULTS: Record<DecisionKind, Decision> = {
  hire: { kind: 'hire', enabled: false, amount: ENGINEER_COST, count: 2, start: 1 },
  raise: { kind: 'raise', enabled: false, amount: 2_500_000, count: 1, start: 6 },
  deal: { kind: 'deal', enabled: false, amount: 5_000, count: 1, start: 3 },
  churn: { kind: 'churn', enabled: false, amount: 1_800, count: 1, start: 2 },
  cut: { kind: 'cut', enabled: false, amount: 5_540, count: 1, start: 0 },
  price: { kind: 'price', enabled: false, amount: 0.08, count: 1, start: 2 },
};

function fromQuery(sp: URLSearchParams): Record<DecisionKind, Decision> {
  const d = structuredClone(DEFAULTS);
  if (sp.get('hire')) Object.assign(d.hire, { enabled: true, count: Number(sp.get('hire')), amount: Number(sp.get('cost')) || ENGINEER_COST });
  if (sp.get('cut')) Object.assign(d.cut, { enabled: true, amount: Number(sp.get('cut')) });
  if (sp.get('raise')) Object.assign(d.raise, { enabled: true, amount: Number(sp.get('raise')), start: Number(sp.get('raiseAt')) || 6 });
  return d;
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={clsx("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-short before:absolute before:-inset-[10px] before:content-['']", on ? "border-accent bg-accent" : "border-rule-2 bg-paper-3")}
    >
      <span className={clsx("h-4 w-4 rounded-full transition-transform duration-short ease-out", on ? "translate-x-[23px] bg-accent-ink" : "translate-x-[3px] bg-muted")} />
    </button>
  );
}

function LeverCard({ def, d, onChange }: { def: LeverDef; d: Decision; onChange: (d: Decision) => void }) {
  const Icon = def.icon;
  return (
    <li className={clsx("p-md transition-colors duration-short", d.enabled && "!bg-paper-3")}>
      <div className="flex items-start gap-sm">
        <Icon size={18} aria-hidden="true" className={clsx("mt-[3px] shrink-0", d.enabled ? "text-accent" : "text-muted")} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-sm">
            <h3 className="text-md">{def.title}</h3>
            <Toggle on={d.enabled} onClick={() => onChange({ ...d, enabled: !d.enabled })} label={def.title} />
          </div>
          <p className="mt-3xs text-sm text-muted">{def.plain}</p>
        </div>
      </div>
      {d.enabled && (
        <div className="mt-md space-y-sm pl-[30px]">
          {def.kind === "hire" && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-2">How many people</span>
              <div className="flex items-center gap-2xs">
                <button type="button" className="icon-btn border border-rule-2" aria-label="Fewer" onClick={() => onChange({ ...d, count: Math.max(1, d.count - 1) })}>
                  <Minus size={14} aria-hidden="true" />
                </button>
                <span className="num w-8 text-center text-lg text-ink">{d.count}</span>
                <button type="button" className="icon-btn border border-rule-2" aria-label="More" onClick={() => onChange({ ...d, count: Math.min(8, d.count + 1) })}>
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          <label className="block">
            <div className="mb-2xs flex justify-between text-sm">
              <span className="text-ink-2">{def.amount.label}</span>
              <span className="num text-ink">{def.amount.fmt(d.amount)}</span>
            </div>
            <input type="range" min={def.amount.min} max={def.amount.max} step={def.amount.step} value={d.amount} onChange={(e) => onChange({ ...d, amount: Number(e.target.value) })} className="range" />
          </label>
          <label className="flex items-center justify-between gap-sm text-sm">
            <span className="text-ink-2">{def.kind === "raise" ? "Money lands in" : "Starts in"}</span>
            <select value={d.start} onChange={(e) => onChange({ ...d, start: Number(e.target.value) })} className="field num w-auto text-sm">
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i}>
                  {projMonthLabel(i, true)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </li>
  );
}

function stepLabel(d: Decision) {
  switch (d.kind) {
    case 'hire': return `Hire ${d.count}`;
    case 'raise': return `Raise ${money(d.amount, { compact: true })}`;
    case 'deal': return 'Big customer';
    case 'churn': return 'Lose customer';
    case 'cut': return 'Cut costs';
    case 'price': return `Prices +${pct(d.amount, 0)}`;
  }
}

function verdict(before: number, after: number, cashOut: string | null, breakEven: string | null) {
  const delta = (isFinite(after) ? after : 30) - (isFinite(before) ? before : 30);
  const deltaText = Math.abs(delta) < 0.05 ? 'the same as today’s path' : `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} months vs. today’s path`;
  if (!isFinite(after) && breakEven) return { tone: 'gain' as const, word: 'Default alive', text: `With this plan we never run out of money; we turn profitable around ${breakEven}. That's ${deltaText}.` };
  if (!isFinite(after)) return { tone: 'gain' as const, word: 'Comfortable', text: `The money lasts more than 30 months (${deltaText}). We're still not profitable in that window, so growth has to catch up before the next raise.` };
  if (after >= 18) return { tone: 'gain' as const, word: 'Comfortable', text: `${months(after)} of money left (${deltaText}). Plenty of room. You can raise on your own timeline.` };
  if (after >= 12) return { tone: 'gain' as const, word: 'Safe', text: `${months(after)} of money left (${deltaText}). We stay above the 12-month line investors look for.` };
  if (after >= 9) return { tone: 'warn' as const, word: 'Workable', text: `${months(after)} of money left (${deltaText}). Doable, but we'd need to start raising almost immediately; money runs out around ${cashOut}.` };
  return { tone: 'risk' as const, word: 'Risky', text: `Only ${months(after)} left (${deltaText}). Money runs out around ${cashOut}. I wouldn't do this without a raise lined up first.` };
}

export default function Lab() {
  const [sp] = useSearchParams();
  const [decisions, setDecisions] = useState(() => fromQuery(sp));
  const [sc, setSc] = useState<ScenarioId>('base');
  const [custom, setCustom] = useState({ revGrowth: SCENARIOS.base.revGrowth, spendGrowth: SCENARIOS.base.spendGrowth });
  const { remember, toast } = useApp();
  const reduce = useReducedMotion();

  const scenario = sc === 'custom' ? custom : SCENARIOS[sc];
  const list = Object.values(decisions);
  const active = list.filter((d) => d.enabled);
  const before = useMemo(() => outcome(scenario), [scenario]);
  const after = useMemo(() => outcome(scenario, list), [scenario, list]);
  const v = verdict(before.runway, after.runway, after.cashOutLabel, after.breakEvenLabel);
  const changed = (isFinite(before.runway) ? before.runway.toFixed(1) : '30+') !== (isFinite(after.runway) ? after.runway.toFixed(1) : '30+');

  const span = Math.min(30, Math.max(18, Math.ceil(Math.max(isFinite(before.runway) ? before.runway : 30, isFinite(after.runway) ? after.runway : 30)) + 3));
  const data = before.points.slice(0, span).map((p, i) => ({ label: p.label, before: Math.max(p.cash, 0), after: Math.max(after.points[i].cash, 0) }));
  const coIdx = isFinite(after.runway) ? Math.floor(after.runway) : -1;

  usePageBriefing('lab', [
    {
      anchor: 'lab-levers',
      title: 'Decision Lab',
      text: active.length
        ? `I've loaded the plan you asked about. Flip any switch and I'll re-run the numbers instantly.`
        : `This is where we test decisions before we make them. Flip a switch (hire, raise, win or lose a customer) and I'll show what it does to our runway.`,
    },
    {
      anchor: 'lab-verdict',
      title: 'My read',
      text: v.text,
    },
    ...(active.length
      ? [
          {
            anchor: 'lab-waterfall',
            title: 'Step by step',
            text: (() => {
              const wf = runwayWaterfall(scenario, active);
              const f = (n: number) => (n >= 30 ? 'more than 30' : n.toFixed(1));
              const parts = wf.steps.map((st) => `${stepLabel(st.decision).toLowerCase()} ${st.to >= st.from ? 'adds' : 'costs'} ${Math.abs(st.to - st.from).toFixed(1)} months`);
              return `Read it left to right. Today we have ${f(wf.start)} months. ${parts.join(', ')}. We land at ${f(wf.end)} months.`;
            })(),
          },
        ]
      : []),
  ]);

  const describe = () =>
    active
      .map((d) => {
        const def = LEVERS.find((l) => l.kind === d.kind)!;
        return d.kind === 'hire' ? `hire ${d.count} (${money(d.amount)}/mo each) from ${projMonthLabel(d.start)}` : `${def.title.toLowerCase()} ${def.amount.fmt(d.amount)} from ${projMonthLabel(d.start)}`;
      })
      .join(', ');

  return (
    <div>
      <PageHeader
        eyebrow="Decision Lab"
        title="What if…?"
        sub={`Test a decision before you make it. ${BRAND.assistant} re-runs the math engine on every change.`}
        right={
          <Segmented
            value={sc}
            onChange={setSc}
            options={[
              { id: 'worst', label: 'Tough' },
              { id: 'base', label: 'Expected' },
              { id: 'best', label: 'Strong' },
              { id: 'custom', label: 'Custom' },
            ]}
          />
        }
      />
      <div className="grid items-start gap-xl xl:grid-cols-[400px_minmax(0,1fr)]">
        <div>
          <h2 className="mb-sm text-xl">Decisions to test</h2>
          {sc === 'custom' && (
            <div className="mb-md space-y-sm rounded-card bg-paper-3 p-md">
              <h3 className="text-md">Custom assumptions</h3>
              {(
                [
                  ['revGrowth', 'Money in grows (per month)', 0, 0.15],
                  ['spendGrowth', 'Money out grows (per month)', 0, 0.06],
                ] as const
              ).map(([k, label, min, max]) => (
                <label key={k} className="block">
                  <div className="mb-2xs flex justify-between text-sm">
                    <span className="text-ink-2">{label}</span>
                    <span className="num text-ink">{pct(custom[k])}</span>
                  </div>
                  <input type="range" min={min} max={max} step={0.001} value={custom[k]} onChange={(e) => setCustom({ ...custom, [k]: Number(e.target.value) })} className="range" />
                </label>
              ))}
            </div>
          )}
          <ul data-nova="lab-levers" className="panels">
            {LEVERS.map((def) => (
              <LeverCard key={def.kind} def={def} d={decisions[def.kind]} onChange={(d) => setDecisions((all) => ({ ...all, [def.kind]: d }))} />
            ))}
          </ul>
        </div>

        <div className="panels">
          <section className="p-lg md:p-xl">
            <div className="flex flex-wrap items-end justify-between gap-lg">
              <div>
                <h2 className="label">Months of money left</h2>
                {changed && (
                  <div className="num mt-xs text-lg text-muted line-through" aria-label={`Before: ${isFinite(before.runway) ? before.runway.toFixed(1) : '30+'} months`}>
                    {isFinite(before.runway) ? before.runway.toFixed(1) : '30+'}
                  </div>
                )}
                <div className={clsx('flex items-baseline gap-sm', !changed && 'mt-xs')}>
                  <motion.span key={after.runway.toFixed(1)} initial={reduce ? false : { opacity: 0.4 }} animate={{ opacity: 1 }} transition={{ duration: 0.22 }} className="reading">
                    {isFinite(after.runway) ? after.runway.toFixed(1) : '30+'}
                  </motion.span>
                  <span className="text-xl text-ink-2">months</span>
                </div>
              </div>
              <dl className="grid w-full grid-cols-2 gap-y-sm border-t border-rule sm:w-auto sm:grid-cols-3 sm:border-t-0">
                {[
                  ['Money runs out', after.cashOutLabel ?? 'Never'],
                  ['Lowest cash', money(Math.max(after.lowest.cash, 0), { compact: true })],
                  ['Profitable', after.breakEvenLabel ?? 'Not in 30 mo'],
                ].map(([k, val], i) => (
                  <div key={k} className={clsx('pt-sm pr-md sm:pt-0', i > 0 && 'sm:border-l sm:border-rule sm:pl-md')}>
                    <dt className="label text-xs">{k}</dt>
                    <dd className="num mt-2xs text-md text-ink">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="mt-lg h-[320px]" role="img" aria-label="Cash over time, today’s path against the path with your decisions">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 14, right: 10, left: 4, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' }} tickLine={false} axisLine={{ stroke: 'var(--color-rule)' }} interval="preserveStartEnd" minTickGap={48} />
                  <YAxis tickFormatter={(x) => money(x, { compact: true })} tick={{ fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' }} tickLine={false} axisLine={false} width={62} />
                  <Tooltip
                    cursor={{ stroke: 'var(--color-rule-2)' }}
                    contentStyle={{ background: 'var(--color-paper-2)', border: '1px solid var(--color-rule-2)', borderRadius: 10, fontSize: 13, color: 'var(--color-ink)' }}
                    labelStyle={{ color: 'var(--color-muted)', fontSize: 12 }}
                    formatter={(val, n) => [money(Number(val)), n === 'before' ? 'Today’s path' : 'With your decisions']}
                  />
                  <ReferenceLine x={projMonthLabel(11)} stroke="var(--color-rule-2)" strokeDasharray="3 4" label={{ value: '12-month line', position: 'insideTopLeft', fill: 'var(--color-muted)', fontSize: 12 }} />
                  <ReferenceLine y={0} stroke="var(--color-rule-2)" />
                  <Line type="monotone" dataKey="before" stroke="var(--color-muted)" strokeDasharray="5 5" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  <Area type="monotone" dataKey="after" stroke="var(--color-cool)" strokeWidth={2} fill="var(--color-cool)" fillOpacity={0.08} dot={false} animationDuration={400} />
                  {coIdx >= 0 && coIdx < span && <ReferenceDot x={data[coIdx].label} y={0} r={5} fill="var(--color-bad)" stroke="var(--color-paper-2)" strokeWidth={2} />}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-xs flex gap-lg text-sm text-muted" aria-label="Chart key">
              <li className="flex items-center gap-xs">
                <span aria-hidden="true" className="w-4 border-t border-dashed border-muted" /> Today’s path
              </li>
              <li className="flex items-center gap-xs">
                <span aria-hidden="true" className="w-4 border-t-2 border-cool" /> With your decisions
              </li>
            </ul>
          </section>

          <section data-nova="lab-verdict" className="p-lg md:p-xl">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <h2 className="text-lg">{BRAND.assistant}’s read</h2>
              <StatusChip tone={v.tone}>{v.word}</StatusChip>
            </div>
            <p className="mt-sm max-w-[60ch] text-xl leading-[1.4] text-ink">{active.length ? v.text : `Flip a switch on the left to test a decision. Right now we have ${months(before.runway)} of money left on the ${sc === 'custom' ? 'custom' : SCENARIOS[sc].label.toLowerCase()} path.`}</p>
            {active.length > 0 && (
              <>
                <div data-nova="lab-waterfall" className="well mt-lg p-md pt-lg">
                  <RunwayWaterfall scenario={scenario} steps={active.map((d) => ({ label: stepLabel(d), decision: d }))} />
                </div>
                <div className="mt-lg flex flex-wrap gap-xs">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      remember({ title: `Plan: ${describe()}`, why: `Modelled in the Decision Lab on the ${sc === 'custom' ? 'custom' : SCENARIOS[sc].label.toLowerCase()} path.`, predicted: `Runway ${months(before.runway)} → ${months(after.runway)}; money runs out ${after.cashOutLabel ?? 'never (default alive)'}.`, source: 'lab' });
                      toast('Saved to Memory. I’ll track how this plays out against reality.', 'gain');
                    }}
                  >
                    <BookmarkPlus size={16} aria-hidden="true" /> Save decision to Memory
                  </button>
                  <button type="button" className="btn" onClick={() => window.dispatchEvent(new CustomEvent('nova:ask', { detail: active.some((d) => d.kind === 'hire') ? `Can we afford to hire ${decisions.hire.count} engineers?` : 'When should we start raising?' }))}>
                    Ask {BRAND.assistant} about this
                  </button>
                </div>
              </>
            )}
            <dl className="mt-lg flex flex-wrap gap-x-lg gap-y-2xs border-t border-rule pt-sm text-sm text-muted">
              <div className="flex gap-2xs">
                <dt>Starting cash</dt>
                <dd className="tabular text-ink-2">{money(SNAP.cash)}</dd>
              </div>
              <div className="flex gap-2xs">
                <dt>Money in grows</dt>
                <dd className="tabular text-ink-2">{pct(scenario.revGrowth)}/mo</dd>
              </div>
              <div className="flex gap-2xs">
                <dt>Money out grows</dt>
                <dd className="tabular text-ink-2">{pct(scenario.spendGrowth)}/mo</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
