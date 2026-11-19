'use client';

import {
  Banner,
  BarChart,
  Card,
  DataTable,
  Grid,
  LineChart,
  Num,
  Page,
  StatusPill,
  formatMoney,
  formatPercent,
} from '@stratiq/ui';
import type { Column } from '@stratiq/ui';
import {
  expenseCategories,
  headline,
  history,
  profitAndLoss,
  spendingDrivers,
  vendors,
} from '../../mock-data';
import { DrillMetricCard, DrillNumber, useHistorySlice } from '../../_components/bits';
import { useDrill, useRange } from '../../_components/providers';
import { RoomHeader } from '../../_components/rooms-shell';

type Vendor = (typeof vendors)[number];

const vendorColumns: Column<Vendor>[] = [
  { key: 'name', header: 'Vendor', value: (r) => r.name, sortable: true },
  { key: 'category', header: 'Category', value: (r) => r.category, sortable: true },
  {
    key: 'recurring',
    header: 'Pattern',
    value: (r) => (r.recurring ? 'Recurring' : 'One-off'),
    render: (r) => (
      <StatusPill tone={r.recurring ? 'info' : 'neutral'}>{r.recurring ? 'Recurring' : 'One-off'}</StatusPill>
    ),
  },
  {
    key: 'amount',
    header: 'October',
    value: (r) => r.amount,
    render: (r) => formatMoney(r.amount),
    numeric: true,
    sortable: true,
  },
];

export default function SpendingPage() {
  const { labels, slice } = useHistorySlice();
  const { openDrill } = useDrill();
  const { range } = useRange();

  return (
    <Page>
      <RoomHeader title="Spending" description="Where the money goes, in your own QuickBooks categories." />

      <Banner
        tone="warn"
        action={
          <button type="button" className="sq-link-button" onClick={() => openDrill('expenses')}>
            View records
          </button>
        }
      >
        {formatPercent(headline.uncategorisedShare, { decimals: 0 })} of October&apos;s transactions are
        uncategorised. Your totals are right, but the categories below are incomplete.
      </Banner>

      <Grid columns={3}>
        <DrillMetricCard
          drill="expenses"
          headline
          label="Spent last month"
          term="Expenses"
          value={formatMoney(headline.grossBurn)}
          caption="October 2026 · biggest cost: Payroll"
          comparison={{ delta: formatMoney(2300, { sign: true }), direction: 'up', tone: 'bad' }}
          sparkline={slice(history.grossBurn)}
          sparklineLabel="Monthly expenses over the chosen date range"
        />
        <DrillMetricCard
          drill="expenses"
          explain={false}
          label="Costs that repeat every month"
          term="Recurring expense"
          value={formatMoney(headline.recurringExpense)}
          caption="Accounts with activity in 3 of the last 6 months"
        />
        <Card level={3} title="What moved since September" description="The biggest changes in your costs.">
          <ul className="sq-small flex list-disc flex-col gap-2 pl-5">
            {spendingDrivers.map((line) => (
              <li key={line} data-sq-number="">
                {line}
              </li>
            ))}
          </ul>
        </Card>
      </Grid>

      <Grid columns={2}>
        <Card
          title="Expenses by category"
          description="October 2026. Your biggest cost is Payroll. Click a total to see the transactions."
        >
          <BarChart
            label="Expenses by category, October 2026"
            orientation="horizontal"
            formatValue={(v) => formatMoney(v)}
            bars={expenseCategories.map((c) => ({
              label: c.name,
              value: c.value,
              tone: c.id === 'other' ? 'muted' : 'default',
            }))}
          />
          <p className="sq-small" style={{ marginTop: 'var(--sq-space-3)' }}>
            Total:{' '}
            <DrillNumber drill="expenses" label="Expenses by category">
              {formatMoney(headline.grossBurn)}
            </DrillNumber>
          </p>
        </Card>
        <Card title="Profit and loss" description="October 2026, as QuickBooks reports it (accrual).">
          <table className="w-full" style={{ fontSize: 'var(--sq-text-sm)' }}>
            <caption className="sq-sr-only">Profit and loss summary, October 2026</caption>
            <thead>
              <tr className="sq-muted">
                <th scope="col" className="py-2 text-left font-medium">
                  Line
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  October
                </th>
                {range.compare ? (
                  <th scope="col" className="py-2 text-right font-medium">
                    September
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {profitAndLoss.map((line) => (
                <tr
                  key={line.label}
                  style={{
                    borderTop: '1px solid var(--sq-color-border)',
                    fontWeight: 'total' in line ? 'var(--sq-weight-bold)' : undefined,
                  }}
                >
                  <th scope="row" className="py-2 text-left font-[inherit]">
                    {line.label}
                  </th>
                  <td className="py-2 text-right">
                    <Num>{formatMoney(line.value)}</Num>
                  </td>
                  {range.compare ? (
                    <td className="sq-muted py-2 text-right">
                      <Num>{formatMoney(line.previous)}</Num>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </Grid>

      <Card title="Spending over time" description="Gross Burn each month: what it cost to run the company.">
        <LineChart
          label="Gross Burn by month over the chosen date range"
          labels={labels}
          series={[{ name: 'Gross Burn', values: slice(history.grossBurn) }]}
          includeZero
          height={220}
        />
      </Card>

      <Card title="Top vendors" description="Who you paid most in October.">
        <DataTable
          caption="Top vendors"
          columns={vendorColumns}
          rows={[...vendors]}
          getRowId={(r) => r.id}
          searchPlaceholder="Search vendors"
          filters={[
            { id: 'recurring', label: 'Recurring', predicate: (r) => r.recurring },
            { id: 'oneoff', label: 'One-off', predicate: (r) => !r.recurring },
          ]}
          pageSize={5}
          exportFileName="vendors-mock"
          onRowClick={() => openDrill('expenses')}
          rowActionLabel={(r) => `${r.name}: see transactions`}
        />
      </Card>
    </Page>
  );
}
