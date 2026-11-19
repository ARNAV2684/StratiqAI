'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  AI_CFO_NAME,
  AppShell,
  AreaChart,
  Banner,
  BarChart,
  Button,
  Card,
  Checkbox,
  Chip,
  ConnectButton,
  DataTable,
  DateRangePicker,
  DrillDownDrawer,
  EmptyState,
  ErrorState,
  Explain,
  ForecastChart,
  Grid,
  Icon,
  IconButton,
  LineChart,
  MetricCard,
  Num,
  Page,
  PageHeader,
  PRODUCT_NAME,
  PrivacyProvider,
  PrivacyToggle,
  SearchBox,
  Select,
  Skeleton,
  Slider,
  Stack,
  StatusPill,
  Stepper,
  Tabs,
  TextArea,
  TextField,
  ToastProvider,
  Toggle,
  formatMoney,
  formatPercent,
  iconNames,
  tokens,
  useToast,
} from '@stratiq/ui';
import type { Column, ConnectStatus, DateRangeValue } from '@stratiq/ui';

/*
 * SAMPLE VALUES ONLY. The gallery shows components, not a company. Every figure below is a
 * hard-coded sample handed to a component as a finished value. Nothing here is calculated.
 */
const months12 = [
  'Nov 2025',
  'Dec 2025',
  'Jan 2026',
  'Feb 2026',
  'Mar 2026',
  'Apr 2026',
  'May 2026',
  'Jun 2026',
  'Jul 2026',
  'Aug 2026',
  'Sep 2026',
  'Oct 2026',
];
const mrr12 = [9800, 10700, 11600, 12500, 13400, 14300, 15200, 16100, 17000, 18200, 16300, 17200];
const cash12 = [
  742000, 711000, 683000, 652000, 624000, 590000, 561000, 529000, 498000, 472000, 448800, 412600,
];
const forecastMonths = [
  'Nov 2026',
  'Dec 2026',
  'Jan 2027',
  'Feb 2027',
  'Mar 2027',
  'Apr 2027',
  'May 2027',
  'Jun 2027',
  'Jul 2027',
  'Aug 2027',
  'Sep 2027',
  'Oct 2027',
  'Nov 2027',
  'Dec 2027',
  'Jan 2028',
  'Feb 2028',
  'Mar 2028',
  'Apr 2028',
  'May 2028',
  'Jun 2028',
  'Jul 2028',
  'Aug 2028',
  'Sep 2028',
  'Oct 2028',
];
const base = [
  378000, 343000, 309000, 275000, 241000, 208000, 175000, 142000, 110000, 78000, 46000, 15000, -16000, -47000,
  -77000, -107000, -137000, -166000, -195000, -224000, -252000, -280000, -308000, -335000,
];
const best = [
  381000, 350000, 321000, 293000, 266000, 240000, 215000, 191000, 168000, 146000, 125000, 105000, 86000,
  68000, 51000, 35000, 20000, 6000, -7000, -19000, -30000, -40000, -49000, -57000,
];
const worst = [
  374000, 334000, 293000, 251000, 208000, 164000, 119000, 73000, 26000, -22000, -71000, -121000, -172000,
  -224000, -277000, -331000, -386000, -442000, -499000, -557000, -616000, -676000, -737000, -799000,
];
const custom = base.map((v, i) => v + i * 9000);

interface CustomerRow {
  id: string;
  customer: string;
  plan: string;
  status: 'Active' | 'Cancelled';
  mrr: number;
}
const customers: CustomerRow[] = [
  { id: 'c1', customer: 'Keystone Ops', plan: 'Starter', status: 'Active', mrr: 900 },
  { id: 'c2', customer: 'Harbor Climate', plan: 'Starter', status: 'Active', mrr: 900 },
  { id: 'c3', customer: 'Evergreen Labs', plan: 'Starter', status: 'Active', mrr: 900 },
  { id: 'c4', customer: 'Beacon Health AI', plan: 'Starter', status: 'Active', mrr: 900 },
  { id: 'c5', customer: 'Granite Fintech', plan: 'Growth', status: 'Active', mrr: 1800 },
  { id: 'c6', customer: 'Delta Commerce', plan: 'Growth', status: 'Active', mrr: 1800 },
  { id: 'c7', customer: 'Atlas Robotics', plan: 'Growth', status: 'Active', mrr: 1800 },
  { id: 'c8', customer: 'Juniper Bio', plan: 'Scale', status: 'Active', mrr: 3500 },
  { id: 'c9', customer: 'Forge Mobility', plan: 'Scale', status: 'Active', mrr: 3500 },
  { id: 'c10', customer: 'Lumen Education', plan: 'Annual Growth', status: 'Active', mrr: 1200 },
  { id: 'c11', customer: 'Ion Analytics', plan: 'Growth', status: 'Cancelled', mrr: 0 },
  { id: 'c12', customer: 'Cobalt Security', plan: 'Growth', status: 'Cancelled', mrr: 0 },
];
const customerColumns: Column<CustomerRow>[] = [
  { key: 'customer', header: 'Customer', value: (r) => r.customer, sortable: true },
  { key: 'plan', header: 'Plan', value: (r) => r.plan, sortable: true },
  {
    key: 'status',
    header: 'Status',
    value: (r) => r.status,
    render: (r) => <StatusPill tone={r.status === 'Active' ? 'good' : 'neutral'}>{r.status}</StatusPill>,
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

const sections = [
  { href: '#tokens', label: 'Tokens' },
  { href: '#layout', label: 'Layout' },
  { href: '#data', label: 'Data' },
  { href: '#charts', label: 'Charts' },
  { href: '#inputs', label: 'Inputs' },
  { href: '#states', label: 'States' },
  { href: '#explain', label: 'Explain' },
];

function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-20 flex-col gap-4">
      <div>
        <h2 id={`${id}-title`} style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
          {title}
        </h2>
        <p className="sq-muted">{lead}</p>
      </div>
      {children}
    </section>
  );
}

function Swatch({ name }: { name: string }) {
  return (
    <li className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="inline-block h-9 w-9 flex-none"
        style={{
          background: `var(${name})`,
          border: '1px solid var(--sq-color-border-strong)',
          borderRadius: 'var(--sq-radius-sm)',
        }}
      />
      <code style={{ fontFamily: 'var(--sq-font-mono)', fontSize: 'var(--sq-text-xs)' }}>{name}</code>
    </li>
  );
}

function ToastDemo() {
  const { toast } = useToast();
  return (
    <Stack row wrap gap={2}>
      <Button variant="secondary" onClick={() => toast('Saved. Your change is in the Decisions history.')}>
        Show a success toast
      </Button>
      <Button
        variant="secondary"
        onClick={() => toast('We could not reach QuickBooks. Try again.', { tone: 'error' })}
      >
        Show an error toast
      </Button>
    </Stack>
  );
}

export function Gallery() {
  const [range, setRange] = useState<DateRangeValue>({ preset: '12m', compare: true });
  const [drawer, setDrawer] = useState(false);
  const [notify, setNotify] = useState(true);
  const [growth, setGrowth] = useState(5);
  const [connect, setConnect] = useState<ConnectStatus>('idle');
  const [banner, setBanner] = useState(true);

  return (
    <PrivacyProvider>
      <ToastProvider>
        <AppShell
          brand={`${PRODUCT_NAME} design`}
          nav={sections}
          navLabel="Gallery sections"
          currentPath=""
          banner={
            <Banner tone="practice">Design system gallery · sample values only · provisional design</Banner>
          }
          search={<SearchBox placeholder="Search (sample)" />}
          actions={
            <>
              <PrivacyToggle />
              <IconButton icon="help" label="Help" />
              <IconButton icon="bell" label="Action required" badge={3} />
            </>
          }
        >
          <Page>
            <PageHeader
              title="Design system"
              description="Every component and state. This design is provisional: it waits for Arnav's vision session, and every visual choice is a token."
              dataAge="Sample values only · nothing on this page is a real number"
              actions={<DateRangePicker value={range} onChange={setRange} />}
            />

            <Section
              id="tokens"
              title="Tokens"
              lead="Colour, type, spacing, radius, elevation and motion. Change packages/ui/src/tokens.css to restyle the whole app."
            >
              <Grid columns={3}>
                <Card title="Surfaces, text and accent" level={3}>
                  <ul className="flex flex-col gap-2">
                    {Object.values(tokens.color)
                      .slice(0, 14)
                      .map((name) => (
                        <Swatch key={name} name={name} />
                      ))}
                  </ul>
                </Card>
                <Card
                  title="Meaning: good, warn, bad"
                  description="Always with a word or icon too."
                  level={3}
                >
                  <ul className="flex flex-col gap-2">
                    {Object.values(tokens.color)
                      .slice(14)
                      .map((name) => (
                        <Swatch key={name} name={name} />
                      ))}
                  </ul>
                </Card>
                <Card title="Chart colours" level={3}>
                  <ul className="flex flex-col gap-2">
                    {Object.values(tokens.chart).map((name) => (
                      <Swatch key={name} name={name} />
                    ))}
                  </ul>
                </Card>
              </Grid>
              <Grid columns={3}>
                <Card title="Type scale" level={3}>
                  <Stack gap={2}>
                    {Object.entries(tokens.text).map(([key, name]) => (
                      <p
                        key={key}
                        style={{ fontSize: `var(${name})`, lineHeight: 'var(--sq-leading-tight)' }}
                      >
                        {key} · Cash runs out in November 2027
                      </p>
                    ))}
                  </Stack>
                </Card>
                <Card title="Spacing and radius" level={3}>
                  <Stack gap={2}>
                    {Object.entries(tokens.space).map(([key, name]) => (
                      <div key={key} className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          style={{ width: `var(${name})`, height: 12, background: 'var(--sq-color-accent)' }}
                        />
                        <code style={{ fontSize: 'var(--sq-text-xs)' }}>space-{key}</code>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-3 pt-2">
                      {Object.entries(tokens.radius).map(([key, name]) => (
                        <span
                          key={key}
                          className="inline-flex h-12 w-16 items-center justify-center"
                          style={{
                            border: '1px solid var(--sq-color-border-strong)',
                            borderRadius: `var(${name})`,
                            fontSize: 'var(--sq-text-xs)',
                          }}
                        >
                          {key}
                        </span>
                      ))}
                    </div>
                  </Stack>
                </Card>
                <Card title="Elevation, motion and icons" level={3}>
                  <Stack gap={3}>
                    <div className="flex flex-wrap gap-4">
                      {Object.entries(tokens.shadow).map(([key, name]) => (
                        <span
                          key={key}
                          className="inline-flex h-12 w-20 items-center justify-center"
                          style={{
                            background: 'var(--sq-color-surface)',
                            boxShadow: `var(${name})`,
                            borderRadius: 'var(--sq-radius)',
                            fontSize: 'var(--sq-text-xs)',
                          }}
                        >
                          shadow-{key}
                        </span>
                      ))}
                    </div>
                    <p className="sq-muted sq-small">
                      Motion: fast 120ms, normal 200ms, slow 320ms. All stop when the reader asks for reduced
                      motion.
                    </p>
                    <ul className="flex flex-wrap gap-3" aria-label="Icons">
                      {iconNames.map((name) => (
                        <li key={name} title={name}>
                          <Icon name={name} label={name} />
                        </li>
                      ))}
                    </ul>
                  </Stack>
                </Card>
              </Grid>
            </Section>

            <Section
              id="layout"
              title="Layout"
              lead="This page sits inside the app shell: sidebar, top bar, banner. Narrow the window under 768px to see the mobile shell with its drawer."
            >
              <Grid columns={2}>
                <Card title="Page header" level={3}>
                  <PageHeader
                    title="Cash & runway"
                    description="How much cash you have and how long it lasts."
                    dataAge="Data as of 31 Oct 2026 · Last synced 19 Nov 2026, 6:04 am"
                    actions={<Button variant="secondary">Refresh now</Button>}
                  />
                </Card>
                <Card title="Grid" description="Four columns fall to two, then one on a phone." level={3}>
                  <Grid columns={4}>
                    {['One', 'Two', 'Three', 'Four'].map((n) => (
                      <div
                        key={n}
                        className="p-3 text-center"
                        style={{
                          background: 'var(--sq-color-surface-sunken)',
                          borderRadius: 'var(--sq-radius)',
                          fontSize: 'var(--sq-text-sm)',
                        }}
                      >
                        {n}
                      </div>
                    ))}
                  </Grid>
                </Card>
              </Grid>
            </Section>

            <Section
              id="data"
              title="Data"
              lead="Metric cards, tables, pills and the drill-down drawer. Components show finished values; they never calculate."
            >
              <Grid columns={4}>
                <MetricCard
                  headline
                  label="Cash runs out in"
                  term="Projected runway"
                  value="November 2027"
                  caption="13 months from now · Base forecast"
                  secondary={
                    <>
                      Current runway: <Num>12.0 months</Num>
                    </>
                  }
                  onMoreDetails={() => setDrawer(true)}
                />
                <MetricCard
                  label="Cash in the bank"
                  term="Available Cash"
                  value={formatMoney(412600)}
                  caption="as of 31 Oct 2026"
                  comparison={
                    range.compare ? { delta: formatMoney(-36200), direction: 'down', tone: 'bad' } : undefined
                  }
                  sparkline={cash12}
                  sparklineLabel="Cash, last 12 months"
                  onMoreDetails={() => setDrawer(true)}
                />
                <MetricCard
                  label="Monthly recurring revenue"
                  term="MRR"
                  value={formatMoney(17200)}
                  comparison={
                    range.compare
                      ? { delta: formatPercent(0.055, { sign: true }), direction: 'up', tone: 'good' }
                      : undefined
                  }
                  sparkline={mrr12}
                  sparklineLabel="MRR, last 12 months"
                  onMoreDetails={() => setDrawer(true)}
                />
                <MetricCard label="Net Cash Burn" value="" loading />
              </Grid>
              <Card title="Status pills and chips" level={3}>
                <Stack row wrap gap={2}>
                  <StatusPill tone="good" icon="check">
                    Connected
                  </StatusPill>
                  <StatusPill tone="warn">Medium</StatusPill>
                  <StatusPill tone="bad" icon="alert">
                    High
                  </StatusPill>
                  <StatusPill tone="info">Syncing</StatusPill>
                  <StatusPill tone="neutral">Low</StatusPill>
                  <StatusPill tone="practice">Practice company</StatusPill>
                  <Chip>Label chip</Chip>
                  <Chip icon="history" srPrefix="Source" onClick={() => setDrawer(true)}>
                    Stripe invoices · Oct 2026
                  </Chip>
                  <Chip icon="info" srPrefix="Memory" onClick={() => undefined}>
                    using: hiring plan, 12 Nov
                  </Chip>
                </Stack>
              </Card>
              <Card
                title="Table"
                description="Search, filter chips, sorting, CSV export and paging. Click a customer to open the drill-down drawer."
                level={3}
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
                    { id: 'growth', label: 'Growth plan', predicate: (r) => r.plan === 'Growth' },
                  ]}
                  pageSize={5}
                  exportFileName="customers-sample"
                  onRowClick={() => setDrawer(true)}
                  rowActionLabel={(r) => `Open ${r.customer}`}
                />
              </Card>
              <div>
                <Button variant="secondary" onClick={() => setDrawer(true)}>
                  Open the drill-down drawer
                </Button>
              </div>
              <DrillDownDrawer
                open={drawer}
                onOpenChange={setDrawer}
                title="MRR"
                value={formatMoney(17200)}
                meta="October 2026 · Run #R-0412 · Data as of 31 Oct 2026"
                footer={
                  <Button variant="secondary" onClick={() => setDrawer(false)}>
                    Close
                  </Button>
                }
              >
                <Explain
                  term="MRR"
                  plain="What your subscribers are billed each month, after discounts."
                  formula="Recurring invoice lines, net of discounts; annual plans ÷ 12"
                  maths={[
                    { label: '4 × Starter', value: '$3,600' },
                    { label: '3 × Growth', value: '$5,400', operator: '+' },
                    { label: '2 × Scale', value: '$7,000', operator: '+' },
                    { label: '1 × Annual Growth ($14,400 a year)', value: '$1,200', operator: '+' },
                    { label: 'MRR', value: '$17,200', operator: '=' },
                  ]}
                />
                <DataTable
                  caption="Rows behind MRR"
                  columns={customerColumns}
                  rows={customers}
                  getRowId={(r) => r.id}
                  pageSize={6}
                  exportFileName="mrr-rows-sample"
                />
              </DrillDownDrawer>
            </Section>

            <Section
              id="charts"
              title="Charts"
              lead="Our own small SVG charts. Each one is a labelled image with the same data as a table for screen readers."
            >
              <Card
                title="Forecast chart"
                description="Base inside the Best to Worst range, lighter shading for months 13–24, and the zero line."
                level={3}
              >
                <ForecastChart
                  label="Projected cash for 24 months: Base, Best, Worst and a Custom scenario (sample values)"
                  months={forecastMonths}
                  base={base}
                  best={best}
                  worst={worst}
                  custom={custom}
                  history={{ labels: months12.slice(6), values: cash12.slice(6) }}
                />
              </Card>
              <Grid columns={3}>
                <Card title="Line chart" level={3}>
                  <LineChart
                    label="MRR by month, last 12 months (sample values)"
                    labels={months12}
                    series={[{ name: 'MRR', values: mrr12 }]}
                  />
                </Card>
                <Card title="Area chart" level={3}>
                  <AreaChart
                    label="Cash by month, last 12 months (sample values)"
                    labels={months12}
                    series={[{ name: 'Cash', values: cash12 }]}
                  />
                </Card>
                <Card title="Bars over time" level={3}>
                  <BarChart
                    label="Net Cash Burn by month, last 6 months (sample values)"
                    bars={[
                      { label: 'May', value: 29000 },
                      { label: 'Jun', value: 32000 },
                      { label: 'Jul', value: 31000 },
                      { label: 'Aug', value: 26000 },
                      { label: 'Sep', value: -4200, tone: 'good' },
                      { label: 'Oct', value: 36200 },
                    ]}
                  />
                </Card>
              </Grid>
              <Card title="Bars by category" level={3}>
                <BarChart
                  label="Expenses by category, October 2026 (sample values)"
                  orientation="horizontal"
                  formatValue={(v) => formatMoney(v)}
                  bars={[
                    { label: 'Payroll', value: 31400 },
                    { label: 'Cloud & software', value: 7900 },
                    { label: 'Contractors', value: 5600 },
                    { label: 'Rent & office', value: 3200 },
                    { label: 'Marketing', value: 2700 },
                    { label: 'Other', value: 1500, tone: 'muted' },
                  ]}
                />
              </Card>
            </Section>

            <Section
              id="inputs"
              title="Inputs"
              lead="Forms, the stepper, the date range, switches and connect buttons."
            >
              <Grid columns={2}>
                <Card title="Form fields" level={3}>
                  <Stack>
                    <TextField
                      label="Company name"
                      placeholder="Northwind Labs"
                      hint="As it appears on your invoices."
                    />
                    <TextField
                      label="Work email"
                      type="email"
                      defaultValue="priya@"
                      error="Enter a full email address."
                    />
                    <Select
                      label="Fiscal year starts in"
                      options={[
                        { value: '1', label: 'January' },
                        { value: '4', label: 'April' },
                        { value: '7', label: 'July' },
                      ]}
                    />
                    <TextArea
                      label="Why are you changing this?"
                      optional
                      hint="Saved with the change, in your Decisions history."
                    />
                    <Checkbox
                      label="Email me every morning"
                      hint="A short brief of what changed since yesterday."
                      defaultChecked
                    />
                  </Stack>
                </Card>
                <Stack>
                  <Card title="Buttons" level={3}>
                    <Stack row wrap gap={2}>
                      <Button>Save with a reason</Button>
                      <Button variant="secondary" icon="download">
                        Export CSV
                      </Button>
                      <Button variant="ghost">Skip for now</Button>
                      <Button variant="danger">Disconnect</Button>
                      <Button busy>Saving</Button>
                      <Button disabled>Disabled</Button>
                    </Stack>
                  </Card>
                  <Card title="Date range and compare" level={3}>
                    <DateRangePicker value={range} onChange={setRange} />
                  </Card>
                  <Card title="Switch and slider" level={3}>
                    <Stack>
                      <Toggle
                        label="Action-required alerts"
                        hint="An email when a High item appears."
                        checked={notify}
                        onChange={setNotify}
                      />
                      <Slider
                        label="Revenue growth"
                        min={-20}
                        max={20}
                        value={growth}
                        onChange={setGrowth}
                        valueText={`${growth > 0 ? '+' : ''}${growth}% a month`}
                        hint="Capped at 20% a month for months 1–12."
                      />
                    </Stack>
                  </Card>
                  <Card
                    title="Connect buttons"
                    description="Neutral for now. Intuit's official button replaces the QuickBooks one before real clients see it."
                    level={3}
                  >
                    <Stack row wrap gap={3}>
                      <ConnectButton
                        provider="quickbooks"
                        status={connect}
                        onConnect={() => {
                          setConnect('connecting');
                          setTimeout(() => setConnect('connected'), 1200);
                        }}
                      />
                      <ConnectButton provider="stripe" />
                      <ConnectButton provider="stripe" status="error" />
                      <ConnectButton provider="stripe" status="connected" />
                    </Stack>
                  </Card>
                </Stack>
              </Grid>
              <Card title="Stepper" description="Done, skipped, error, current and not started." level={3}>
                <Stepper
                  label="Onboarding steps (sample)"
                  steps={[
                    { id: 'password', label: 'Set password', state: 'done' },
                    { id: 'welcome', label: 'Welcome', state: 'done' },
                    { id: 'company', label: 'Company details', state: 'done' },
                    { id: 'plan', label: 'Plan & card', state: 'skipped' },
                    { id: 'quickbooks', label: 'Connect QuickBooks', state: 'error' },
                    { id: 'stripe', label: 'Connect Stripe', state: 'current' },
                    { id: 'reading', label: 'Reading your books', state: 'upcoming' },
                    { id: 'first-look', label: 'First look', state: 'upcoming' },
                  ]}
                />
              </Card>
              <Card title="Tabs" level={3}>
                <Tabs
                  label="Settings sections (sample)"
                  tabs={[
                    { id: 'company', label: 'Company', content: <p>Company details go here.</p> },
                    { id: 'team', label: 'Team', content: <p>Team members go here.</p> },
                    { id: 'billing', label: 'Billing', content: <p>Your StratiqAI plan goes here.</p> },
                  ]}
                />
              </Card>
            </Section>

            <Section
              id="states"
              title="States"
              lead="Empty, loading, error, toast, banner and the privacy blur."
            >
              <Grid columns={3}>
                <EmptyState
                  title="Stripe is not connected"
                  icon="plug"
                  action={<Button variant="secondary">Connect Stripe</Button>}
                >
                  Connect Stripe to see MRR, churn and your customers here.
                </EmptyState>
                <ErrorState onRetry={() => undefined}>
                  We could not load your numbers. Nothing is lost; your last saved run is safe.
                </ErrorState>
                <Card title="Loading" level={3}>
                  <Stack>
                    <Skeleton lines={3} label="Loading text" />
                    <Skeleton variant="block" height="80px" label="Loading chart" />
                  </Stack>
                </Card>
              </Grid>
              <Stack gap={2}>
                <Banner tone="practice" />
                <Banner tone="info">Your first sync is running. We will email you when it is ready.</Banner>
                <Banner
                  tone="warn"
                  action={
                    <a className="sq-link" href="#states">
                      View records
                    </a>
                  }
                >
                  12% of October&apos;s transactions are uncategorised. Totals are right; categories are
                  incomplete.
                </Banner>
                <Banner tone="good">QuickBooks is connected.</Banner>
                {banner ? (
                  <Banner tone="error" onDismiss={() => setBanner(false)}>
                    Last night&apos;s sync failed. Your numbers are from 30 Oct 2026.
                  </Banner>
                ) : null}
              </Stack>
              <Grid columns={2}>
                <Card title="Toast" level={3}>
                  <ToastDemo />
                </Card>
                <Card
                  title="Privacy blur"
                  description="One switch hides every number, for screen sharing. Try it here or in the top bar."
                  level={3}
                >
                  <Stack row gap={3}>
                    <PrivacyToggle />
                    <p>
                      Cash in the bank: <Num>{formatMoney(412600)}</Num>
                    </p>
                  </Stack>
                </Card>
              </Grid>
            </Section>

            <Section
              id="explain"
              title="Explain"
              lead={`Plain English first, the technical term second, the maths on request, and a way to ask the ${AI_CFO_NAME}.`}
            >
              <Grid columns={2}>
                <Card title="Closed" level={3}>
                  <Explain
                    term="Net Cash Burn"
                    plain="How much more cash left your bank than came in last month."
                    formula="Cash Burn minus Cash Revenue"
                    maths={[
                      { label: 'Cash Burn', value: '$54,900' },
                      { label: 'Cash Revenue', value: '$18,700', operator: '−' },
                      { label: 'Net Cash Burn', value: '$36,200', operator: '=' },
                    ]}
                    note="October 2026 · Run #R-0412 · sample values"
                    onAsk={() => undefined}
                  />
                </Card>
                <Card title="With the maths open" level={3}>
                  <Explain
                    defaultOpen
                    term="Current runway"
                    plain="How long your cash lasts if you keep spending like the last six months."
                    formula="Available Cash ÷ 6-month average Net Cash Burn"
                    maths={[
                      { label: 'Available Cash', value: '$412,600' },
                      { label: '6-month average Net Cash Burn', value: '$34,400', operator: '÷' },
                      { label: 'Current runway', value: '12.0 months', operator: '=' },
                    ]}
                    note="Sample values"
                    onAsk={() => undefined}
                  />
                </Card>
              </Grid>
            </Section>
          </Page>
        </AppShell>
      </ToastProvider>
    </PrivacyProvider>
  );
}
