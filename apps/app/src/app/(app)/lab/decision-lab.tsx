'use client';
/**
 * Decision Lab, the scenarios page (S10 chunk E: S10.3.1, S10.3.2, S10.3.4, S10.6.1, S10.6.5), from Nova's
 * (S2.2.5) with the study's layout (S2.6.15): the what-if card "if I do this" beside "right now", the cases as
 * rows with how each is built, the three-case chart with the what-if on it, and the runway waterfall.
 *
 * Any what-if works now, on any company's saved run: hires (any number, cost and start month), revenue and
 * expense growth, and the two caps. Each edit is a trial run on the server (`/api/what-if/trial`); nothing is
 * saved, and the page only looks values up (rule 6). Base, Best and Worst are the saved run's, read-only.
 *
 * Arnav, 2 Dec 2026: "Start from today's page, show you running"; "Hide it until Nova can answer" (the "Ask Nova
 * about this" button, until Nova's what-if tools); "Keep these limits". Saving with a reason is chunk F.
 *
 * The redesign, step 5 (8 Dec 2026): the what-if in one card at the left, Nova's answer dark beside it with the 24
 * months it covers, then the chart, what each change does, saving, the cases and the saved versions. The runway map
 * (from the Visual Lab, 10 Dec 2026) sits under the cases; a square fills the editor.
 */
import { useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AS_OF, findResult, seriesOf, type SavedRun } from '@stratiq/mock-run';
import {
  ArrivesLater,
  Figures,
  PageHeader,
  Segmented,
  StatusChip,
  cents,
  monthCount,
  monthLong,
  usePageBriefing,
  type Case,
  type CashPoint,
} from '@stratiq/ui/nova';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, clsx } from '@stratiq/ui/nova/kit';
import { ForecastChart } from '@/components/charts/forecast-chart';
import { RunwayMapCard } from '@/components/charts/lab/lab-cards';
import { MonthRace, MonthsFall } from '@/components/charts/what-if';
import { Smoke } from '@/components/look/smoke';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { runwayStatus } from '@/lib/home/cards';
import { fieldProblems } from '@/lib/what-if/field-problems';
import { growthFromLink, growthPicked } from '@/lib/what-if/link';
import type { WhatIfRunway, WhatIfView } from '@/lib/what-if/trial';
import { caseLines } from './case-lines';
import { cashFlowPositiveMonth, lastsWords } from '@/lib/format/month-words';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { Problems } from './problems';
import { useTrial, type WhatIfInput } from './use-trial';
import { WhatIfEditor } from './what-if-editor';
import { SaveBox } from './save-box';
import { SavedVersions } from './saved-versions';
import { useVersions } from './use-versions';

const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };
const points = (run: SavedRun, metric: string, scenario: '' | Case = ''): CashPoint[] =>
  seriesOf(run, metric, scenario).map((r) => ({ month: r.period, cents: r.value ?? 0 }));

function caseRow(run: SavedRun, c: Case) {
  return {
    month: findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null,
    n: findResult(run, 'projected_runway_months_from_now', AS_OF, c)?.value ?? null,
    lowest: findResult(run, 'lowest_projected_balance', AS_OF, c)?.value ?? null,
    positive: findResult(run, 'cash_flow_positive_month', AS_OF, c)?.value ?? null,
    /** ADR-0101: the case never runs out and turns cash-flow positive. */
    neverOut: cashFlowPositiveMonth(run, c) !== null,
    outNow: runwayStatus(run, c) === 'out_of_cash_now',
  };
}

const PAGE_SUB =
  'Test a decision before you make it. A what-if never changes your forecast; it sits beside it.';

/** A run with no forecast (under 6 complete months, ADR-0101) has nothing to try a what-if on. */
export function DecisionLab() {
  const run = useRun();
  if (seriesOf(run, 'forecast_ending_cash', 'base').length === 0)
    return (
      <div className="stack">
        <PageHeader title="What if…?" sub={PAGE_SUB} />
        <NotReadyYet title="What-ifs" as="h2">
          A what-if starts from your forecast, which needs 6 complete months of your books.
        </NotReadyYet>
      </div>
    );
  return <Lab />;
}

/** "lasts until July 2027", "lasts more than 24 months", "has run out already". */
function lasts(r: WhatIfRunway): string {
  if (r.status === 'cash_flow_positive') return 'never runs out on the forecast';
  if (r.status === 'more_than_24_months') return 'lasts more than 24 months';
  if (r.status === 'out_of_cash_now') return 'has run out already';
  return `lasts until ${monthLong(r.month)}`;
}

function runsOut(r: WhatIfRunway): string {
  if (r.status === 'cash_flow_positive') return 'Never runs out';
  if (r.status === 'more_than_24_months') return 'Lasts 24+ months';
  if (r.status === 'out_of_cash_now') return 'Out of cash now';
  return monthLong(r.month);
}

/** Forecast months the money covers: none when it's gone already, null when it lasts past all 24. */
const monthsCovered = (r: WhatIfRunway) => (r.status === 'out_of_cash_now' ? 0 : r.monthsFromNow);
const monthsWords = (n: number | null) => (n === null ? '24+ months' : monthCount(n));

/** What the what-if is, in a few words: "3 people from March 2027", or "your what-if". */
function whatItIs(input: WhatIfInput): { title: string; withIt: string } {
  const onlyOneHire =
    input.hires.length === 1 &&
    [input.revenueGrowthPpm, input.costGrowthPpm, input.capFirstYearPpm, input.capSecondYearPpm].every(
      (v) => v === null,
    );
  const h = input.hires[0];
  if (onlyOneHire && h)
    return {
      title: `Hire ${h.people} from ${monthLong(h.startMonth)}`,
      withIt: `With ${h.people} ${h.people === 1 ? 'person' : 'people'} from ${monthLong(h.startMonth)}`,
    };
  return { title: 'Your what-if', withIt: 'With this what-if' };
}

/** The waterfall's first and last totals: today's months of money and the what-if's, from the engine. */
function direction(view: WhatIfView): 'shorter' | 'longer' | 'same' {
  const from = view.waterfall[0]?.to ?? 0;
  const to = view.waterfall.at(-1)?.to ?? 0;
  return to < from ? 'shorter' : to > from ? 'longer' : 'same';
}

const CHIP = {
  shorter: ['risk', 'Runway gets shorter'],
  longer: ['gain', 'Runway gets longer'],
  same: ['mute', 'Runway doesn’t change'],
} as const;

const FROM_BASE: WhatIfInput = {
  revenueGrowthPpm: null,
  costGrowthPpm: null,
  capFirstYearPpm: null,
  capSecondYearPpm: null,
  hires: [],
};

/** "Try one of these": what-ifs to start from. Each only fills in the editor. */
function starters(hire: WhatIfInput['hires'][number]): { label: string; input: WhatIfInput }[] {
  const slow = { costGrowthPpm: 40_000 };
  return [
    {
      label: `Hire two people in ${monthLong(hire.startMonth)}`,
      input: { ...FROM_BASE, hires: [hire] },
    },
    { label: 'Spending grows 4% a month', input: { ...FROM_BASE, ...slow } },
    { label: 'Revenue grows 18% a month', input: { ...FROM_BASE, revenueGrowthPpm: 180_000 } },
    { label: 'Hire two, spending grows 4%', input: { ...FROM_BASE, ...slow, hires: [hire] } },
  ];
}

function Lab() {
  const run = useRun();
  const practice = Boolean(run.meta.is_mock);
  const forecastMonths = seriesOf(run, 'forecast_ending_cash', 'base').map((r) => r.period);
  const sample = {
    people: 2,
    monthlyCostCents: 1_500_000,
    startMonth: forecastMonths[4] ?? forecastMonths[0] ?? '',
  };
  // A link with growth in it (the Visual Lab's runway map made these until 10 Dec 2026) opens with it filled in.
  const asked = growthFromLink(useSearchParams());
  const [input, setInput] = useState<WhatIfInput>(() =>
    asked ? { ...FROM_BASE, ...asked } : { ...FROM_BASE, hires: [sample] },
  );
  const [view, setView] = useState<'cash' | 'burn'>('cash');
  const edit = (next: WhatIfInput) => setInput(next);
  // The runway map below (Arnav, 10 Dec 2026: "Runway map --> Decision Lab"): a square fills the editor with its
  // growth, as its link did from the Visual Lab, and brings the editor into view.
  const editor = useRef<HTMLDivElement>(null);
  const pick = (moneyIn: number, moneyOut: number) => {
    edit({ ...FROM_BASE, ...growthPicked(moneyIn, moneyOut) });
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    editor.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  };
  // Review fix 13 (Arnav, 6 Dec 2026: the cap "should show 20% (10% after month 12) to match the engine"):
  // the editor always opens on Base with the engine's standard caps and a sample hire. A saved version (it
  // opened on the newest one before, S10.3.3) opens only from "Open in the editor" in the list below.
  const versions = useVersions(practice, () => undefined);
  const problems = fieldProblems(input, forecastMonths);
  const wrong = Object.keys(problems).length > 0;
  const trial = useTrial(input, practice, !wrong);
  const t = trial.view;
  const base = caseRow(run, 'base');
  const custom: CashPoint[] | undefined = t?.months.map((m) => ({ month: m.month, cents: m.endingCash }));
  const nowMonths = base.outNow ? 0 : base.n;
  // The words name the entry the answer is for, never one still being worked out or one that was refused.
  const named = whatItIs(trial.answeredFor ?? FROM_BASE);
  const rightNow = lastsWords(run, 'base');
  const [rateDigits] = useRateDigits();
  const lines = caseLines(run, rateDigits);

  usePageBriefing('lab', [
    {
      anchor: 'lab-hire',
      text: "This is where we test decisions before we make them. Try a hire, or change how fast we grow. I'll redraw the forecast as you go, and nothing is saved.",
    },
    {
      anchor: 'lab-verdict',
      text: t
        ? `${named.withIt}, our money ${lasts(t.runway)}. Right now it ${rightNow}.`
        : 'Change something and I’ll show you what it does.',
    },
  ]);

  return (
    <div className="stack">
      <PageHeader title="What if…?" sub={PAGE_SUB} />
      <div className="flex flex-wrap gap-xs" role="group" aria-label="Try one of these">
        {starters(sample).map((p) => (
          <button
            key={p.label}
            type="button"
            className="pick idea"
            aria-pressed={JSON.stringify(p.input) === JSON.stringify(input)}
            onClick={() => edit(p.input)}
          >
            <span>
              <Figures text={p.label} />
            </span>
          </button>
        ))}
      </div>
      <div className="lab">
        <div ref={editor} className="stack lab-edit scroll-mt-[80px]">
          <WhatIfEditor
            value={input}
            onChange={edit}
            problems={problems}
            months={forecastMonths}
            baseRevenuePpm={findResult(run, 'growth_revenue_raw', AS_OF, 'base')?.value ?? null}
            baseCostPpm={findResult(run, 'growth_cost_raw', AS_OF, 'base')?.value ?? null}
          />
          <ArrivesLater title="Raise money, win or lose a customer, cut a cost" when="after V1">
            These levers from Nova’s demo come later. For now, a lost customer is slower revenue growth and a
            cut cost is slower expense growth.
          </ArrivesLater>
        </div>

        <div className="stack">
          <section
            data-nova="lab-card"
            className="panel deep plasma card"
            style={{ ['--smoke' as string]: 0.22 }}
            aria-busy={trial.pending}
          >
            <Smoke />
            <div className="card-h">
              <h2 className="text-ink-2">
                <Figures text={named.title} />
              </h2>
              <StatusChip tone="arc">What-if, vs Base</StatusChip>
              {t && <StatusChip tone={CHIP[direction(t)][0]}>{CHIP[direction(t)][1]}</StatusChip>}
            </div>
            <Problems problems={trial.problems} />
            {t ? (
              <p data-nova="lab-verdict" className="say" aria-live="polite">
                <Figures text={`${named.withIt}, your money ${lasts(t.runway)}. Right now it ${rightNow}.`} />
              </p>
            ) : (
              trial.problems.length === 0 && (
                <p className="say">
                  {wrong ? 'Fix the marked field and the answer comes back.' : 'Working it out…'}
                </p>
              )
            )}
            {t?.hires.some((h) => h.startsAfterForecast) && (
              <p className="mt-sm text-sm text-muted">
                A hire that starts after the 24 months changes nothing here.
              </p>
            )}
            <MonthRace
              now={{ months: nowMonths, text: monthsWords(nowMonths) }}
              trial={
                t ? { months: monthsCovered(t.runway), text: monthsWords(monthsCovered(t.runway)) } : null
              }
            />
            {t && (
              <dl className="facts two">
                {[
                  [
                    'Money runs out',
                    runsOut(t.runway),
                    `Right now: ${base.month ? monthLong(base.month) : base.neverOut ? 'Never runs out' : 'Lasts 24+ months'}`,
                  ],
                  ['Lowest cash', cents(t.lowest.cents), `Right now: ${cents(base.lowest)}`],
                ].map(([k, v, was]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd className={clsx('num', k === 'Lowest cash' && t.lowest.cents < 0 && 'text-bad')}>
                      <Figures text={v!} />
                    </dd>
                    <dd className="was">
                      <Figures text={was!} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <section className="panel thin card">
            <div className="card-h">
              <h2>{view === 'cash' ? 'Cash at the end of each month' : 'Net burn each month, on Base'}</h2>
              <Segmented
                label="Chart"
                size="sm"
                value={view}
                onChange={setView}
                options={[
                  { id: 'cash', label: 'Cash' },
                  { id: 'burn', label: 'Burn' },
                ]}
              />
            </div>
            {view === 'cash' ? (
              <ForecastChart
                history={points(run, 'cash_month_end').slice(-6)}
                paths={{
                  base: points(run, 'forecast_ending_cash', 'base'),
                  best: points(run, 'forecast_ending_cash', 'best'),
                  worst: points(run, 'forecast_ending_cash', 'worst'),
                }}
                selected="base"
                cashOut={base.month ? String(base.month) : null}
                positive={null}
                blueIsCustom
                custom={custom}
                customOut={t?.runway.month ?? null}
                height={290}
              />
            ) : (
              <div
                className="mt-sm h-[290px]"
                role="img"
                aria-label="Net burn each forecast month, base case"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={seriesOf(run, 'forecast_net_burn', 'base').map((r) => ({
                      label: r.period,
                      v: r.value ?? 0,
                    }))}
                    margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
                  >
                    <XAxis
                      dataKey="label"
                      tick={TICK}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--color-rule)' }}
                      interval={5}
                      tickMargin={8}
                      tickFormatter={(m) => monthLong(m).replace(/ \d{2}(\d{2})$/, " '$1")}
                    />
                    <YAxis
                      tickFormatter={(v) => cents(Number(v), { compact: true })}
                      tick={TICK}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                    />
                    <Tooltip
                      formatter={(v) => [cents(Number(v)), 'Net burn']}
                      labelFormatter={(m) => monthLong(String(m))}
                    />
                    <Bar dataKey="v" fill="var(--color-cool)" radius={[2, 2, 0, 0]} maxBarSize={12} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            {view === 'cash' && (
              <ul className="key mt-sm" aria-label="Chart key">
                <li>
                  <i aria-hidden="true" className="ink" /> Base, right now
                </li>
                <li>
                  <i aria-hidden="true" className="dash" /> Best and Worst
                </li>
                {custom && (
                  <li>
                    <i aria-hidden="true" /> Custom (your what-if)
                  </li>
                )}
              </ul>
            )}
            <p data-nova="lab-chart-only" className="mt-sm text-sm text-ink-2">
              <strong className="font-medium">Custom shows on this chart only.</strong> Your cards, Base, Best
              and Worst, and Nova’s answers about today never change.
            </p>
          </section>

          <div className="row" style={{ ['--c' as string]: 'minmax(0, 1.15fr) minmax(0, 1fr)' }}>
            <section data-nova="lab-waterfall" className="panel card">
              <h2>What each change does</h2>
              <p className="sub">
                Months of money left, one change at a time. Blue adds months, red costs them.
              </p>
              {wrong && <p className="mt-sm text-sm text-muted">Fix the marked field to see this.</p>}
              {t && (
                <>
                  <MonthsFall
                    bars={t.waterfall}
                    label={`Months of money: ${t.waterfall.map((b) => `${b.label} ${b.text}`).join(', ')}`}
                  />
                  <ul className="key" aria-label="Chart key">
                    <li>
                      <i aria-hidden="true" className="dash" /> 12-month line
                    </li>
                  </ul>
                </>
              )}
            </section>
            <section className="panel card">
              <h2>Keep this one</h2>
              <p className="sub">Nova remembers the reason, so you can look back on it.</p>
              <SaveBox
                input={input}
                practice={practice}
                canSave={versions.canSave}
                blocked={wrong}
                onSaved={() => void versions.reload()}
              />
            </section>
          </div>

          <section className="panel card">
            <h2>The cases</h2>
            {/* At phone width the cases slide inside this box instead of being cut off (S9.5.2). The keyboard
                can reach and scroll it, and it has a name (S9.5.3: nothing inside can take focus). */}
            <div
              className="relative mt-sm overflow-x-auto"
              tabIndex={0}
              role="region"
              aria-label="Base, Best and Worst cases"
            >
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Case</th>
                    <th scope="col">Money runs out</th>
                    <th scope="col" className="text-right">
                      Months
                    </th>
                    <th scope="col" className="text-right">
                      Lowest cash
                    </th>
                    <th scope="col">Cash-flow positive</th>
                  </tr>
                </thead>
                <tbody>
                  {(['base', 'best', 'worst'] as Case[]).map((c) => {
                    const r = caseRow(run, c);
                    return (
                      <tr key={c}>
                        <th scope="row" className="font-medium capitalize">
                          {c}
                        </th>
                        <td className="num">
                          {r.month ? monthLong(r.month) : r.neverOut ? 'Never runs out' : 'Lasts 24+ months'}
                        </td>
                        <td className="num text-right">{r.n ?? '24+'}</td>
                        <td className={clsx('num text-right', (r.lowest ?? 0) < 0 && 'text-bad')}>
                          {cents(r.lowest)}
                        </td>
                        <td className="num">{r.positive ? monthLong(r.positive) : 'Not in 24 months'}</td>
                      </tr>
                    );
                  })}
                  {t && (
                    <tr>
                      <th scope="row" className="font-medium">
                        Custom
                      </th>
                      <td className="num">{runsOut(t.runway)}</td>
                      <td className="num text-right">{monthsCovered(t.runway) ?? '24+'}</td>
                      <td className={clsx('num text-right', t.lowest.cents < 0 && 'text-bad')}>
                        {cents(t.lowest.cents)}
                      </td>
                      <td className="num">
                        {t.cashFlowPositiveMonth ? monthLong(t.cashFlowPositiveMonth) : 'Not in 24 months'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <dl data-nova="lab-cases" className="mt-md space-y-xs text-sm">
              {lines.map((l) => (
                <div key={l.name}>
                  <dt className="inline font-medium text-ink">{l.name}: </dt>
                  <dd className="inline text-ink-2">
                    <Figures text={l.how} />
                    {l.rates && (
                      <span className="text-muted">
                        {' '}
                        <Figures text={`${l.rates}.`} />
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <RunwayMapCard onPick={pick} />

          <SavedVersions
            state={versions}
            practice={practice}
            onOpen={(v) => edit({ ...v.choices, hires: v.choices.hires.map((h) => ({ ...h })) })}
            onShowMore={() => void versions.showMore()}
          />
        </div>
      </div>
    </div>
  );
}
