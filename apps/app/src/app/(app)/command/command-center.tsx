'use client';
/**
 * Command Center (S2.2.5), in Arnav's redesign (step 4, 8 Dec 2026): a greeting and the one answer (when the money
 * runs out), the hero (`hero.tsx`), three things to know beside what moved spending, a dark row on the month's
 * money, then everything the page always had: the four "feels like home" cards, Action required, what changed and
 * what just landed. Every figure is a run value; the page only looks values up.
 */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FileText } from '@stratiq/ui/nova/kit';
import { AS_OF, findResult, keyedResults, seriesOf, type SavedRun } from '@stratiq/mock-run';
import {
  Figures,
  HonestBadge,
  InsightCard,
  LandedList,
  PageHeader,
  StatusChip,
  TrustLine,
  bp,
  cents,
  monthCount,
  monthLong,
  monthShort,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { Donut, InOut, Spark, type Slice } from '@/components/charts/charts';
import { MonthBars } from '@/components/charts/month-bars';
import { DrillFigure } from '@/components/nova/drill/drill';
import { NotReadyYet } from '@/components/nova/not-ready';
import { EvidenceLine, JustLanded, SinceYesterday } from '@/components/nova/home/real-facts';
import { useFounder, useRun } from '@/components/nova/run-context';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { useViewHref } from '@/components/nova/shell/view-href';
import { ActionPreview } from '@/components/nova/home/action-preview';
import { HomeCardView } from '@/components/nova/home/home-card';
import { InsightList } from '@/components/nova/insights/key-insights';
import { homeCards } from '@/lib/home/cards';
import { novaReadFigures } from '@/lib/home/nova-read';
import { keyInsights } from '@/lib/insights/key-insights';
import { forMonth, lastsWords, outMonthWords } from '@/lib/format/month-words';
import { trackCallsFrom } from '@/lib/memory/track-record';
import { spendingView } from '@/lib/rooms/spending';
import { vendorMonths } from '@/lib/rooms/vendor-months';
import { hasRunFacts } from '@/lib/run/company-run';
import { lastCompleteMonth, parseView } from '@/lib/shell/date-range';
import { Hero, caseFacts } from './hero';

type Insight = SavedRun['facts']['insights'][number];

/** The payees behind the month's change in spending: each one's last six months, and by how much it moved. */
function SpendingMoved({ run, insight }: { run: SavedRun; insight: Insight }) {
  const href = useViewHref();
  const up = insight.change > 0;
  return (
    <section data-nova="insight-spending" className="flex min-w-0 flex-col gap-sm">
      <div>
        <div className="sec">
          <h2>What changed in spending</h2>
          {insight.in_flight ? <HonestBadge state="open_month" /> : <StatusChip>Books closed</StatusChip>}
          <Link href={href('/spending')} className="link ml-auto text-sm">
            Open Spending
          </Link>
        </div>
        <p className="px-[4px] text-sm text-ink-2">
          You spent{' '}
          {insight.change_bp !== null ? (
            <>
              <span className="num">{bp(Math.abs(insight.change_bp))}</span> (
              <span className="num">{cents(Math.abs(insight.change))}</span>)
            </>
          ) : (
            <span className="num">{cents(Math.abs(insight.change))}</span>
          )}{' '}
          {up ? 'more' : 'less'} on spending than in {monthLong(insight.previous_period)}.
          {insight.in_flight && ' This month is in flight, so these changes may move before it closes.'}
        </p>
      </div>
      <div className="movers">
        {insight.movers.map((m) => (
          <Link key={m.name} href={href('/spending')} className="panel mover">
            <h3>{m.name}</h3>
            <MonthBars months={vendorMonths(run, m.name, insight.period)} />
            <b className="num">{cents(m.change, { sign: true })}</b>
            <span className={m.change > 0 ? 'text-sm font-semibold text-bad' : 'text-sm text-muted'}>
              {m.change_bp === null ? (
                'New this month'
              ) : (
                <>
                  <span className="num">{bp(m.change_bp, 0, true)}</span> on{' '}
                  {monthLong(insight.previous_period)}
                </>
              )}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** The month's money, on dark glass: what's in the bank, in against out, and who was paid. */
function MoneyRow({ run }: { run: SavedRun }) {
  const month = lastCompleteMonth(run.company.data_as_of);
  const read = novaReadFigures(run);
  const cash = findResult(run, 'available_cash', AS_OF)?.value ?? null;
  const held = seriesOf(run, 'cash_month_end').flatMap((r) => (r.value === null ? [] : [r.value]));
  const out = new Map(seriesOf(run, 'cash_burn').map((r) => [r.period, r.value]));
  const money = seriesOf(run, 'cash_revenue')
    .slice(-12)
    .map((r) => ({ month: r.period, in: r.value ?? 0, out: out.get(r.period) ?? 0 }));
  const total = findResult(run, 'gross_burn', month)?.value ?? null;
  const vendors = spendingView(run, { range: '3m', compare: false }).vendors.slice(0, 4);
  const more = keyedResults(run, 'expense_by_vendor', month).length > vendors.length;
  const slices: Slice[] = [
    ...vendors.map((x) => ({ name: x.label, cents: x.figure.value })),
    ...(more ? [{ name: 'Everyone else', cents: null }] : []),
  ];
  return (
    <div
      className="row"
      style={{ ['--c' as string]: 'minmax(0,0.9fr) minmax(0,1.2fr) minmax(0,1.1fr)' }}
      data-slot="money-row"
    >
      <section className="panel deep card">
        <h2>Cash today</h2>
        <p className="big num mt-xs">
          <DrillFigure metric="available_cash" period={AS_OF} label="Cash today">
            {cents(cash)}
          </DrillFigure>
        </p>
        <Spark values={held.slice(-12)} zero quiet h={80} className="grow my-sm" />
        {read && (
          <dl className="pair">
            <div>
              <dt>
                {read.burn.value < 0 ? 'Made' : 'Net burn'}, {monthLong(read.burn.period)}
              </dt>
              <dd className="num">
                <DrillFigure
                  metric="net_cash_burn"
                  period={read.burn.period}
                  label={`Net Cash Burn, ${monthLong(read.burn.period)}`}
                >
                  {cents(Math.abs(read.burn.value))}
                </DrillFigure>
              </dd>
            </div>
            <div>
              <dt>
                MRR, {read.mrr.open ? `${monthShort(read.mrr.period)} so far` : monthLong(read.mrr.period)}
              </dt>
              <dd className="num">
                <DrillFigure
                  metric="mrr"
                  period={read.mrr.period}
                  label={`MRR, ${monthLong(read.mrr.period)}`}
                >
                  {cents(read.mrr.value)}
                </DrillFigure>
              </dd>
            </div>
          </dl>
        )}
      </section>
      <section data-nova="in-out" className="panel deep card">
        <h2>Money in vs money out</h2>
        <ul className="key mb-xs mt-2xs" aria-label="Chart key">
          <li>
            <i aria-hidden="true" className="box" /> In (Cash Revenue)
          </li>
          <li>
            <i aria-hidden="true" className="box" style={{ ['--k' as string]: 'var(--color-rule-2)' }} /> Out
            (Cash Burn)
          </li>
        </ul>
        <InOut money={money} label="Twelve months of money in against money out." />
      </section>
      <section data-nova="who-paid" className="panel deep card">
        <h2>Where the money went</h2>
        {total === null || slices.length === 0 ? (
          <p className="sub mt-2xs">No vendors in your books for {monthLong(month)}.</p>
        ) : (
          <>
            <p className="sub">
              <span className="num">
                <DrillFigure metric="gross_burn" period={month} label={`Gross Burn, ${monthLong(month)}`}>
                  {cents(total)}
                </DrillFigure>
              </span>{' '}
              of spending in {monthLong(month)}, by who was paid.
            </p>
            <div className="split">
              <Donut slices={slices} total={total} label="Spending by who was paid" />
              <ul className="legend">
                {slices.map((s, i) => (
                  <li key={s.name}>
                    <i aria-hidden="true" style={{ ['--k' as string]: `var(--p${i})` }} />
                    <span className="min-w-0 break-words">{s.name}</span>
                    {s.cents !== null && <b className="num">{cents(s.cents)}</b>}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/** Nova's own past cash calls beside what the bank then held (S8.8.1): saved rows, nothing worked out. */
function TrackRecord({ run }: { run: SavedRun }) {
  const { calls, hits, items } = trackCallsFrom(run.results);
  const shown = items.filter((c) => c.projectedCents !== null && c.actualCents !== null).slice(0, 4);
  if (shown.length === 0) return null;
  return (
    <section data-nova="track-record" className="grid gap-sm">
      <div className="sec">
        <div className="push">
          <h2>Can you trust the forecast?</h2>
          <p className="sub">Nova’s newest three-month cash calls, against what the bank then held.</p>
        </div>
        {calls !== null && hits !== null && (
          <StatusChip tone="gain">
            <span>
              <span className="num">{hits}</span> of <span className="num">{calls}</span> within{' '}
              <span className="num">10%</span>
            </span>
          </StatusChip>
        )}
      </div>
      <dl className="panel figs" style={{ ['--n' as string]: shown.length }}>
        {shown.map((c) => (
          <div key={c.month}>
            <dt>Called at the end of {monthLong(c.month)}</dt>
            <dd className="num">{cents(c.actualCents)}</dd>
            <dd>
              Nova said <span className="num">{cents(c.projectedCents)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function CommandCenter() {
  const run = useRun();
  const router = useRouter();
  const href = useViewHref();
  const founder = useFounder();
  const view = parseView(useSearchParams());
  const base = caseFacts(run, 'base');
  const worst = caseFacts(run, 'worst');
  const t = run.facts.tiles;
  const hasFacts = hasRunFacts(run);
  const [digits] = useRateDigits();
  const spending = run.facts.insights.find((i) => i.area === 'spending');
  const revenue = run.facts.insights.find((i) => i.area === 'revenue');
  const insights = keyInsights(run, digits);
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

  const since = run.facts.since;
  const landed = !run.facts.landed_unread;
  return (
    <div className="stack">
      <PageHeader
        title={founder === 'there' ? 'Hi there!' : `Hi, ${founder}!`}
        sub={
          <Figures
            text={`Your money ${lastsWords(run, 'base')}. ${base.neverOut !== null ? 'That’s on the base case: more money comes in than goes out from then on.' : base.lasts ? 'That’s on the base case: it doesn’t run out in the 24 months we forecast.' : `That’s on the base case, ${monthCount(base.n)} from now.`} ${worst.neverOut !== null ? `On the worst case it’s ${outMonthWords(run, 'worst')}.` : worst.lasts ? 'On the worst case it lasts more than 24 months too.' : `On the worst case it runs out in ${monthLong(worst.month)}.`}${hasFacts ? ' Nova has one thing for you to look at today.' : ''}`}
          />
        }
      />
      <Hero run={run} view={view} />

      {/* Polish item 11 (Arnav, 5 Dec 2026: "On Command Center (Recommended)"): the three that matter most. */}
      {(insights.length > 0 || spending) && (
        <div
          className="row"
          style={
            insights.length > 0 && spending ? { ['--c' as string]: 'minmax(0,1fr) minmax(0,1.9fr)' } : {}
          }
        >
          {insights.length > 0 && (
            <InsightList
              title={insights.length === 3 ? 'Three things to know' : 'What to know'}
              insights={insights}
            />
          )}
          {spending && <SpendingMoved run={run} insight={spending} />}
        </div>
      )}

      <MoneyRow run={run} />

      <section data-nova="vitals" className="grid gap-sm">
        <div className="sec">
          <h2>Your numbers</h2>
        </div>
        <div className="panels sm:grid-cols-2 xl:grid-cols-4">
          {homeCards(run, view).map((card) => (
            <HomeCardView key={card.id} card={card} />
          ))}
        </div>
      </section>

      <div className="panels">
        <ActionPreview />
      </div>

      {hasFacts && revenue && spending ? (
        <div className="panels lg:grid-cols-2">
          <InsightCard insight={revenue} nova="insight-revenue" />
          <LandedList items={run.facts.landed} />
        </div>
      ) : !run.meta.is_mock && (since !== undefined || revenue || spending || landed) ? (
        // S9 piece G: a real company's run (S9.2.1, S9.6.3, S9.6.4); a piece whose read failed is left out.
        (since !== undefined || revenue || landed) && (
          <div className="panels lg:grid-cols-2 xl:grid-cols-3">
            {since !== undefined && <SinceYesterday since={since} />}
            {revenue && <InsightCard insight={revenue} nova="insight-revenue" />}
            {landed && <JustLanded items={run.facts.landed} />}
          </div>
        )
      ) : (
        <NotReadyYet title="What changed and what just landed" as="h2">
          The biggest moves in revenue and spending, and the latest payments in and out, arrive with your next
          numbers.
        </NotReadyYet>
      )}

      <TrackRecord run={run} />

      <div className="foot">
        {hasFacts ? (
          <TrustLine trust={run.facts.trust} onNeedYou={() => router.push(href('/alerts'))} />
        ) : run.facts.evidence ? (
          <EvidenceLine evidence={run.facts.evidence} />
        ) : (
          <NotReadyYet title="The checks behind these numbers" as="h2">
            How many rows matched and which checks passed arrive with your next numbers.
          </NotReadyYet>
        )}
        <Link href={href('/report')} className="btn btn-sm">
          <FileText size={16} aria-hidden="true" /> Board report
        </Link>
      </div>
    </div>
  );
}
