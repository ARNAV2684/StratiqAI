/**
 * The problem as a story (S2.7.6; cfo.ai 03–04): the founder's QuickBooks profit and loss, then the one
 * sentence Nova writes about it. Both from the practice run.
 */
import { cents, monthLong, monthShort } from '@stratiq/ui/nova';
import type { CSSProperties } from 'react';
import { InView } from '@/components/drawings/in-view';
import type { HomeFacts } from '@/lib/home-facts';

export function ProblemStory({ facts }: { facts: HomeFacts }) {
  const { months, rows } = facts.pnl;
  const burn = facts.tiles[1]!;
  const lost = cents(burn.value, { compact: true });
  return (
    <section className="section" aria-labelledby="problem">
      <div className="container-page">
        <h2 id="problem" className="h-section">
          Your books know what happened. They don’t tell you what it means.
        </h2>
        <p className="lead mt-md text-ink-2">
          This is the report most founders open, squint at and close. Here is the same month, read by Nova.
        </p>

        {/* As it scrolls in, the rows light up one by one, the lines run into Nova, and its sentence lands
            (Arnav, 21 Nov 2026: "Home problem story"; cfo.ai 03–04). */}
        <InView className="mt-xl">
          <div data-practice className="grid items-stretch gap-lg lg:grid-cols-[1.1fr_auto_0.9fr]">
            <figure className="panel overflow-hidden">
              <figcaption className="flex items-center justify-between gap-sm border-b border-rule px-md py-sm">
                <span className="text-sm font-medium text-ink">Profit and Loss</span>
                <span className="label">What your books show</span>
              </figcaption>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted">
                    <th scope="col" className="px-md py-xs text-left font-normal">
                      <span className="visually-hidden">Line</span>
                    </th>
                    {months.map((m) => (
                      <th key={m} scope="col" className="px-md py-xs text-right font-normal">
                        {monthShort(m)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, n) => (
                    <tr
                      key={r.label}
                      style={{ '--d': `${n * 220}ms` } as CSSProperties}
                      className={`dr-fade ${r.total ? 'border-t border-rule font-medium' : 'border-t border-rule'}`}
                    >
                      <th scope="row" className="px-md py-xs text-left font-[inherit] text-ink-2">
                        {r.label}
                      </th>
                      {r.values.map((v, i) => (
                        <td key={months[i]} className="num px-md py-xs text-right text-ink">
                          {cents(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </figure>

            <div className="hidden items-center lg:flex" aria-hidden="true">
              <svg viewBox="0 0 64 160" className="h-40 w-16">
                {[20, 60, 100, 140].map((y, n) => (
                  <path
                    key={y}
                    d={`M0 ${y} C36 ${y} 30 80 64 80`}
                    className="dr-draw fill-none stroke-nova"
                    strokeWidth={1.5}
                    style={{ '--d': `${900 + n * 120}ms`, '--len': 90 } as CSSProperties}
                  />
                ))}
                <circle
                  cx={60}
                  cy={80}
                  r={4}
                  className="dr-pop fill-accent"
                  style={{ '--d': '1500ms' } as CSSProperties}
                />
              </svg>
            </div>

            <figure
              className="dr-in flex flex-col justify-center rounded-card border border-nova/40 bg-paper-2 p-lg"
              style={{ '--d': '1500ms' } as CSSProperties}
            >
              <figcaption className="label">What Nova tells you</figcaption>
              <blockquote className="mt-sm text-xl leading-[1.4] text-ink">
                “You lost <span className="tabular">{lost}</span> in {monthLong(burn.period)},{' '}
                {(burn.change ?? 0) < 0
                  ? 'a little less than the month before, so spending is heading the right way.'
                  : 'more than the month before, so spending is worth a look.'}{' '}
                {facts.top
                  ? `One thing needs you: ${facts.top.title.replace(/^./, (c) => c.toLowerCase())}. `
                  : ''}
                If nothing changes, your money lasts until {monthLong(facts.cases.base.month)}.”
              </blockquote>
            </figure>
          </div>
        </InView>
      </div>
    </section>
  );
}
