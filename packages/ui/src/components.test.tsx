import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
  AppShell,
  Banner,
  BarChart,
  ConnectButton,
  DataTable,
  DateRangePicker,
  DrillDownDrawer,
  EmptyState,
  ErrorState,
  Explain,
  ForecastChart,
  LineChart,
  MetricCard,
  Num,
  PageHeader,
  PrivacyProvider,
  PrivacyToggle,
  SearchBox,
  Skeleton,
  Slider,
  Stepper,
  Tabs,
  TextField,
  ToastProvider,
  Toggle,
  niceTicks,
  toCsv,
  useToast,
} from './index';
import type { Column, DateRangeValue } from './index';

/* ------------------------------------------------------------ layout */

describe('AppShell', () => {
  const nav = [
    { href: '/home', label: 'Home' },
    { href: '/cash', label: 'Cash & runway' },
  ];
  const bottom = [{ href: '/actions', label: 'Action required', badge: 3, badgeLabel: '3 open items' }];

  it('shows the rooms, marks the current one and has a skip link', () => {
    render(
      <AppShell brand="StratiqAI" nav={nav} bottomNav={bottom} currentPath="/cash">
        <p>Page</p>
      </AppShell>,
    );
    const rooms = screen.getByRole('navigation', { name: 'Rooms' });
    expect(within(rooms).getByRole('link', { name: 'Cash & runway' })).toHaveProperty('ariaCurrent', 'page');
    expect(within(rooms).getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBeNull();
    expect(screen.getByRole('link', { name: /Action required/ }).textContent).toContain('3 open items');
    expect(screen.getByRole('link', { name: 'Skip to content' }).getAttribute('href')).toBe('#sq-main');
    expect(screen.getByRole('main')).toBeTruthy();
  });

  it('opens the rooms in a drawer from the menu button (the mobile shell)', async () => {
    const user = userEvent.setup();
    render(
      <AppShell brand="StratiqAI" nav={nav} currentPath="/home">
        <p>Page</p>
      </AppShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const drawer = screen.getByRole('dialog');
    expect(within(drawer).getByRole('link', { name: 'Cash & runway' })).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('PageHeader and SearchBox', () => {
  it('shows the title, the plain line and the data age', () => {
    render(
      <PageHeader title="Revenue" description="What customers pay you." dataAge="Data as of 31 Oct 2026" />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Revenue' })).toBeTruthy();
    expect(screen.getByText('Data as of 31 Oct 2026')).toBeTruthy();
  });

  it('focuses search on Ctrl+K and submits the text', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SearchBox onSubmit={onSubmit} />);
    await user.keyboard('{Control>}k{/Control}');
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search' }));
    await user.keyboard('mrr{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('mrr');
  });
});

/* ------------------------------------------------------------ privacy */

describe('privacy', () => {
  it('marks numbers and hides them from screen readers when the toggle is on', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <PrivacyProvider onChange={onChange}>
        <PrivacyToggle />
        <Num>$412,600</Num>
      </PrivacyProvider>,
    );
    const number = screen.getByText('$412,600');
    expect(number.hasAttribute('data-sq-number')).toBe(true);
    expect(number.getAttribute('aria-hidden')).toBeNull();
    expect(document.documentElement.getAttribute('data-sq-privacy')).toBe('off');

    await user.click(screen.getByRole('button', { name: 'Hide numbers' }));
    expect(document.documentElement.getAttribute('data-sq-privacy')).toBe('on');
    expect(number.closest('[data-sq-privacy]')?.getAttribute('data-sq-privacy')).toBe('on');
    expect(number.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('button', { name: 'Hide numbers' }).getAttribute('aria-pressed')).toBe('true');
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

/* ------------------------------------------------------------ data */

describe('MetricCard', () => {
  it('uses an h3 for its label by default, and the level the page asks for', () => {
    const { rerender } = render(<MetricCard label="Cash" value="$1" />);
    expect(screen.getByRole('heading', { level: 3, name: 'Cash' })).toBeTruthy();
    rerender(<MetricCard label="Cash" value="$1" headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Cash' })).toBeTruthy();
  });

  it('puts plain English first, then the term, the value and the comparison', async () => {
    const user = userEvent.setup();
    const onMore = vi.fn();
    render(
      <MetricCard
        label="Monthly recurring revenue"
        term="MRR"
        value="$17,200"
        comparison={{ delta: '+5.5%', direction: 'up', tone: 'good' }}
        sparkline={[1, 2, 3]}
        onMoreDetails={onMore}
      />,
    );
    const card = screen.getByRole('region', { name: /Monthly recurring revenue/ });
    expect(within(card).getByText('$17,200').hasAttribute('data-sq-number')).toBe(true);
    expect(within(card).getByText('+5.5%')).toBeTruthy();
    expect(within(card).getByText(/vs previous period/)).toBeTruthy();
    expect(within(card).getByRole('img', { name: /trend/ })).toBeTruthy();
    await user.click(within(card).getByRole('button', { name: /More details/ }));
    expect(onMore).toHaveBeenCalledOnce();
  });

  it('hides the comparison when none is given and shows a loading state', () => {
    const { rerender } = render(<MetricCard label="Cash in the bank" value="$412,600" />);
    expect(screen.queryByText(/vs previous period/)).toBeNull();
    rerender(<MetricCard label="Cash in the bank" value="" loading />);
    expect(screen.getByRole('region', { name: 'Cash in the bank, loading' }).getAttribute('aria-busy')).toBe(
      'true',
    );
  });
});

interface Row {
  id: string;
  customer: string;
  plan: string;
  status: 'active' | 'cancelled';
  mrr: number;
}
const rows: Row[] = [
  { id: '1', customer: 'Keystone Ops', plan: 'Starter', status: 'active', mrr: 900 },
  { id: '2', customer: 'Juniper Bio', plan: 'Scale', status: 'active', mrr: 3500 },
  { id: '3', customer: 'Ion Analytics', plan: 'Growth', status: 'cancelled', mrr: 0 },
  { id: '4', customer: 'Atlas "Robotics", Inc', plan: 'Growth', status: 'active', mrr: 1800 },
];
const columns: Column<Row>[] = [
  { key: 'customer', header: 'Customer', value: (r) => r.customer, sortable: true },
  { key: 'plan', header: 'Plan', value: (r) => r.plan },
  {
    key: 'mrr',
    header: 'MRR',
    value: (r) => r.mrr,
    render: (r) => `$${r.mrr}`,
    numeric: true,
    sortable: true,
  },
];

describe('DataTable', () => {
  const table = (extra = {}) => (
    <DataTable
      caption="Customers"
      columns={columns}
      rows={rows}
      getRowId={(r) => r.id}
      filters={[
        { id: 'active', label: 'Active', predicate: (r) => r.status === 'active' },
        { id: 'growth', label: 'Growth plan', predicate: (r) => r.plan === 'Growth' },
      ]}
      pageSize={2}
      exportFileName="customers"
      {...extra}
    />
  );
  const bodyRows = () => screen.getAllByRole('row').slice(1);

  it('pages through the rows', async () => {
    const user = userEvent.setup();
    render(table());
    expect(bodyRows()).toHaveLength(2);
    expect(screen.getByText('Showing 1–2 of 4 rows')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Showing 3–4 of 4 rows')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveProperty('disabled', true);
  });

  it('searches and filters with chips, and says when nothing matches', async () => {
    const user = userEvent.setup();
    render(table());
    await user.type(screen.getByRole('searchbox', { name: 'Search Customers' }), 'juniper');
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText('Juniper Bio')).toBeTruthy();
    await user.clear(screen.getByRole('searchbox', { name: 'Search Customers' }));

    const growth = screen.getByRole('button', { name: 'Growth plan' });
    await user.click(growth);
    expect(growth.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Showing 1–2 of 2 rows')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Active' }));
    expect(screen.getByText('Showing 1–1 of 1 row')).toBeTruthy();

    await user.type(screen.getByRole('searchbox', { name: 'Search Customers' }), 'zzz');
    expect(screen.getByText('No rows match.')).toBeTruthy();
  });

  it('sorts by a column and marks number cells for the privacy toggle', async () => {
    const user = userEvent.setup();
    render(table({ pageSize: 0 }));
    await user.click(screen.getByRole('button', { name: 'MRR' }));
    expect(within(bodyRows()[0] as HTMLElement).getByText('Ion Analytics')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'MRR' }));
    expect(within(bodyRows()[0] as HTMLElement).getByText('Juniper Bio')).toBeTruthy();
    expect(screen.getByText('$3500').hasAttribute('data-sq-number')).toBe(true);
  });

  it('calls back when a row is opened', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    render(table({ onRowClick, pageSize: 0 }));
    await user.click(screen.getByRole('button', { name: 'Keystone Ops' }));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });

  it('builds CSV with raw values and safe quoting', () => {
    expect(toCsv(columns, rows.slice(2))).toBe(
      'Customer,Plan,MRR\r\nIon Analytics,Growth,0\r\n"Atlas ""Robotics"", Inc",Growth,1800',
    );
  });
});

describe('DrillDownDrawer', () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open MRR</button>
        <DrillDownDrawer open={open} onOpenChange={setOpen} title="MRR" value="$17,200" meta="October 2026">
          <p>Rows</p>
        </DrillDownDrawer>
      </>
    );
  }

  it('opens as a labelled dialog, keeps focus inside and closes on Escape', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open MRR' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'MRR' });
    expect(within(dialog).getByText('$17,200')).toBeTruthy();
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    // Focus going back to the opener is checked in a real browser (e2e/design-gallery.spec.ts).
  });
});

/* ------------------------------------------------------------ charts */

describe('charts', () => {
  it('picks round ticks that cover the data', () => {
    expect(niceTicks(0, 412600)).toEqual([0, 200000, 400000, 600000]);
    const ticks = niceTicks(-80000, 400000);
    expect(ticks[0]).toBeLessThanOrEqual(-80000);
    expect(ticks).toContain(0);
  });

  it('LineChart is a labelled image with the same data as a table', () => {
    render(
      <LineChart
        label="MRR by month"
        labels={['Sep 2026', 'Oct 2026']}
        series={[{ name: 'MRR', values: [16300, 17200] }]}
      />,
    );
    expect(screen.getByRole('img', { name: 'MRR by month' })).toBeTruthy();
    const dataTable = screen.getByRole('table', { name: 'MRR by month' });
    expect(within(dataTable).getByText('$17.2K')).toBeTruthy();
  });

  it('ForecastChart draws the band, the zero line, the lower-confidence months and Custom', () => {
    const months = Array.from({ length: 24 }, (_, i) => `M${i + 1}`);
    const base = months.map((_, i) => 400000 - i * 30000);
    const { container } = render(
      <ForecastChart
        label="Projected cash, 24 months"
        months={months}
        base={base}
        best={base.map((v) => v + 50000)}
        worst={base.map((v) => v - 50000)}
        custom={base.map((v) => v + 10000)}
      />,
    );
    expect(screen.getByRole('img', { name: 'Projected cash, 24 months' })).toBeTruthy();
    expect(container.querySelector('[data-part="band"]')).toBeTruthy();
    expect(container.querySelector('[data-part="zero-line"]')).toBeTruthy();
    expect(container.querySelector('[data-part="low-confidence"]')?.textContent).toContain('months 13–24');
    expect(container.querySelector('[data-series="Custom"]')).toBeTruthy();
    const dataTable = screen.getByRole('table', { name: 'Projected cash, 24 months' });
    expect(within(dataTable).getAllByText('Lower confidence')).toHaveLength(12);
  });

  it('BarChart lists categories with their values', () => {
    render(
      <BarChart
        label="Expenses by category"
        orientation="horizontal"
        bars={[
          { label: 'Payroll', value: 31400 },
          { label: 'Marketing', value: 2700 },
        ]}
        formatValue={(v) => `$${v}`}
      />,
    );
    const list = screen.getByRole('list', { name: 'Expenses by category' });
    expect(within(list).getByText('Payroll')).toBeTruthy();
    expect(within(list).getByText('$31400')).toBeTruthy();
  });
});

/* ------------------------------------------------------------ inputs */

describe('inputs', () => {
  it('Toggle is a switch that reports its new state', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Toggle label="Compare to previous period" checked={false} onChange={onChange} />);
    const sw = screen.getByRole('switch', { name: 'Compare to previous period' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    await user.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('TextField ties its label, hint and error to the input', () => {
    const { rerender } = render(<TextField label="Company name" hint="As on your invoices." />);
    const input = screen.getByRole('textbox', { name: 'Company name' });
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    rerender(<TextField label="Company name" error="Enter your company name." />);
    expect(screen.getByRole('textbox', { name: 'Company name' }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toContain('Enter your company name.');
  });

  it('Slider reads its value as text', () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Revenue growth"
        value={5}
        min={-20}
        max={20}
        onChange={onChange}
        valueText="+5% a month"
      />,
    );
    const slider = screen.getByRole('slider', { name: 'Revenue growth' });
    expect(slider.getAttribute('aria-valuetext')).toBe('+5% a month');
  });

  it('Stepper marks the current step and names skipped and error steps', () => {
    render(
      <Stepper
        label="Onboarding steps"
        steps={[
          { id: 'a', label: 'Set password', state: 'done' },
          { id: 'b', label: 'Plan & card', state: 'skipped' },
          { id: 'c', label: 'Connect QuickBooks', state: 'error' },
          { id: 'd', label: 'Connect Stripe', state: 'current' },
          { id: 'e', label: 'First look', state: 'upcoming' },
        ]}
      />,
    );
    const items = within(screen.getByRole('navigation', { name: 'Onboarding steps' })).getAllByRole(
      'listitem',
    );
    expect(items).toHaveLength(5);
    expect(items[3]?.getAttribute('aria-current')).toBe('step');
    expect(items[1]?.textContent).toContain('Skipped');
    expect(items[2]?.textContent).toContain('Needs attention');
    expect(items[0]?.textContent).toContain('Done');
  });

  it('DateRangePicker offers the presets and the compare switch', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState<DateRangeValue>({ preset: '12m', compare: false });
      return <DateRangePicker value={value} onChange={setValue} />;
    }
    render(<Harness />);
    const button = screen.getByRole('button', { name: /Last 12 months/ });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await user.click(button);
    expect(screen.getByRole('radio', { name: 'Last 12 months' })).toHaveProperty('checked', true);
    for (const preset of ['Last 3 months', 'Last 6 months', 'Year to date', 'All time'])
      expect(screen.getByRole('radio', { name: preset })).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'Year to date' }));
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('button', { name: /Year to date/ })).toBeTruthy();

    const compare = screen.getByRole('switch', { name: 'Compare to previous period' });
    await user.click(compare);
    expect(compare.getAttribute('aria-checked')).toBe('true');

    await user.click(screen.getByRole('button', { name: /Year to date/ }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('ConnectButton shows each state in words and uses no partner branding', async () => {
    const user = userEvent.setup();
    const onConnect = vi.fn();
    const { rerender, container } = render(<ConnectButton provider="quickbooks" onConnect={onConnect} />);
    await user.click(screen.getByRole('button', { name: 'Connect QuickBooks' }));
    expect(onConnect).toHaveBeenCalledOnce();
    expect(container.querySelector('img')).toBeNull();
    rerender(<ConnectButton provider="quickbooks" status="connecting" />);
    expect(screen.getByRole('button', { name: /Connecting to QuickBooks/ })).toHaveProperty('disabled', true);
    rerender(<ConnectButton provider="stripe" status="error" />);
    expect(screen.getByRole('button', { name: 'Try connecting Stripe again' })).toBeTruthy();
    rerender(<ConnectButton provider="stripe" status="connected" />);
    expect(screen.getByRole('status').textContent).toContain('Stripe connected');
  });

  it('Tabs switch panels', async () => {
    const user = userEvent.setup();
    render(
      <Tabs
        label="Settings sections"
        tabs={[
          { id: 'company', label: 'Company', content: <p>Company panel</p> },
          { id: 'team', label: 'Team', content: <p>Team panel</p> },
        ]}
      />,
    );
    expect(screen.getByText('Company panel')).toBeTruthy();
    await user.click(screen.getByRole('tab', { name: 'Team' }));
    expect(screen.getByText('Team panel')).toBeTruthy();
  });
});

/* ------------------------------------------------------------ states */

describe('states', () => {
  it('EmptyState, ErrorState and Skeleton say what is going on', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState title="Stripe is not connected">Connect Stripe to see your revenue.</EmptyState>
        <ErrorState onRetry={onRetry}>We could not load your numbers.</ErrorState>
        <Skeleton lines={3} label="Loading revenue" />
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Stripe is not connected' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('We could not load your numbers.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByRole('status', { name: 'Loading revenue' })).toBeTruthy();
  });

  it('the practice banner says "Practice company · test data"', () => {
    render(<Banner tone="practice" />);
    expect(screen.getByRole('status').textContent).toContain('Practice company · test data');
  });

  it('toasts appear, can be dismissed and leave by themselves', async () => {
    vi.useFakeTimers();
    function Harness() {
      const { toast } = useToast();
      return <button onClick={() => toast('Saved', { duration: 1000 })}>Save</button>;
    }
    render(
      <ToastProvider>
        <Harness />
      </ToastProvider>,
    );
    act(() => screen.getByRole('button', { name: 'Save' }).click());
    expect(screen.getByText('Saved')).toBeTruthy();
    act(() => vi.advanceTimersByTime(1100));
    expect(screen.queryByText('Saved')).toBeNull();

    act(() => screen.getByRole('button', { name: 'Save' }).click());
    act(() => screen.getByRole('button', { name: 'Dismiss notification' }).click());
    expect(screen.queryByText('Saved')).toBeNull();
    vi.useRealTimers();
  });
});

/* ------------------------------------------------------------ explain */

describe('Explain', () => {
  it('shows plain English first, the maths on request, and "Ask about this"', async () => {
    const user = userEvent.setup();
    const onAsk = vi.fn();
    render(
      <Explain
        term="Net Cash Burn"
        plain="How much more cash left the bank than came in last month."
        formula="Cash Burn minus Cash Revenue"
        maths={[
          { label: 'Cash Burn', value: '$54,900' },
          { label: 'Cash Revenue', value: '$18,700', operator: '−' },
          { label: 'Net Cash Burn', value: '$36,200', operator: '=' },
        ]}
        onAsk={onAsk}
      />,
    );
    expect(screen.getByText('How much more cash left the bank than came in last month.')).toBeTruthy();
    const show = screen.getByRole('button', { name: 'Show the maths' });
    expect(show.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('Cash Burn minus Cash Revenue').closest('[hidden]')).toBeTruthy();
    await user.click(show);
    expect(screen.getByRole('button', { name: 'Hide the maths' }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Cash Burn minus Cash Revenue').closest('[hidden]')).toBeNull();
    expect(screen.getByText('$36,200').hasAttribute('data-sq-number')).toBe(true);
    await user.click(screen.getByRole('button', { name: /Ask about this/ }));
    expect(onAsk).toHaveBeenCalledOnce();
  });
});
