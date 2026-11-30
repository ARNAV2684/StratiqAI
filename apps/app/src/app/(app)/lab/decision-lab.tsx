'use client';
/**
 * Decision Lab (S2.2.5), from Nova's: test a decision before you make it. With the study's layout
 * (S2.6.15): a scenario card, KPI tiles "vs Base", the four cases as rows, the three-case chart with a
 * Cash / Burn switch, and the runway waterfall. The hire input (S2.6.22, L19) picks from the run's hire
 * what-ifs; any other change waits for the engine (S10). Saving asks "Why are you considering this?"
 * (S2.8.2). The page only looks values up.
 */
import { useState } from 'react';
import { AS_OF, findResult, seriesOf, type HireWhatIf, type SavedRun } from '@stratiq/mock-run';
import {
  ArrivesLater,
  Figures,
  PageHeader,
  RunwayChart,
  RunwayWaterfall,
  Segmented,
  StatusChip,
  cents,
  monthCount,
  monthLong,
  useNova,
  usePageBriefing,
  type Case,
  type CashPoint,
} from '@stratiq/ui/nova';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BookmarkPlus,
  clsx,
} from '@stratiq/ui/nova/kit';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';

const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };
const points = (run: SavedRun, metric: string, scenario: '' | Case = ''): CashPoint[] =>
  seriesOf(run, metric, scenario).map((r) => ({ month: r.period, cents: r.value ?? 0 }));

function caseRow(run: SavedRun, c: Case) {
  return {
    month: findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null,
    n: findResult(run, 'projected_runway_months_from_now', AS_OF, c)?.value ?? null,
    lowest: findResult(run, 'lowest_projected_balance', AS_OF, c)?.value ?? null,
    positive: findResult(run, 'cash_flow_positive_month', AS_OF, c)?.value ?? null,
  };
}

/**
 * The hire what-ifs are worked out ahead of time and saved with the run's facts; a run without them (a
 * real company's, until the engine runs custom what-ifs in S10) gets "not ready yet".
 */
export function DecisionLab() {
  const run = useRun();
  if (!hasRunFacts(run))
    return (
      <div>
        <PageHeader
          title="What if…?"
          sub="Test a decision before you make it. A what-if never changes your forecast; it sits beside it."
        />
        <div className="space-y-md">
          <NotReadyYet title="Hire people" as="h2">
            A hire&apos;s effect on your runway is worked out from your own forecast. It arrives once your
            numbers carry the what-ifs.
          </NotReadyYet>
          <ArrivesLater title="Raise money, win or lose a customer, cut a cost" when="S10">
            The other levers from Nova’s demo come back once the engine runs custom what-ifs.
          </ArrivesLater>
        </div>
      </div>
    );
  return <HireLab />;
}

function HireLab() {
  const run = useRun();
  const { toast } = useNova();
  const [people, setPeople] = useState(2);
  const [cost, setCost] = useState(1500000);
  const [start, setStart] = useState('2027-03');
  const [view, setView] = useState<'cash' | 'burn'>('cash');
  const [why, setWhy] = useState('');
  const pick: HireWhatIf | undefined = run.facts.what_ifs.find(
    (w) => w.people === people && w.cost_each === cost && w.start_month === start,
  );
  const base = caseRow(run, 'base');
  const custom: CashPoint[] | undefined = pick
    ? points(run, 'forecast_ending_cash', 'base').map((p, i) => ({
        month: p.month,
        cents: pick.ending_cash[i] ?? 0,
      }))
    : undefined;

  usePageBriefing('lab', [
    {
      anchor: 'lab-hire',
      text: "This is where we test decisions before we make them. Try a hire: how many people, what each one costs, and when they start. I'll show what it does to our runway.",
    },
    {
      anchor: 'lab-verdict',
      text: pick
        ? `With ${pick.people} ${pick.people === 1 ? 'person' : 'people'} from ${monthLong(pick.start_month)}, our money lasts until ${monthLong(pick.runway_month)}. Today it lasts until ${monthLong(base.month)}, so the hire costs us ${Math.abs(pick.change_months ?? 0)} ${Math.abs(pick.change_months ?? 0) === 1 ? 'month' : 'months'} of runway.`
        : 'Pick a hire and I’ll show you what it does.',
    },
  ]);

  return (
    <div>
      <PageHeader
        title="What if…?"
        sub="Test a decision before you make it. A what-if never changes your forecast; it sits beside it."
      />
      <div className="grid items-start gap-xl xl:grid-cols-[400px_minmax(0,1fr)]">
        <div className="space-y-md">
          <section data-nova="lab-hire" className="panel space-y-md p-lg">
            <h2 className="text-xl">Hire people</h2>
            <fieldset>
              <legend className="label mb-xs">How many people</legend>
              <Segmented
                label="How many people"
                value={String(people) as '1' | '2' | '3'}
                onChange={(v) => setPeople(Number(v))}
                options={[
                  { id: '1', label: '1' },
                  { id: '2', label: '2' },
                  { id: '3', label: '3' },
                ]}
              />
            </fieldset>
            <fieldset>
              <legend className="label mb-xs">Monthly cost each</legend>
              <Segmented
                label="Monthly cost each"
                value={String(cost) as '1000000' | '1500000'}
                onChange={(v) => setCost(Number(v))}
                options={[
                  { id: '1000000', label: '$10,000' },
                  { id: '1500000', label: '$15,000' },
                ]}
              />
            </fieldset>
            <fieldset>
              <legend className="label mb-xs">Start month</legend>
              <Segmented
                label="Start month"
                value={start as '2027-01' | '2027-03'}
                onChange={setStart}
                options={[
                  { id: '2027-01', label: 'January 2027' },
                  { id: '2027-03', label: 'March 2027' },
                ]}
              />
            </fieldset>
            <p className="text-xs text-muted">
              Practice: these are the hires the run has worked out. Any number, cost and month arrive with the
              engine (S10).
            </p>
          </section>
          <ArrivesLater title="Raise money, win or lose a customer, cut a cost" when="S10">
            The other levers from Nova’s demo come back once the engine runs custom what-ifs.
          </ArrivesLater>
        </div>

        <div className="panels">
          {pick && (
            <section data-nova="lab-card" className="p-lg md:p-xl">
              <div className="flex flex-wrap items-center justify-between gap-xs">
                <h2 className="text-lg">
                  Hire <span className="num">{pick.people}</span> from {monthLong(pick.start_month)}
                </h2>
                <StatusChip tone="arc">What-if, vs Base</StatusChip>
              </div>
              <ul className="mt-sm space-y-2xs text-sm text-ink-2">
                <li>
                  <span className="num">{pick.people}</span> ×{' '}
                  <span className="num">{cents(pick.cost_each)}</span> a month, from{' '}
                  {monthLong(pick.start_month)}
                </li>
                <li>
                  Runway:{' '}
                  <span className="num text-bad">
                    {pick.change_months === null ? '0' : `${pick.change_months} months`}
                  </span>
                </li>
                <li>
                  Money runs out: <span className="num text-ink">{monthLong(pick.runway_month)}</span> instead
                  of {monthLong(base.month)}
                </li>
              </ul>
              <dl className="mt-lg grid grid-cols-2 border-t border-rule sm:grid-cols-3">
                {[
                  [
                    'Months of money',
                    monthCount(pick.months_from_now),
                    `vs ${pick.base_months_from_now} on Base`,
                  ],
                  ['Money runs out', monthLong(pick.runway_month), `vs ${monthLong(base.month)}`],
                  ['Right now', monthLong(base.month), 'Base, no hires'],
                ].map(([k, v, s], i) => (
                  <div
                    key={k}
                    className={clsx('pt-sm pr-md', i > 0 && 'sm:border-l sm:border-rule sm:pl-md')}
                  >
                    <dt className="label text-xs">{k}</dt>
                    <dd className="num mt-2xs text-lg text-ink">{v}</dd>
                    <dd className="text-xs text-muted">
                      <Figures text={s} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section className="p-lg md:p-xl">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <h2 className="text-lg">The cases</h2>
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
            <div className="mt-md">
              {view === 'cash' ? (
                <RunwayChart
                  history={points(run, 'cash_month_end').slice(-6)}
                  paths={{
                    base: points(run, 'forecast_ending_cash', 'base'),
                    best: points(run, 'forecast_ending_cash', 'best'),
                    worst: points(run, 'forecast_ending_cash', 'worst'),
                  }}
                  selected="base"
                  cashOut={base.month ? String(base.month) : null}
                  custom={custom}
                  height={300}
                />
              ) : (
                <div className="h-[300px]" role="img" aria-label="Net burn each forecast month, base case">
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
            </div>
            <ul className="mt-xs flex flex-wrap gap-lg text-sm text-muted" aria-label="Chart key">
              <li className="flex items-center gap-xs">
                <span aria-hidden="true" className="w-4 border-t-2 border-cool" /> Base
              </li>
              <li className="flex items-center gap-xs">
                <span aria-hidden="true" className="w-4 border-t border-dashed border-muted" /> Best and Worst
              </li>
              {custom && (
                <li className="flex items-center gap-xs">
                  <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-accent" /> Custom
                  (your hires)
                </li>
              )}
            </ul>
            <table className="table mt-lg">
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
                      <td className="num">{r.month ? monthLong(r.month) : 'Lasts 24+ months'}</td>
                      <td className="num text-right">{r.n ?? '24+'}</td>
                      <td className={clsx('num text-right', (r.lowest ?? 0) < 0 && 'text-bad')}>
                        {cents(r.lowest)}
                      </td>
                      <td className="num">{r.positive ? monthLong(r.positive) : 'Not in 24 months'}</td>
                    </tr>
                  );
                })}
                {pick && (
                  <tr>
                    <th scope="row" className="font-medium">
                      Custom
                    </th>
                    <td className="num">{monthLong(pick.runway_month)}</td>
                    <td className="num text-right">{pick.months_from_now ?? '24+'}</td>
                    <td className="num text-right text-muted">Arrives with S10</td>
                    <td className="num text-muted">Arrives with S10</td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>

          {pick && (
            <section data-nova="lab-verdict" className="p-lg md:p-xl">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <h2 className="text-lg">Nova’s read</h2>
                <StatusChip tone="risk">Runway gets shorter</StatusChip>
              </div>
              <p className="mt-sm max-w-[60ch] text-xl leading-[1.4] text-ink">
                With <span className="num">{pick.people}</span> {pick.people === 1 ? 'person' : 'people'} from{' '}
                {monthLong(pick.start_month)}, your money lasts until {monthLong(pick.runway_month)}. Right
                now it lasts until {monthLong(base.month)}.
              </p>
              <div data-nova="lab-waterfall" className="well mt-lg p-md pt-lg">
                <RunwayWaterfall
                  bars={pick.waterfall}
                  caption="Months of money left, one change at a time. Green adds months, red costs them."
                />
              </div>
              <label className="mt-lg block">
                <span className="label mb-xs block">Why are you considering this?</span>
                <textarea
                  className="field min-h-[72px] w-full"
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                  placeholder="For example: to ship the analytics product before renewals."
                />
              </label>
              <div className="mt-sm flex flex-wrap gap-xs">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    toast(
                      why.trim()
                        ? 'Saving decisions with your reason arrives with Memory (S10). Nothing was saved.'
                        : 'Add a reason first: Nova remembers why you decided.',
                      'warn',
                    )
                  }
                >
                  <BookmarkPlus size={16} aria-hidden="true" /> Save decision to Memory
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent('nova:ask', {
                        detail: `Can we afford to hire ${pick.people} engineers?`,
                      }),
                    )
                  }
                >
                  Ask Nova about this
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
