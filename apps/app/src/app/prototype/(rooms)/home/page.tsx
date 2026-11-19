'use client';

import Link from 'next/link';
import {
  AI_CFO_NAME,
  Card,
  Chip,
  ForecastChart,
  Grid,
  Num,
  Page,
  StatusPill,
  buttonClass,
  formatMoney,
  formatMonth,
  formatMonthsCount,
  formatPercent,
} from '@stratiq/ui';
import {
  actionItems,
  confidence,
  forecast,
  headline,
  history,
  historyMonths,
  sinceYesterday,
  suggestedQuestions,
} from '../../mock-data';
import { DrillMetricCard, forecastLabels, useHistorySlice } from '../../_components/bits';
import { useAsk, useDrill } from '../../_components/providers';
import { RoomHeader } from '../../_components/rooms-shell';

const priorityTone = { High: 'bad', Medium: 'warn', Low: 'neutral' } as const;

export default function HomePage() {
  const { openDrill } = useDrill();
  const { openAsk } = useAsk();
  const { slice } = useHistorySlice();
  const topActions = actionItems.filter((a) => a.status === 'Open').slice(0, 3);

  return (
    <Page>
      <RoomHeader title="Home" description="Good morning, Priya. Here is where Northwind Labs stands." />

      <Card title="Since yesterday" description="What changed in your numbers since the last sync.">
        <ul className="flex flex-col gap-2">
          {sinceYesterday.map((line) => (
            <li key={line.id} className="flex flex-wrap items-baseline gap-2">
              <span data-sq-number="">{line.text}</span>
              {line.drill ? (
                <button type="button" className="sq-link-button" onClick={() => openDrill(line.drill)}>
                  See the rows
                </button>
              ) : (
                <Link className="sq-link sq-small" href="/prototype/actions">
                  Open Action required
                </Link>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Grid columns={4}>
        <DrillMetricCard
          drill="projected-runway"
          headline
          label="Cash runs out in"
          value={formatMonth(headline.projectedRunwayMonth, { long: true })}
          caption={`${headline.projectedRunwayMonths} months from now · Base forecast`}
          secondary={
            <div className="flex flex-col gap-1">
              <span>
                Current runway: <Num>{formatMonthsCount(headline.currentRunwayMonths)}</Num>
                <span className="sq-muted"> (cash ÷ 6-month average Net Cash Burn)</span>
              </span>
              <span className="sq-muted">
                Range: <Num>{formatMonth(headline.projectedRunwayWorst)}</Num> (Worst) to{' '}
                <Num>{formatMonth(headline.projectedRunwayBest)}</Num> (Best)
              </span>
            </div>
          }
        />
        <DrillMetricCard
          drill="cash"
          label="Cash in the bank"
          value={formatMoney(headline.cash)}
          caption="as of 31 Oct 2026"
          comparison={{ delta: formatMoney(headline.cashChange), direction: 'down', tone: 'bad' }}
          sparkline={slice(history.cash)}
          sparklineLabel="Cash trend over the chosen date range"
        />
        <DrillMetricCard
          drill="net-cash-burn"
          label="Cash burned last month"
          value={formatMoney(headline.netCashBurn)}
          caption="October 2026"
          comparison={{
            delta: formatPercent(headline.netCashBurnChangePct, { sign: true }),
            direction: 'up',
            tone: 'bad',
          }}
          sparkline={slice(history.netCashBurn)}
          sparklineLabel="Net Cash Burn trend over the chosen date range"
        />
        <DrillMetricCard
          drill="mrr"
          label="Monthly recurring revenue"
          value={formatMoney(headline.mrr)}
          caption="October 2026"
          comparison={{
            delta: formatPercent(headline.mrrGrowthPct, { sign: true }),
            direction: 'up',
            tone: 'good',
          }}
          sparkline={slice(history.mrr)}
          sparklineLabel="MRR trend over the chosen date range"
        />
      </Grid>

      <Card
        title="Where your cash is heading"
        description="The next 24 months. The line is your Base forecast; the shaded range runs from Worst to Best."
        actions={
          <>
            <StatusPill tone="info">{confidence.label}</StatusPill>
            <Link className="sq-link sq-small" href="/prototype/scenarios">
              Try a scenario
            </Link>
          </>
        }
      >
        <ForecastChart
          label="Projected cash for the next 24 months: Base forecast with the Best to Worst range. Cash runs out in November 2027 in the Base forecast."
          months={forecastLabels}
          base={[...forecast.base]}
          best={[...forecast.best]}
          worst={[...forecast.worst]}
          history={{
            labels: historyMonths.slice(-6).map((m) => formatMonth(m)),
            values: history.cash.slice(-6),
          }}
          floor={-150000}
        />
        <p className="sq-muted sq-small" style={{ marginTop: 'var(--sq-space-2)' }}>
          {confidence.note} {confidence.financingInBaseline}
        </p>
      </Card>

      <Grid columns={2}>
        <Card
          title="Action required"
          description="The top items that need you."
          actions={
            <Link className="sq-link sq-small" href="/prototype/actions">
              See all {actionItems.filter((a) => a.status === 'Open').length}
            </Link>
          }
        >
          <ul className="flex flex-col gap-3">
            {topActions.map((item) => (
              <li key={item.id} className="flex items-start gap-3">
                <StatusPill tone={priorityTone[item.priority]}>{item.priority}</StatusPill>
                <div>
                  <Link className="sq-link" href="/prototype/actions">
                    {item.title}
                  </Link>
                  <p className="sq-muted sq-small" data-sq-number="">
                    {item.message}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card
          title={`Ask the ${AI_CFO_NAME}`}
          description="Answers come from your saved numbers, with the rows behind them."
        >
          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.map((q) => (
              <Chip key={q} onClick={() => openAsk(q)}>
                {q}
              </Chip>
            ))}
          </div>
          <div style={{ marginTop: 'var(--sq-space-4)' }}>
            <Link className={buttonClass('secondary')} href="/prototype/ask">
              Open Ask
            </Link>
          </div>
        </Card>
      </Grid>
    </Page>
  );
}
