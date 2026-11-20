// The hero chart: twelve months of real cash history flowing into a 24-month projection.
// One series argues (the chosen path, in the instrument blue); the other paths and the history stay quiet.
import { Area, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SERIES } from '@/engine/metrics';
import { money } from '@/engine/format';
import { outcome, SCENARIOS, type Decision, type Outcome } from '@/engine/projection';

type Sc = keyof typeof SCENARIOS;

const SCENARIO_KEYS: Sc[] = ['base', 'best', 'worst'];
const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };

export function buildRunwayData(selected: Sc, decisions: Decision[] = [], horizon = 24) {
  const outs = { base: outcome(SCENARIOS.base, decisions), best: outcome(SCENARIOS.best, decisions), worst: outcome(SCENARIOS.worst, decisions) } as Record<Sc, Outcome>;
  const hist = SERIES.map((p) => ({ label: `${p.label} '${String(p.record.year).slice(2)}`, hist: p.cash }) as Record<string, number | string>);
  const lastCash = SERIES[SERIES.length - 1].cash;
  Object.assign(hist[hist.length - 1], { base: lastCash, best: lastCash, worst: lastCash });
  const proj = Array.from({ length: horizon }, (_, i) => ({
    label: outs.base.points[i].label,
    base: Math.max(outs.base.points[i].cash, 0),
    best: Math.max(outs.best.points[i].cash, 0),
    worst: Math.max(outs.worst.points[i].cash, 0),
  }));
  return { data: [...hist, ...proj], outs, selected };
}

export default function RunwayChart({ selected, height = 330, decisions }: { selected: Sc; height?: number; decisions?: Decision[] }) {
  const { data, outs } = buildRunwayData(selected, decisions);
  const sel = outs[selected];
  const cashOutIdx = isFinite(sel.runway) ? Math.floor(sel.runway) : -1;
  const cashOutLabel = cashOutIdx >= 0 && cashOutIdx < 24 ? sel.points[cashOutIdx].label : null;
  const others = SCENARIO_KEYS.filter((k) => k !== selected);

  return (
    <div style={{ height }} role="img" aria-label={`Cash in the bank: twelve months of history, then the ${SCENARIOS[selected].label.toLowerCase()} path for two years.`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 20, right: 12, left: 4, bottom: 0 }}>
          <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: 'var(--color-rule)' }} interval="preserveStartEnd" minTickGap={40} />
          <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={TICK} tickLine={false} axisLine={false} width={62} />
          <Tooltip
            cursor={{ stroke: 'var(--color-rule-2)' }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload as Record<string, number>;
              const isHist = row.hist !== undefined && row[selected] === undefined;
              const v = isHist ? row.hist : row[selected];
              return (
                <div className="rounded-card border border-rule-2 bg-paper-2 px-sm py-xs">
                  <div className="text-xs text-muted">
                    {label}, {isHist ? 'actual' : SCENARIOS[selected].label.toLowerCase()}
                  </div>
                  <div className="num text-md text-ink">{money(v)}</div>
                  <div className="text-xs text-ink-2">{v <= 0 ? 'The bank account is empty here.' : isHist ? 'in the bank at month end' : 'left in the bank, if this path holds'}</div>
                </div>
              );
            }}
          />
          <ReferenceLine x="Oct '26" stroke="var(--color-rule-2)" label={{ value: 'Today', position: 'insideBottomLeft', fill: 'var(--color-muted)', fontSize: 12 }} />
          <ReferenceLine y={0} stroke="var(--color-rule-2)" />
          <ReferenceDot x="Dec '25" y={SERIES[1].cash} r={3.5} fill="var(--color-ink-2)" stroke="var(--color-paper-2)" label={{ value: 'Seed, +$2M', position: 'right', fill: 'var(--color-muted)', fontSize: 12, offset: 10 }} />
          <Area type="monotone" dataKey="hist" stroke="var(--color-ink-2)" strokeWidth={2} fill="var(--color-ink-2)" fillOpacity={0.06} isAnimationActive={false} connectNulls={false} />
          {others.map((k) => (
            <Line key={k} type="monotone" dataKey={k} stroke="var(--color-muted)" strokeOpacity={0.6} strokeWidth={1.25} strokeDasharray="4 5" dot={false} isAnimationActive={false} />
          ))}
          <Area type="monotone" dataKey={selected} stroke="var(--color-cool)" strokeWidth={2} fill="var(--color-cool)" fillOpacity={0.08} dot={false} animationDuration={700} />
          {cashOutLabel && <ReferenceDot x={cashOutLabel} y={0} r={5} fill="var(--color-bad)" stroke="var(--color-paper-2)" strokeWidth={2} label={{ value: 'Cash out', position: 'top', fill: 'var(--color-ink-2)', fontSize: 12 }} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
