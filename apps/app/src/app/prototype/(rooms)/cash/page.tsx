'use client';

import {
  AreaChart,
  Card,
  DataTable,
  Explain,
  Grid,
  Num,
  Page,
  StatusPill,
  formatMoney,
  formatMonth,
  formatMonthsCount,
} from '@stratiq/ui';
import type { Column } from '@stratiq/ui';
import {
  bankAccounts,
  baseForecastRows,
  burns,
  confidence,
  drillMeta,
  forecastMonths,
  headline,
  history,
} from '../../mock-data';
import { DrillMetricCard, DrillNumber, useHistorySlice } from '../../_components/bits';
import { useAsk, useDrill } from '../../_components/providers';
import { RoomHeader } from '../../_components/rooms-shell';

interface ForecastRow {
  id: string;
  index: number;
  month: string;
  receipts: number;
  outflows: number;
  netBurn: number;
  cash: number;
}

const forecastRows: ForecastRow[] = baseForecastRows.map((row, i) => ({
  id: forecastMonths[i] ?? String(i),
  index: i,
  month: forecastMonths[i] ?? '',
  receipts: row[0],
  outflows: row[1],
  netBurn: row[2],
  cash: row[3],
}));

const forecastColumns: Column<ForecastRow>[] = [
  {
    key: 'month',
    header: 'Month',
    value: (r) => formatMonth(r.month),
    render: (r) => (
      <span className="inline-flex items-center gap-2">
        {formatMonth(r.month)}
        {r.index >= 12 ? <StatusPill tone="neutral">Lower confidence</StatusPill> : null}
        {r.month === headline.projectedRunwayMonth ? <StatusPill tone="bad">Cash runs out</StatusPill> : null}
      </span>
    ),
  },
  {
    key: 'receipts',
    header: 'Receipts',
    value: (r) => r.receipts,
    render: (r) => formatMoney(r.receipts),
    numeric: true,
  },
  {
    key: 'outflows',
    header: 'Outflows',
    value: (r) => r.outflows,
    render: (r) => formatMoney(r.outflows),
    numeric: true,
  },
  {
    key: 'netBurn',
    header: 'Net burn (projected)',
    value: (r) => r.netBurn,
    render: (r) => formatMoney(r.netBurn),
    numeric: true,
  },
  {
    key: 'cash',
    header: 'Ending cash',
    value: (r) => r.cash,
    render: (r) => formatMoney(r.cash),
    numeric: true,
  },
];

export default function CashPage() {
  const { labels, slice } = useHistorySlice();
  const { openDrill } = useDrill();
  const { openAsk } = useAsk();

  return (
    <Page>
      <RoomHeader
        title="Cash & runway"
        description="How much cash you have, how fast it goes, and how long it lasts."
      />

      <Grid columns={3}>
        <DrillMetricCard
          drill="projected-runway"
          headline
          label="Cash runs out in"
          value={formatMonth(headline.projectedRunwayMonth, { long: true })}
          caption={`${headline.projectedRunwayMonths} months from now · Base forecast`}
          secondary={
            <span className="sq-muted">
              Range: <Num>{formatMonth(headline.projectedRunwayWorst)}</Num> (Worst) to{' '}
              <Num>{formatMonth(headline.projectedRunwayBest)}</Num> (Best) · {confidence.label}
            </span>
          }
        />
        <DrillMetricCard
          drill="current-runway"
          label="At today's spending, cash lasts"
          value={formatMonthsCount(headline.currentRunwayMonths)}
          caption="For reference, beside the projected runway"
          comparison={{
            delta: formatMonthsCount(headline.currentRunwayChange),
            direction: 'down',
            tone: 'bad',
          }}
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
      </Grid>

      <Card
        title="Why the two runways differ"
        description="Projected runway looks forward and lets revenue and costs keep growing. Current runway divides today's cash by the last six months' burn. When they differ, that is a useful signal."
      >
        <p className="sq-small">
          Lowest projected balance in the next 24 months:{' '}
          <DrillNumber drill="projected-runway" label="Lowest projected balance">
            {formatMoney(headline.lowestProjectedBalance)}
          </DrillNumber>{' '}
          in {formatMonth(headline.lowestProjectedBalanceMonth, { long: true })}. {confidence.note}
        </p>
      </Card>

      <section aria-labelledby="burns-title" className="flex flex-col gap-3">
        <div>
          <h2 id="burns-title" className="sq-heading">
            The four burns, side by side
          </h2>
          <p className="sq-muted sq-small">
            One name, one meaning. October 2026. These definitions are locked; nobody can change them.
          </p>
        </div>
        <Grid columns={4}>
          {burns.map((burn) => (
            <Card key={burn.id} level={3} title={burn.name} description={burn.basis}>
              <p style={{ fontSize: 'var(--sq-text-2xl)', fontWeight: 'var(--sq-weight-bold)' }}>
                <DrillNumber drill={burn.id} label={burn.name}>
                  {formatMoney(burn.value)}
                </DrillNumber>
              </p>
              <Explain
                term={burn.name}
                plain={burn.plain}
                formula={burn.formula}
                maths={burn.maths.map((m) => ({
                  label: m.label,
                  value: formatMoney(m.value),
                  operator: 'operator' in m ? m.operator : undefined,
                }))}
                note={drillMeta}
                onAsk={() => openAsk(`Explain ${burn.name} for October 2026.`)}
              />
            </Card>
          ))}
        </Grid>
      </section>

      <Grid columns={2}>
        <Card title="Cash over time" description="Month-end cash in your bank accounts.">
          <AreaChart
            label="Month-end cash over the chosen date range"
            labels={labels}
            series={[{ name: 'Cash', values: slice(history.cash) }]}
          />
        </Card>
        <Card
          title="Bank accounts"
          description="Cash means bank accounts only. Credit cards and loans are never cash."
        >
          <ul className="flex flex-col gap-3">
            {bankAccounts.map((account) => (
              <li key={account.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  {account.name}
                  <StatusPill tone={account.status === 'Confirmed' ? 'good' : 'warn'}>
                    {account.status}
                  </StatusPill>
                </span>
                <Num>{formatMoney(account.balance)}</Num>
              </li>
            ))}
            <li
              className="flex items-center justify-between"
              style={{ borderTop: '1px solid var(--sq-color-border)', paddingTop: 'var(--sq-space-3)' }}
            >
              <strong>Available Cash</strong>
              <DrillNumber drill="cash" label="Available Cash">
                {formatMoney(headline.cash)}
              </DrillNumber>
            </li>
          </ul>
          <button
            type="button"
            className="sq-link-button"
            style={{ marginTop: 'var(--sq-space-3)' }}
            onClick={() => openDrill('cash')}
          >
            See the accounts behind this number
          </button>
        </Card>
      </Grid>

      <Card
        title="Forecast table"
        description="The Base forecast, month by month. It starts from the average of the last 3 complete months."
      >
        <DataTable
          caption="Base forecast, 24 months"
          columns={forecastColumns}
          rows={forecastRows}
          getRowId={(r) => r.id}
          searchable={false}
          filters={[
            { id: 'first12', label: 'Months 1–12', predicate: (r) => r.index < 12 },
            { id: 'later', label: 'Months 13–24 (lower confidence)', predicate: (r) => r.index >= 12 },
          ]}
          pageSize={12}
          exportFileName="base-forecast-mock"
        />
      </Card>
    </Page>
  );
}
