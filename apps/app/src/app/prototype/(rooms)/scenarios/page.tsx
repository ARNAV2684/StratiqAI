'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Banner,
  Button,
  Card,
  ForecastChart,
  Grid,
  Num,
  Page,
  Slider,
  StatusPill,
  TextArea,
  buttonClass,
  formatDate,
  formatMoney,
  formatMonth,
  formatPercent,
  useToast,
} from '@stratiq/ui';
import { customVersions, forecast, forecastMonths, headline, scenarios } from '../../mock-data';
import { forecastLabels } from '../../_components/bits';
import { RoomHeader } from '../../_components/rooms-shell';

/**
 * PROTOTYPE ONLY · TOY MATHS.
 * The real Custom scenario is an engine trial run (S10.2.1): the screen sends the inputs and
 * draws the series it gets back. Here, so the sliders move the chart, a few lines of toy
 * arithmetic stand in for the engine. It changes this chart only. Never copy it into the app.
 */
function toyCustomSeries(
  revenueGrowthPct: number,
  expenseGrowthPct: number,
  capEarlyPct: number,
  capLatePct: number,
) {
  const clamp = (v: number, cap: number) => Math.max(-cap, Math.min(cap, v));
  let receipts: number = scenarios.startingReceipts;
  let outflows: number = scenarios.startingOutflows;
  let cash: number = headline.cash;
  const series: number[] = [];
  for (let i = 0; i < 24; i++) {
    const cap = (i < 12 ? capEarlyPct : capLatePct) / 100;
    receipts *= 1 + clamp(revenueGrowthPct / 100, cap);
    outflows *= 1 + clamp(expenseGrowthPct / 100, cap);
    cash -= outflows - receipts;
    series.push(Math.round(cash / 100) * 100);
  }
  const firstBelowZero = series.findIndex((v) => v < 0);
  return { series, runsOut: firstBelowZero === -1 ? null : (forecastMonths[firstBelowZero] ?? null) };
}

const signed = (pct: number) => `${pct > 0 ? '+' : ''}${pct.toFixed(1)}% a month`;

export default function ScenariosPage() {
  const { toast } = useToast();
  const [revenueGrowth, setRevenueGrowth] = useState(3.5);
  const [expenseGrowth, setExpenseGrowth] = useState(2);
  const [capEarly, setCapEarly] = useState(20);
  const [capLate, setCapLate] = useState(10);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [versions, setVersions] = useState<
    {
      id: string;
      label: string;
      saved: string;
      author: string;
      reason: string;
      runsOut: string | null;
      inputs: string;
    }[]
  >(
    customVersions.map((v) => ({
      id: v.id,
      label: v.label,
      saved: v.saved,
      author: v.author,
      reason: v.reason,
      runsOut: v.runsOut,
      inputs: `Revenue ${signed(v.revenueGrowth * 100)}, expenses ${signed(v.expenseGrowth * 100)}`,
    })),
  );

  const custom = toyCustomSeries(revenueGrowth, expenseGrowth, capEarly, capLate);
  const customRunsOut = custom.runsOut ? formatMonth(custom.runsOut, { long: true }) : 'More than 24 months';

  const save = () => {
    if (reason.trim().length < 3) {
      setReasonError('Say why you are making this change. It is saved with the scenario.');
      return;
    }
    setReasonError('');
    setVersions((list) => [
      {
        id: `v${list.length + 1}`,
        label: `Version ${list.length + 1}`,
        saved: '2026-11-19',
        author: 'Priya Raman',
        reason: reason.trim(),
        runsOut: custom.runsOut,
        inputs: `Revenue ${signed(revenueGrowth)}, expenses ${signed(expenseGrowth)}`,
      },
      ...list,
    ]);
    setReason('');
    toast('Saved as a new version. It is in your Decisions history.');
  };

  return (
    <Page>
      <RoomHeader
        title="Scenarios"
        description="If I do this, this happens. Try a change and watch your cash."
        noRange
        actions={
          <Link className={buttonClass('secondary')} href="/prototype/scenarios/decisions">
            Decisions history
          </Link>
        }
      />

      <Grid columns={3}>
        {[scenarios.base, scenarios.best, scenarios.worst].map((s) => (
          <Card
            key={s.name}
            level={3}
            title={s.name}
            description={s.how}
            actions={<StatusPill tone="neutral">Read-only</StatusPill>}
          >
            <p className="sq-muted sq-small">Cash runs out in</p>
            <p style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
              <Num>{formatMonth(s.runsOut, { long: true })}</Num>
            </p>
            <p className="sq-small">
              Revenue <Num>{formatPercent(s.revenueGrowth, { sign: true })}</Num> a month · expenses{' '}
              <Num>{formatPercent(s.expenseGrowth, { sign: true, decimals: 2 })}</Num> a month
            </p>
          </Card>
        ))}
      </Grid>
      <p className="sq-muted sq-small">
        {scenarios.startingNote} Growth is capped at{' '}
        {formatPercent(scenarios.caps.months1to12, { decimals: 0 })} a month for months 1–12 and{' '}
        {formatPercent(scenarios.caps.months13to24, { decimals: 0 })} for months 13–24, in both directions.
      </p>

      <Card
        title="Your Custom scenario"
        description="Move the sliders. The dashed line changes; nothing else does."
        actions={<StatusPill tone="warn">Custom scenario, not your base forecast</StatusPill>}
      >
        <Banner tone="info">
          Custom shows on this chart only. It never changes your cards, Base, Best, Worst or the AI CFO&apos;s
          answers about current numbers.
        </Banner>
        <div className="grid gap-6 pt-4 lg:grid-cols-[320px_1fr]">
          <form
            className="flex flex-col gap-4"
            aria-label="Custom scenario inputs"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <Slider
              label="Revenue growth"
              min={-20}
              max={20}
              step={0.5}
              value={revenueGrowth}
              onChange={setRevenueGrowth}
              valueText={signed(revenueGrowth)}
            />
            <Slider
              label="Expense growth"
              min={-20}
              max={20}
              step={0.5}
              value={expenseGrowth}
              onChange={setExpenseGrowth}
              valueText={signed(expenseGrowth)}
            />
            <Slider
              label="Growth cap, months 1–12"
              min={5}
              max={20}
              step={1}
              value={capEarly}
              onChange={setCapEarly}
              valueText={`${capEarly}% a month`}
            />
            <Slider
              label="Growth cap, months 13–24"
              min={5}
              max={10}
              step={1}
              value={capLate}
              onChange={setCapLate}
              valueText={`${capLate}% a month`}
            />
            <TextArea
              label="Why are you making this change?"
              hint="Required. Saved with the scenario in your Decisions history."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              error={reasonError || undefined}
              rows={3}
            />
            <Button type="submit">Save with a reason</Button>
            <p className="sq-muted sq-small">
              Prototype only: the dashed line uses toy maths in the browser. In the real app the engine runs
              the scenario.
            </p>
          </form>
          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="sq-card" style={{ boxShadow: 'none' }}>
                <p className="sq-muted sq-small">Right now · Base</p>
                <p style={{ fontSize: 'var(--sq-text-lg)', fontWeight: 'var(--sq-weight-bold)' }}>
                  <Num>{formatMonth(scenarios.base.runsOut, { long: true })}</Num>
                </p>
                <p className="sq-muted sq-small">Cash runs out</p>
              </div>
              <div className="sq-card" style={{ boxShadow: 'none', borderColor: 'var(--sq-chart-custom)' }}>
                <p className="sq-muted sq-small">If I do this · Custom</p>
                <p
                  style={{ fontSize: 'var(--sq-text-lg)', fontWeight: 'var(--sq-weight-bold)' }}
                  data-testid="custom-runs-out"
                >
                  <Num>{customRunsOut}</Num>
                </p>
                <p className="sq-muted sq-small">{custom.runsOut ? 'Cash runs out' : 'Cash lasts'}</p>
              </div>
            </div>
            <ForecastChart
              label={`Projected cash for 24 months: Base, the Best to Worst range, and your Custom scenario (${signed(revenueGrowth)} revenue, ${signed(expenseGrowth)} expenses)`}
              months={forecastLabels}
              base={[...forecast.base]}
              best={[...forecast.best]}
              worst={[...forecast.worst]}
              custom={custom.series}
              customLabel="Custom scenario"
              floor={-150000}
            />
          </div>
        </div>
      </Card>

      <Card title="Saved versions" description="Every save is a new version. Nothing is overwritten.">
        <ol className="flex flex-col gap-3">
          {versions.map((v) => (
            <li
              key={v.id}
              className="flex flex-wrap items-start justify-between gap-2"
              style={{ borderTop: '1px solid var(--sq-color-border)', paddingTop: 'var(--sq-space-3)' }}
            >
              <div>
                <p style={{ fontWeight: 'var(--sq-weight-bold)' }}>
                  {v.label} · <span data-sq-number="">{v.inputs}</span>
                </p>
                <p className="sq-small">“{v.reason}”</p>
                <p className="sq-muted sq-small">
                  {v.author} · {formatDate(v.saved)}
                </p>
              </div>
              <p className="sq-small">
                Cash runs out:{' '}
                <Num>{v.runsOut ? formatMonth(v.runsOut, { long: true }) : 'More than 24 months'}</Num>
              </p>
            </li>
          ))}
        </ol>
        <p className="sq-muted sq-small" style={{ marginTop: 'var(--sq-space-3)' }}>
          Lowest Base balance in the next 24 months: <Num>{formatMoney(headline.lowestProjectedBalance)}</Num>
          .
        </p>
      </Card>
    </Page>
  );
}
