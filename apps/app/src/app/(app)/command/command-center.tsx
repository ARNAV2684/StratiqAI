'use client';
/**
 * Command Center (S2.2.5), ported from Nova's: one reading leads (when the money runs out), beside Nova's
 * plain-English read; then the four "feels like home" tiles, what changed, what just landed, and money in
 * against money out. With the competitor study's pieces: the trust line (S2.6.3), metric tiles (S2.6.2),
 * the insight card (S2.6.5), "Just landed" (S2.6.6), the runway chart's additions (S2.6.8) and Home's one
 * sentence (S2.8.1). Every figure is a run value; the page only looks values up.
 */
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from '@stratiq/ui/nova/kit';
import { FileText } from '@stratiq/ui/nova/kit';
import { AS_OF, findResult, seriesOf, type SavedRun } from '@stratiq/mock-run';
import {
  CountUp,
  Figures,
  InsightCard,
  LandedList,
  MathReveal,
  PageHeader,
  RunwayChart,
  Segmented,
  StatusChip,
  TrustLine,
  cents,
  monthCount,
  monthLong,
  monthShort,
  monthsX100,
  usePageBriefing,
  useNova,
  type Case,
} from '@stratiq/ui/nova';
import { NotReadyYet } from '@/components/nova/not-ready';
import { EvidenceLine, JustLanded, SinceYesterday } from '@/components/nova/home/real-facts';
import { useRun } from '@/components/nova/run-context';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { useViewHref } from '@/components/nova/shell/view-href';
import { ActionPreview } from '@/components/nova/home/action-preview';
import { HomeCardView } from '@/components/nova/home/home-card';
import { InsightsSection } from '@/components/nova/insights/key-insights';
import { homeCards } from '@/lib/home/cards';
import { keyInsights } from '@/lib/insights/key-insights';
import { cashChart } from '@/lib/home/cash-chart';
import { novaReadFigures } from '@/lib/home/nova-read';
import { CASE_PLAIN, caseAssumption, caseRates } from '@/lib/forecast/case-assumption';
import {
  cancelledSentence,
  cashFlowPositiveMonth,
  forMonth,
  lastsWords,
  outMonthWords,
} from '@/lib/format/month-words';
import { hasRunFacts } from '@/lib/run/company-run';
import { parseView, type View } from '@/lib/shell/date-range';

const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };
const ask = (q: string) => window.dispatchEvent(new CustomEvent('nova:ask', { detail: q }));

function caseFacts(run: SavedRun, c: Case) {
  const status = run.results.find(
    (r) => r.metric.startsWith('projected_runway_status:') && r.scenario === c && r.value === 1,
  );
  return {
    month: findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null,
    n: findResult(run, 'projected_runway_months_from_now', AS_OF, c)?.value ?? null,
    lasts: status?.metric === 'projected_runway_status:more_than_24_months',
    positive: findResult(run, 'cash_flow_positive_month', AS_OF, c)?.value ?? null,
    /** ADR-0101: the case never runs out and turns cash-flow positive; its month, else null. */
    neverOut: cashFlowPositiveMonth(run, c),
  };
}

function Hero({ run, view }: { run: SavedRun; view: View }) {
  const [selected, setSelected] = useState<Case>('base');
  const [rateDigits] = useRateDigits();
  const f = caseFacts(run, selected);
  const chart = cashChart(run, view);
  // Review fix 5 (6 Dec 2026): a real company's read comes from its saved rows, not only the practice tiles.
  const read = novaReadFigures(run);
  const cancelled = cancelledSentence(run);
  return (
    <div className="panels xl:grid-cols-[minmax(0,1fr)_380px]">
      <section data-nova="hero-chart" className="p-lg md:p-xl">
        <h2 className="label">Runway if trends continue, {selected} case</h2>
        <div className="mt-xs flex items-baseline gap-sm">
          <span className="reading num">
            {f.neverOut !== null ? (
              'Never'
            ) : f.lasts ? (
              '24+'
            ) : f.n === null ? (
              '—'
            ) : (
              <CountUp value={f.n} format={(n) => n.toFixed(0)} />
            )}
          </span>
          <span className="text-xl text-ink-2">{f.neverOut !== null ? 'runs out' : 'months'}</span>
        </div>
        <p className="mt-sm max-w-md text-md text-ink-2">
          {f.neverOut !== null ? (
            <>
              On this case the money never runs out: you turn cash-flow positive in{' '}
              <span className="text-ink">{monthLong(f.neverOut)}</span>.
            </>
          ) : f.lasts ? (
            <>On this case the money lasts the whole 24 months we forecast.</>
          ) : (
            <>
              Money runs out in <span className="text-ink">{monthLong(f.month)}</span> if this case holds.
            </>
          )}
        </p>
        <div className="mt-xl flex flex-wrap items-center gap-x-md gap-y-xs border-t border-rule pt-md">
          <Segmented
            label="Forecast case"
            value={selected}
            onChange={setSelected}
            options={[
              { id: 'worst', label: 'Worst' },
              { id: 'base', label: 'Base' },
              { id: 'best', label: 'Best' },
            ]}
          />
          <span className="w-full min-w-0 text-sm text-muted sm:w-auto sm:flex-1">
            {CASE_PLAIN[selected]}
          </span>
        </div>
        <div className="mt-md">
          <RunwayChart
            history={chart.history}
            paths={chart.paths}
            band
            lowerFrom={chart.lowerFrom}
            selected={selected}
            cashOut={f.neverOut !== null || f.lasts || f.month === null ? null : String(f.month)}
            dangerCents={run.facts.runway_danger_cents}
          />
        </div>
        <ul
          className="mt-xs flex flex-wrap items-center gap-x-lg gap-y-2xs text-sm text-muted"
          aria-label="Chart key"
        >
          <li className="flex items-center gap-xs">
            <span aria-hidden="true" className="w-4 border-t-2 border-ink-2" /> Actual cash
          </li>
          <li className="flex items-center gap-xs">
            <span aria-hidden="true" className="w-4 border-t-2 border-cool" /> Forecast
          </li>
          <li className="flex items-center gap-xs">
            <span aria-hidden="true" className="w-4 border-t border-dashed border-muted" /> Other cases
          </li>
          <li className="flex items-center gap-xs">
            <span aria-hidden="true" className="h-2 w-4 rounded-[2px] bg-cool/15" /> Best to Worst
          </li>
          {chart.lowerFrom && (
            <li className="flex items-center gap-xs">
              <span aria-hidden="true" className="h-2 w-4 rounded-[2px] bg-paper-3" /> {chart.lowerNote}
            </li>
          )}
          {(run.facts.runway_danger_cents ?? 0) > 0 && (
            <li className="flex items-center gap-xs">
              <span aria-hidden="true" className="w-4 border-t border-dotted border-warn" /> 3 months of
              runway
            </li>
          )}
        </ul>
      </section>

      <section data-nova="hero-read" className="flex flex-col p-lg md:p-xl">
        <h2 className="label">Nova&apos;s read</h2>
        {!read && (
          <div className="mt-sm">
            <NotReadyYet title="Nova's read of this month">
              Cash, burn, MRR and runway, each in a plain sentence, arrive once your numbers carry the month
              before to compare with.
            </NotReadyYet>
          </div>
        )}
        {read && (
          <>
            {/* Polish F1 and item 7 (4 Dec 2026): today's available cash, the same figure as the row
                below; every month named from the run, with its year. */}
            <p className="mt-sm text-xl leading-[1.4] text-ink">
              We have <span className="tabular">{cents(read.cash, { compact: true })}</span> in the bank and{' '}
              {read.burn.value < 0 ? 'made' : 'lost'}{' '}
              <span className="tabular">{cents(Math.abs(read.burn.value), { compact: true })}</span>{' '}
              {forMonth(read.burn.period, read.burn.open)}. {cancelled ? `${cancelled}, so MRR` : 'MRR'} is{' '}
              <span className="tabular">{cents(read.mrr.value, { compact: true })}</span>{' '}
              {forMonth(read.mrr.period, read.mrr.open)}.
            </p>
            <dl className="mt-lg">
              {[
                ['Money in the bank', cents(read.cash), 'Available cash, today'],
                [
                  `${read.burn.value < 0 ? 'Made' : 'Lost'} in ${monthLong(read.burn.period)}`,
                  cents(Math.abs(read.burn.value)),
                  'Net Cash Burn',
                ],
                [
                  'Runway at today’s burn',
                  read.runwayX100 === null ? 'Not burning' : monthsX100(read.runwayX100),
                  'Cash ÷ 6-month average burn',
                ],
              ].map(([a, b, c]) => (
                <div
                  key={a}
                  className="flex items-end justify-between gap-sm border-b border-rule py-sm first:border-t"
                >
                  <dt>
                    <div className="text-sm text-ink">{a}</div>
                    <div className="text-xs text-muted">{c}</div>
                  </dt>
                  <dd className="num text-md text-ink">{b}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        <div className="mt-lg rounded-card bg-paper-3 p-md">
          <div className="flex items-center justify-between gap-xs">
            <h3 className="text-md">Cash-flow positive?</h3>
            <StatusChip tone={f.positive ? 'gain' : 'warn'}>
              {f.positive ? monthShort(f.positive) : 'Not on this case'}
            </StatusChip>
          </div>
          <p className="mt-2xs text-sm text-ink-2">
            {f.positive ? (
              <>
                On the {selected} case, money in passes money out in {monthLong(f.positive)}.
              </>
            ) : (
              <>On the {selected} case, money out stays above money in for the whole forecast.</>
            )}
          </p>
        </div>
        <div className="mt-md">
          <MathReveal
            lines={[
              'Runway if trends continue: the first forecast month the ending cash reaches zero or below',
              caseAssumption(run, selected),
              `Rates used: ${caseRates(run, selected, rateDigits)}`,
              'The forecast starts from the last complete month; growth is capped at 20% a month (10% after month 12)',
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => ask('How long will our money last?')}
          className="btn mt-lg self-start"
        >
          Ask Nova why
        </button>
      </section>
    </div>
  );
}

function InVsOut({ run }: { run: SavedRun }) {
  const inn = seriesOf(run, 'cash_revenue').slice(-12);
  const out = seriesOf(run, 'cash_burn').slice(-12);
  const data = inn.map((r, i) => ({
    label: monthShort(r.period),
    in: r.value ?? 0,
    out: out[i]?.value ?? 0,
  }));
  return (
    <section data-nova="in-out" className="flex flex-1 flex-col p-lg">
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <h2 className="text-lg">Money in vs money out</h2>
        <ul className="flex gap-md text-xs text-muted" aria-label="Chart key">
          <li className="flex items-center gap-2xs">
            <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-cool" />
            In (Cash Revenue)
          </li>
          <li className="flex items-center gap-2xs">
            <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-rule-2" />
            Out (Cash Burn)
          </li>
        </ul>
      </div>
      <div
        className="mt-md min-h-[240px] flex-1"
        role="img"
        aria-label="Twelve months of money in against money out."
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="label"
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-rule)' }}
              // Polish item 16: every other month crowded into each other on a phone.
              interval="preserveStartEnd"
              minTickGap={24}
              tickMargin={8}
            />
            <YAxis
              tickFormatter={(v) => cents(Number(v), { compact: true })}
              tick={TICK}
              tickLine={false}
              axisLine={false}
              width={56}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-paper-3)' }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0]!.payload as { in: number; out: number };
                return (
                  <div className="rounded-card border border-rule-2 bg-paper-2 px-sm py-xs text-sm">
                    <div className="text-xs text-muted">{label}</div>
                    <div className="mt-3xs flex gap-sm">
                      <span>
                        In <span className="num">{cents(p.in)}</span>
                      </span>
                      <span>
                        Out <span className="num">{cents(p.out)}</span>
                      </span>
                    </div>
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

export function CommandCenter() {
  const run = useRun();
  const router = useRouter();
  const href = useViewHref();
  const { openConsole } = useNova();
  const view = parseView(useSearchParams());
  const base = caseFacts(run, 'base');
  const worst = caseFacts(run, 'worst');
  const t = run.facts.tiles;
  const hasFacts = hasRunFacts(run);
  const [digits] = useRateDigits();
  const spending = run.facts.insights.find((i) => i.area === 'spending');
  const revenue = run.facts.insights.find((i) => i.area === 'revenue');
  // Fix (Arnav, 5 Dec 2026: "More than 24 months"): a case that never runs out has no month to name.
  const runwaySaid =
    base.neverOut !== null
      ? `our money never runs out on the forecast: we turn cash-flow positive in ${monthLong(base.neverOut)}.`
      : base.lasts
        ? 'our money lasts more than 24 months, the whole forecast.'
        : `our money lasts until ${monthLong(base.month)}. That's ${monthCount(base.n)} from now.`;
  const worstSaid = outMonthWords(run, 'worst');

  usePageBriefing(
    'command',
    !hasFacts || !revenue
      ? [
          {
            anchor: 'hero-chart',
            text: `If nothing changes, ${runwaySaid}`,
            math: [
              'Runway if trends continue: the first forecast month the ending cash reaches zero or below',
              `Worst case: ${worstSaid}`,
            ],
          },
        ]
      : [
          {
            anchor: 'hero-chart',
            text: `Good morning! I read the books overnight, and all ${run.facts.trust.checks_passed} checks passed. If nothing changes, ${runwaySaid}`,
            math: [
              'Runway if trends continue: the first forecast month the ending cash reaches zero or below',
              `Worst case: ${worstSaid}`,
            ],
          },
          {
            anchor: 'hero-read',
            text: `We have ${cents(findResult(run, 'available_cash', AS_OF)?.value ?? null, { compact: true })} in the bank, and we lost ${cents(t.net_cash_burn!.value, { compact: true })} ${forMonth(t.net_cash_burn!.period, t.net_cash_burn!.state === 'open_month')}. ${(t.net_cash_burn!.change ?? 0) < 0 ? `That's a little less than ${monthLong(t.net_cash_burn!.previous_period)}, so spending is heading the right way.` : `That's more than ${monthLong(t.net_cash_burn!.previous_period)}, so it's worth a look.`}`,
          },
          {
            anchor: 'insight-revenue',
            mood: 'alert',
            text: `One thing to watch: ${revenue.movers.map((m) => m.name).join(' and ')} cancelled in ${monthLong(revenue.period)}. That's ${cents(Math.abs(revenue.change))} a month of MRR gone, so I'd talk to ${revenue.movers.length === 2 ? 'both' : 'them'} before the next invoices go out.`,
          },
          {
            anchor: 'command-bar',
            text: "Thinking about a big decision? Just ask, for example whether we can afford two more engineers. I'll run the numbers.",
            cta: {
              label: 'Ask: can we hire two engineers?',
              question: 'Can we afford to hire two engineers?',
            },
          },
        ],
  );

  return (
    <div>
      <PageHeader
        title={<>Your money {lastsWords(run, 'base')}.</>}
        sub={
          <Figures
            text={`${base.neverOut !== null ? 'That’s on the base case: more money comes in than goes out from then on.' : base.lasts ? 'That’s on the base case: it doesn’t run out in the 24 months we forecast.' : `That’s on the base case, ${monthCount(base.n)} from now.`} ${worst.neverOut !== null ? `On the worst case it’s ${outMonthWords(run, 'worst')}.` : worst.lasts ? 'On the worst case it lasts more than 24 months too.' : `On the worst case it runs out in ${monthLong(worst.month)}.`}${hasFacts ? ' Nova has one thing for you to look at today.' : ''}`}
          />
        }
        right={
          <div className="flex flex-wrap gap-xs">
            <Link href={href('/report')} className="btn">
              <FileText size={16} aria-hidden="true" /> Board report
            </Link>
            {/* Opens the chat and sends nothing: Nova can't answer the hiring question until the what-if
                tools arrive (S11.4.1; Arnav, 2 Dec 2026: "Open the chat, send nothing"). */}
            <button type="button" className="btn btn-primary" onClick={() => openConsole(true)}>
              Ask Nova
            </button>
          </div>
        }
      />
      <div className="mb-xl">
        {hasFacts ? (
          <TrustLine trust={run.facts.trust} onNeedYou={() => router.push(href('/alerts'))} />
        ) : run.facts.evidence ? (
          <EvidenceLine evidence={run.facts.evidence} />
        ) : (
          <NotReadyYet title="The checks behind these numbers" as="h2">
            How many rows matched and which checks passed arrive with your next numbers.
          </NotReadyYet>
        )}
      </div>
      <Hero run={run} view={view} />

      {/* Polish item 11 (Arnav, 5 Dec 2026: "On Command Center (Recommended)"): the three that matter most. */}
      <InsightsSection
        nova="key-insights"
        title="Key insights"
        sub="The three things that matter most right now: what happened, why it matters, and what to do next."
        insights={keyInsights(run, digits)}
      />

      <section data-nova="vitals" className="mt-2xl">
        <h2 className="mb-md text-2xl">Your numbers</h2>
        <div className="panels sm:grid-cols-2 xl:grid-cols-4">
          {homeCards(run, view).map((card) => (
            <HomeCardView key={card.id} card={card} />
          ))}
        </div>
      </section>

      <div className="panels mt-xl">
        <ActionPreview />
      </div>

      {hasFacts && revenue && spending ? (
        <div className="panels mt-xl lg:grid-cols-2 xl:grid-cols-3">
          <InsightCard insight={revenue} nova="insight-revenue" />
          <InsightCard insight={spending} nova="insight-spending" />
          <LandedList items={run.facts.landed} />
        </div>
      ) : !run.meta.is_mock &&
        (run.facts.since !== undefined || revenue || spending || !run.facts.landed_unread) ? (
        // S9 piece G: a real company's run (S9.2.1, S9.6.3, S9.6.4); a piece whose read failed is left out.
        <div className="panels mt-xl lg:grid-cols-2">
          {run.facts.since !== undefined && <SinceYesterday since={run.facts.since} />}
          {revenue && <InsightCard insight={revenue} nova="insight-revenue" />}
          {spending && <InsightCard insight={spending} nova="insight-spending" />}
          {!run.facts.landed_unread && <JustLanded items={run.facts.landed} />}
        </div>
      ) : (
        <div className="mt-xl">
          <NotReadyYet title="What changed and what just landed" as="h2">
            The biggest moves in revenue and spending, and the latest payments in and out, arrive with your
            next numbers.
          </NotReadyYet>
        </div>
      )}
      <div className="panels mt-xl">
        <InVsOut run={run} />
      </div>
    </div>
  );
}
