'use client';
/**
 * The pictures under Nova's answer (fix, Arnav 5 Dec 2026: "The AI response should be in visualizations and
 * columns, not in messy numbers, because the founder is someone who doesn't understand financial terms").
 *
 * - a month-by-month figure as a bar chart (hover a bar for its month and amount);
 * - what moved a figure, or what makes it up, as labelled bars, biggest first;
 * - the forecasts side by side: when the money runs out on each, with a bar against the 24 months;
 * - a hire against Base: the runway with and without it.
 *
 * Every figure is the server's own text from a saved fact, in `.num` so Hide numbers covers it. Bar lengths
 * only draw saved values; the screen adds no number of its own.
 *
 * The redesign, step 5 (8 Dec 2026): how long the money lasts is a row of 24 blocks, one a month.
 */
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, clsx } from '@stratiq/ui/nova/kit';
import { Figures } from '@stratiq/ui/nova';
import type { NovaAnswer } from '@/lib/nova/chat-types';

type Visual = NonNullable<NovaAnswer['visuals']>[number];
type Of<K extends Visual['kind']> = Extract<Visual, { kind: K }>;

const TICK = { fill: 'var(--color-muted)', fontSize: 11, fontFamily: 'var(--font-outlier)' };

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-lg" aria-label={title}>
      <h3 className="label mb-xs">{title}</h3>
      {children}
    </section>
  );
}

function Track({ share, tone = 'cool' }: { share: number; tone?: 'cool' | 'mute' }) {
  return (
    <div className="mt-2xs h-[10px] w-full overflow-hidden rounded-full bg-paper-3" aria-hidden="true">
      <div
        className={clsx('h-full rounded-full', tone === 'cool' && 'bg-cool', tone === 'mute' && 'bg-rule-2')}
        style={{ width: `${Math.max(2, Math.min(100, share))}%` }}
      />
    </div>
  );
}

const MONTHS = Array.from({ length: 24 }, (_, i) => i);

/** The 24 months we forecast, filled up to the saved number of months; the last one red when the money ends. */
function Strip({ months, tone = 'cool' }: { months: number; tone?: 'cool' | 'mute' }) {
  return (
    <div
      className="strip"
      aria-hidden="true"
      style={tone === 'mute' ? { ['--k' as string]: 'var(--color-rule-2)' } : undefined}
    >
      {MONTHS.map((m) => {
        const on = m < Math.round(months);
        const end = on && months < 24 && m + 1 >= Math.round(months);
        return <i key={m} className={end ? 'end' : on ? 'on' : undefined} />;
      })}
    </div>
  );
}

function SeriesChart({ v }: { v: Of<'series'> }) {
  const title = `${v.title.charAt(0).toUpperCase()}${v.title.slice(1)}${v.term ? ` (${v.term})` : ''}, month by month`;
  const data = v.points.map((p) => ({ ...p, size: Math.abs(p.value) }));
  return (
    <Frame title={title}>
      <div
        className="h-[180px]"
        role="img"
        aria-label={`${title}: ${v.points.map((p) => `${p.label} ${p.display}`).join(', ')}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 12, left: 12, bottom: 0 }}>
            <XAxis
              dataKey="label"
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-rule)' }}
              interval="preserveStartEnd"
              minTickGap={20}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-paper-3)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0]!.payload as (typeof data)[number];
                return (
                  <div className="rounded-card border border-rule-2 bg-paper-2 px-sm py-xs text-sm">
                    <div className="text-xs text-muted">{p.label}</div>
                    <div className="num text-ink">{p.display}</div>
                  </div>
                );
              }}
            />
            <Bar dataKey="size" radius={[2, 2, 0, 0]} maxBarSize={18}>
              {data.map((p, i) => (
                <Cell
                  key={`${i}|${p.label}`}
                  fill={
                    i === data.length - 1
                      ? 'var(--color-cool)'
                      : p.lower
                        ? 'var(--color-rule)'
                        : 'var(--color-rule-2)'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2xs text-xs text-muted">
        Latest: <span className="num text-ink">{v.points[v.points.length - 1]!.display}</span> in{' '}
        {v.points[v.points.length - 1]!.label}. Hover a bar to see its month.
      </p>
    </Frame>
  );
}

function Bars({ v }: { v: Of<'bars'> }) {
  const biggest = Math.max(...v.rows.map((r) => Math.abs(r.value)), 1);
  return (
    <Frame title={v.title}>
      <ul className="text-sm">
        {v.rows.map((r, i) => (
          <li key={`${i}|${r.label}`} className="border-t border-rule py-xs" data-slot="bar-row">
            <div className="flex items-baseline justify-between gap-sm">
              <span className="min-w-0 truncate font-medium text-ink" title={r.label}>
                {r.label}
              </span>
              <span className="shrink-0 whitespace-nowrap text-ink">
                {r.direction && (
                  <span aria-hidden="true" className="mr-3xs text-muted">
                    {r.direction === 'up' ? '▲' : '▼'}
                  </span>
                )}
                <Figures text={r.display} />
              </span>
            </div>
            <Track
              share={(Math.abs(r.value) / biggest) * 100}
              tone={r.direction === 'down' ? 'mute' : 'cool'}
            />
          </li>
        ))}
      </ul>
    </Frame>
  );
}

function Scenarios({ v }: { v: Of<'scenarios'> }) {
  return (
    <Frame title={v.title}>
      <ul className="text-sm">
        {v.rows.map((r) => (
          <li key={r.name} className="border-t border-rule py-xs" data-slot="scenario-row">
            <div className="flex items-baseline justify-between gap-sm">
              <span className="font-medium text-ink">{r.name}</span>
              <span className="text-right text-ink">
                <Figures text={r.outcome} />
                {r.months && (
                  <span className="text-muted">
                    {' · '}
                    <span className="num">{r.months}</span>
                  </span>
                )}
              </span>
            </div>
            <Strip months={r.monthsValue} />
            {(r.revenueGrowth || r.costGrowth) && (
              <div className="mt-3xs text-xs text-muted">
                {r.revenueGrowth && (
                  <>
                    Revenue changes <Figures text={r.revenueGrowth} />
                  </>
                )}
                {r.revenueGrowth && r.costGrowth && ' · '}
                {r.costGrowth && (
                  <>
                    Costs change <Figures text={r.costGrowth} />
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2xs text-xs text-muted">Each row is the 24 months we forecast.</p>
    </Frame>
  );
}

function Compare({ v }: { v: Of<'compare'> }) {
  return (
    <Frame title={v.title}>
      <ul className="text-sm">
        {v.rows.map((r, i) => (
          <li key={r.label} className="border-t border-rule py-xs" data-slot="compare-row">
            <div className="flex items-baseline justify-between gap-sm">
              <span className="font-medium text-ink">{r.label}</span>
              <span className="text-right text-ink">
                <Figures text={r.outcome} />
                {r.months && (
                  <span className="text-muted">
                    {' · '}
                    <span className="num">{r.months}</span>
                  </span>
                )}
              </span>
            </div>
            <Strip months={r.monthsValue} tone={i === 0 ? 'mute' : 'cool'} />
          </li>
        ))}
      </ul>
    </Frame>
  );
}

export function AnswerVisuals({ visuals }: { visuals: NonNullable<NovaAnswer['visuals']> }) {
  return (
    <>
      {visuals.map((v, i) =>
        v.kind === 'series' ? (
          <SeriesChart key={i} v={v} />
        ) : v.kind === 'bars' ? (
          <Bars key={i} v={v} />
        ) : v.kind === 'scenarios' ? (
          <Scenarios key={i} v={v} />
        ) : (
          <Compare key={i} v={v} />
        ),
      )}
    </>
  );
}
