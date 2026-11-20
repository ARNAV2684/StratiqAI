// Runway waterfall: today's months of money → each decision's push up or down → where you land.
// Steps are applied in order, so the bars always add up exactly (unlike scoring each decision on its own).
import { motion, useReducedMotion } from 'framer-motion';
import clsx from 'clsx';
import { HORIZON, runwayWaterfall, type Decision, type Scenario } from '@/engine/projection';

export interface WaterfallStep {
  label: string;
  decision: Decision;
}

const fmt = (n: number) => (n >= HORIZON ? `${HORIZON}+` : n.toFixed(1));

export default function RunwayWaterfall({ scenario, steps }: { scenario: Pick<Scenario, 'revGrowth' | 'spendGrowth'>; steps: WaterfallStep[] }) {
  const reduce = useReducedMotion();
  const wf = runwayWaterfall(scenario, steps.map((s) => s.decision));
  const bars: { label: string; from: number; to: number; kind: 'total' | 'up' | 'down' }[] = [{ label: 'Today', from: 0, to: wf.start, kind: 'total' }];
  wf.steps.forEach((st, k) => bars.push({ label: steps[k].label, from: st.from, to: st.to, kind: st.to >= st.from ? 'up' : 'down' }));
  bars.push({ label: 'Result', from: 0, to: wf.end, kind: 'total' });

  const max = Math.max(HORIZON * 0.6, ...bars.map((b) => Math.max(b.from, b.to))) * 1.08;
  const H = 180;
  const y = (v: number) => H - (v / max) * H;
  const line12 = y(12);

  return (
    <figure aria-label={`Runway waterfall: today ${fmt(wf.start)} months, after these decisions ${fmt(wf.end)} months`}>
      <div className="relative" style={{ height: H + 48 }}>
        {/* the 12-month line investors look for */}
        <div className="pointer-events-none absolute inset-x-0 z-raised border-t border-dashed border-rule-2" style={{ top: line12 }}>
          <span className="absolute -top-[10px] left-0 bg-paper-3 pr-2xs text-xs text-muted">12-month line</span>
        </div>
        <div className="absolute inset-0 flex items-stretch gap-xs">
          {bars.map((b, i) => {
            const top = y(Math.max(b.from, b.to));
            const h = Math.max((Math.abs(b.to - b.from) / max) * H, 2);
            const delta = b.to - b.from;
            return (
              <div key={b.label + i} className="relative min-w-0 flex-1">
                <span className="num absolute inset-x-0 text-center text-sm text-ink" style={{ top: top - 22 }}>
                  {b.kind === 'total' ? fmt(b.to) : `${delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)}`}
                </span>
                <motion.div
                  initial={reduce ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.45, delay: reduce ? 0 : i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className={clsx(
                    'absolute inset-x-[14%] origin-bottom rounded-t-[2px]',
                    b.kind === 'total' && i === 0 && 'bg-rule-2',
                    b.kind === 'total' && i > 0 && 'bg-cool',
                    b.kind === 'up' && 'border border-ok bg-ok-soft',
                    b.kind === 'down' && 'border border-bad bg-bad-soft',
                  )}
                  style={{ top, height: h }}
                />
                {/* connector to the next bar */}
                {i < bars.length - 1 && <span className="absolute right-[-8px] w-[calc(14%+8px)] border-t border-rule-2" style={{ top: y(b.to) }} />}
                <span className="absolute inset-x-0 text-center text-xs leading-tight text-ink-2" style={{ top: H + 8 }}>
                  {b.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-2xs text-sm text-muted">Months of money left, one decision at a time. Green adds months, red costs them.</figcaption>
    </figure>
  );
}
