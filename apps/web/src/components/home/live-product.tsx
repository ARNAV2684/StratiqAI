'use client';
/**
 * The live product on Home (S2.7.1; cfo.ai 02): the app's own pieces, the trust line, the runway chart with
 * its three cases and the four metric tiles, running on the practice run. Not a screenshot: switch the case
 * and the run-out month moves, using the run's own figures.
 */
import { useState } from 'react';
import {
  CountUp,
  MetricTile,
  RunwayChart,
  Segmented,
  TrustLine,
  monthLong,
  type Case,
} from '@stratiq/ui/nova';
import type { HomeFacts } from '@/lib/home-facts';

const PLAIN: Record<Case, string> = {
  base: 'If the last three months keep going.',
  best: 'If things go like your best stretch so far.',
  worst: 'If things go like your hardest stretch so far.',
};

export function LiveProduct({ facts }: { facts: HomeFacts }) {
  const [c, setC] = useState<Case>('base');
  const f = facts.cases[c];
  return (
    <div
      data-practice
      className="rounded-[14px] border border-rule bg-paper p-sm shadow-[0_30px_80px_-40px_oklch(19%_0.012_260/0.45)] md:p-md"
    >
      <div className="mb-sm flex items-center gap-2xs px-2xs" aria-hidden="true">
        <span className="h-2.5 w-2.5 rounded-full bg-rule-2" />
        <span className="h-2.5 w-2.5 rounded-full bg-rule-2" />
        <span className="h-2.5 w-2.5 rounded-full bg-rule-2" />
        <span className="ml-sm text-xs text-muted">Command Center · {facts.company} (practice)</span>
      </div>
      <div className="mb-md">
        <TrustLine trust={facts.trust} />
      </div>
      <div className="panels">
        <section className="p-lg md:p-xl" aria-label="Runway">
          <h3 className="label">When the money runs out, {c} case</h3>
          <div className="mt-xs flex items-baseline gap-sm">
            <span className="reading">
              {f.positive !== null ? (
                'Never'
              ) : f.lasts ? (
                '24+'
              ) : f.n === null ? (
                '—'
              ) : (
                <CountUp value={f.n} format={(n) => n.toFixed(0)} />
              )}
            </span>
            <span className="text-xl text-ink-2">{f.positive !== null ? 'runs out' : 'months'}</span>
          </div>
          <p className="mt-sm text-md text-ink-2">
            {f.positive !== null ? (
              <>
                On this case the money never runs out: you turn cash-flow positive in{' '}
                <span className="text-ink">{monthLong(f.positive)}</span>.
              </>
            ) : f.lasts ? (
              'On this case the money lasts the whole 24 months we forecast.'
            ) : (
              <>
                Money runs out in <span className="text-ink">{monthLong(f.month)}</span> if this case holds.
              </>
            )}
          </p>
          <div className="mt-lg flex flex-wrap items-center gap-x-md gap-y-xs border-t border-rule pt-md">
            <Segmented
              label="Forecast case"
              value={c}
              onChange={setC}
              options={[
                { id: 'worst', label: 'Worst' },
                { id: 'base', label: 'Base' },
                { id: 'best', label: 'Best' },
              ]}
            />
            <span className="text-sm text-muted">{PLAIN[c]}</span>
          </div>
          <div className="mt-md">
            <RunwayChart
              history={facts.history}
              paths={facts.paths}
              selected={c}
              cashOut={f.positive !== null || f.lasts || f.month === null ? null : String(f.month)}
              dangerCents={facts.danger}
            />
          </div>
        </section>
      </div>
      <div className="panels mt-md sm:grid-cols-2 xl:grid-cols-4">
        {facts.tiles.map((t) => (
          <MetricTile key={t.metric} tile={t} />
        ))}
      </div>
    </div>
  );
}
