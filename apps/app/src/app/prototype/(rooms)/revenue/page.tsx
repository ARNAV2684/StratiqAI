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
  formatMonth,
  formatPercent,
} from '@stratiq/ui';
import type { Column } from '@stratiq/ui';
import { customers, headline, history, mrrMovement, plans, reconciliationNote } from '../../mock-data';
import type { Customer } from '../../mock-data';
import { DrillMetricCard, DrillNumber, useHistorySlice } from '../../_components/bits';
import { useDrill } from '../../_components/providers';
import { RoomHeader } from '../../_components/rooms-shell';

const customerColumns: Column<Customer>[] = [
  { key: 'name', header: 'Customer', value: (r) => r.name, sortable: true },
  { key: 'plan', header: 'Plan', value: (r) => r.plan, sortable: true },
  {
    key: 'status',
    header: 'Status',
    value: (r) => r.status,
    render: (r) => <StatusPill tone={r.status === 'Active' ? 'good' : 'neutral'}>{r.status}</StatusPill>,
  },
  {
    key: 'since',
    header: 'Customer since',
    value: (r) => r.since,
    render: (r) => formatMonth(r.since),
    sortable: true,
  },
  {
    key: 'mrr',
    header: 'MRR',
    value: (r) => r.mrr,
    render: (r) => formatMoney(r.mrr),
    numeric: true,
    sortable: true,
  },
];

export default function RevenuePage() {
  const { labels, slice } = useHistorySlice();
  const { openDrill } = useDrill();

  return (
    <Page>
      <RoomHeader title="Revenue" description="What your subscribers pay you, from your Stripe account." />

      <Grid columns={4}>
        <DrillMetricCard
          drill="mrr"
          headline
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
        <DrillMetricCard
          drill="mrr"
          explain={false}
          label="MRR growth"
          term="MRR growth"
          value={formatPercent(headline.mrrGrowthPct, { sign: true })}
          caption={`${formatMoney(headline.mrrChange, { sign: true })} vs September`}
        />
        <DrillMetricCard
          drill="arr"
          label="Yearly recurring revenue"
          value={formatMoney(headline.arr)}
          caption="12 × MRR"
        />
        <DrillMetricCard
          drill="subscribers"
          label="Paying subscribers"
          value={`${headline.activeSubscribers} of ${headline.totalCustomers}`}
          caption="2 cancelled in August"
        />
      </Grid>

      <Grid columns={2}>
        <Card title="MRR over time" description="Monthly recurring revenue at each month end.">
          <LineChart
            label="MRR by month over the chosen date range"
            labels={labels}
            series={[{ name: 'MRR', values: slice(history.mrr) }]}
            includeZero
          />
        </Card>
        <Card
          title="What moved MRR"
          description="Net change each month: new and expansion, minus contraction and churned."
        >
          <BarChart
            label="Net MRR change by month, last 6 months"
            bars={mrrMovement.map((m) => ({
              label: formatMonth(m.month).slice(0, 3),
              value: m.net,
              tone: m.net < 0 ? 'bad' : 'good',
            }))}
          />
          <ul className="sq-small flex flex-col gap-1" style={{ marginTop: 'var(--sq-space-2)' }}>
            <li>
              October: new <Num>{formatMoney(900, { sign: true })}</Num> (Beacon Health AI).
            </li>
            <li>
              September: new <Num>{formatMoney(1800, { sign: true })}</Num> (Atlas Robotics), churned{' '}
              <Num>{formatMoney(-3600)}</Num> (Ion Analytics, Cobalt Security).
            </li>
          </ul>
        </Card>
      </Grid>

      <Grid columns={2}>
        <Card title="Churn" description="Customers and revenue you lost. Contraction is not churn.">
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="sq-muted sq-small">Revenue lost · MRR churn rate (October)</dt>
              <dd style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
                <Num>{formatPercent(headline.mrrChurnRate)}</Num>
              </dd>
              <dd className="sq-muted sq-small">
                September: <Num>{formatPercent(headline.mrrChurnRateSeptember)}</Num>
              </dd>
            </div>
            <div>
              <dt className="sq-muted sq-small">Customers lost · Customer churn rate (October)</dt>
              <dd style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
                <Num>{formatPercent(headline.customerChurnRate)}</Num>
              </dd>
              <dd className="sq-muted sq-small">
                September: <Num>{formatPercent(headline.customerChurnRateSeptember)}</Num>
              </dd>
            </div>
            <div>
              <dt className="sq-muted sq-small">
                Biggest customer&apos;s share · Top customer concentration
              </dt>
              <dd style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
                <Num>{formatPercent(headline.topCustomerShare)}</Num>
              </dd>
            </div>
            <div>
              <dt className="sq-muted sq-small">Top five customers&apos; share · Top-five concentration</dt>
              <dd style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
                <Num>{formatPercent(headline.topFiveShare)}</Num>
              </dd>
            </div>
          </dl>
        </Card>
        <Card title="Plan mix" description="MRR by plan. Click the total to see the invoice lines.">
          <BarChart
            label="MRR by plan, October 2026"
            orientation="horizontal"
            formatValue={(v) => formatMoney(v)}
            bars={plans.map((p) => ({ label: `${p.name} · ${p.subscribers}`, value: p.mrr }))}
          />
          <p className="sq-small" style={{ marginTop: 'var(--sq-space-3)' }}>
            Total:{' '}
            <DrillNumber drill="mrr" label="MRR">
              {formatMoney(headline.mrr)}
            </DrillNumber>
          </p>
        </Card>
      </Grid>

      <Banner tone="info">
        <strong>{reconciliationNote.title}.</strong> {reconciliationNote.lines.join(' ')}
      </Banner>

      <Card
        title="Customers"
        description="Everyone who has subscribed. Click a customer to see their invoice lines."
      >
        <DataTable
          caption="Customers"
          columns={customerColumns}
          rows={customers}
          getRowId={(r) => r.id}
          searchPlaceholder="Search customers"
          filters={[
            { id: 'active', label: 'Active', predicate: (r) => r.status === 'Active' },
            { id: 'cancelled', label: 'Cancelled', predicate: (r) => r.status === 'Cancelled' },
            { id: 'starter', label: 'Starter', predicate: (r) => r.plan === 'Starter' },
            { id: 'growth', label: 'Growth', predicate: (r) => r.plan === 'Growth' },
            { id: 'scale', label: 'Scale', predicate: (r) => r.plan === 'Scale' },
          ]}
          pageSize={6}
          exportFileName="customers-mock"
          onRowClick={() => openDrill('mrr')}
          rowActionLabel={(r) => `${r.name}: see invoice lines`}
        />
      </Card>
    </Page>
  );
}
