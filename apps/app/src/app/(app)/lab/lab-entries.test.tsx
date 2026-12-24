// @vitest-environment jsdom
// App review of 23 Dec 2026, item 09 · On the page: type 500 people and the answer clears, with the reason under the
// field. Before this the title read "Hire 500" above the answer for the entry before it.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import type { WhatIfView } from '@/lib/what-if/trial';
import { DecisionLab } from './decision-lab';
import { SaveBox } from './save-box';

vi.mock('next/navigation', () => ({
  usePathname: () => '/lab',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const runway = { status: 'runs_out', month: '2027-06', monthsFromNow: 7 };
const VIEW = {
  ok: true,
  asOf: '2026-11-18',
  runId: 'run-1',
  months: [{ month: '2026-11', endingCash: 90_000_000 }],
  runway,
  lowest: { cents: -123_456_700, month: '2028-10' },
  cashFlowPositiveMonth: null,
  today: { status: 'runs_out', month: '2027-10', monthsFromNow: 11 },
  hires: [],
  waterfall: [
    { label: 'Today', from: 0, to: 1100, kind: 'total', text: '11' },
    { label: 'Hires', from: 1100, to: 700, kind: 'down', text: '−4' },
    { label: 'Result', from: 0, to: 700, kind: 'total', text: '7' },
  ],
} as unknown as WhatIfView;

let hold = false;
let rates: WhatIfView['rates'] | undefined;
let versions: unknown[] = [];
beforeEach(() => {
  versions = [];
  vi.useFakeTimers();
  hold = false;
  rates = undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private tell: () => void) {}
      observe() {
        this.tell();
      }
      unobserve() {}
      disconnect() {}
    },
  );
  // jsdom lays nothing out, and a chart with no width draws nothing.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(290);
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
  vi.stubGlobal('fetch', async (url: string) => {
    if (hold) await new Promise(() => {});
    return {
      json: async () =>
        String(url).includes('/trial')
          ? { ...VIEW, rates }
          : { ok: true, canSave: true, versions, more: false },
    };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const settle = () => act(() => vi.advanceTimersByTimeAsync(300));
const type = async (field: RegExp, value: string) => {
  fireEvent.change(screen.getByLabelText(field), { target: { value } });
  await settle();
};
const card = () => document.querySelector<HTMLElement>('[data-nova="lab-card"]')!;
const PEOPLE = /^How many people/;
const COST = /^Monthly cost each/;

async function open(run: SavedRun = practiceRun) {
  render(
    <RunProvider run={run}>
      <DecisionLab />
    </RunProvider>,
  );
  await settle();
}

describe('the Decision Lab and an entry that can’t be worked out', () => {
  it('shows the answer for a good entry', async () => {
    await open();
    expect(card().querySelector('h2')!.textContent).toMatch(/^Hire 2 from /);
    expect(card().textContent).toContain('With this');
    expect(card().textContent).toContain('Lowest cash');
    expect(screen.getByText('Custom (your what-if)')).toBeTruthy();
    expect(document.querySelectorAll('polyline.v-line')).toHaveLength(1);
  });

  it.each([
    [PEOPLE, '500', 'Enter 1 to 50 people.', '5'],
    [PEOPLE, '', 'Enter 1 to 50 people.', '1'],
    [COST, '100001', 'Enter $0 to $100,000 a month.', '9000'],
    [COST, '-1', 'Enter $0 to $100,000 a month.', '0'],
  ])('%s of "%s": no answer, and the reason under the field', async (field, wrong, words, right) => {
    await open();
    await type(field, wrong);
    // The answer is gone: title, sentence, the what-if's bar, lowest cash, the blue line and its row.
    expect(card().querySelector('h2')!.textContent).toBe('Your what-if');
    expect(document.querySelector('[data-nova="lab-verdict"]')).toBeNull();
    expect(card().textContent).not.toContain('With this');
    expect(card().textContent).not.toContain('Lowest cash');
    expect(card().textContent).not.toContain('Working it out');
    expect(screen.queryByText('Custom (your what-if)')).toBeNull();
    expect(screen.queryByRole('rowheader', { name: 'Custom' })).toBeNull();
    if (wrong) expect(card().textContent).not.toContain(wrong);
    expect(document.querySelector('polyline.v-line')).toBeNull();
    expect(screen.getByText('Fix the marked field to see this.')).toBeTruthy();
    // What was true before still is: Base in ink, as the chart's key says.
    expect(document.querySelectorAll('polyline.v-hist')).toHaveLength(2);
    expect(card().textContent).toContain('Right now');
    expect(screen.getByText('Base, right now')).toBeTruthy();
    // The reason is tied to its field.
    const input = screen.getByLabelText(field);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(input.getAttribute('aria-describedby')!)!.textContent).toBe(words);

    await type(field, right);
    expect(screen.getByLabelText(field).getAttribute('aria-invalid')).not.toBe('true');
    expect(screen.queryByText(words)).toBeNull();
    expect(document.querySelector('[data-nova="lab-verdict"]')).not.toBeNull();
  });

  it('says under a slider when the forecast capped its rate, and nothing when it didn’t', async () => {
    rates = {
      revenue: { raw: 300_000, first: 200_000, later: 100_000 },
      cost: { raw: 7_157, first: 7_157, later: 7_157 },
    };
    await open();
    const used = screen.getAllByText(/^The forecast uses/).map((p) => p.textContent);
    expect(used).toEqual(['The forecast uses +20% (capped from +30%), then +10% from month 13.']);
  });

  it('a company already out of cash still reads 0 months right now', async () => {
    const outNow: SavedRun = {
      ...practiceRun,
      results: practiceRun.results
        .filter((r) => r.scenario !== 'base' || r.metric !== 'projected_runway_months_from_now')
        .map((r) =>
          r.scenario === 'base' && r.metric.startsWith('projected_runway_status:')
            ? { ...r, metric: 'projected_runway_status:out_of_cash_now', value: 1 }
            : r,
        ),
    };
    await open(outNow);
    await type(PEOPLE, '500');
    expect(card().textContent).toContain('Right now0 months');
    expect(card().textContent).not.toContain('24+ months');
  });

  it('a version saved months ago, starting in a month that has passed, still gets its answer', async () => {
    const choices = {
      revenueGrowthPpm: null,
      costGrowthPpm: null,
      capFirstYearPpm: null,
      capSecondYearPpm: null,
      hires: [{ people: 3, monthlyCostCents: 1_000_000, startMonth: '2026-02' }],
    };
    versions = [
      { version: 1, savedAt: '2026-01-10T00:00:00Z', reason: 'Sales', by: 'Ana', choices, prediction: null },
    ];
    // The practice tour keeps no versions, so this is a real company's run.
    await open({ ...practiceRun, meta: { ...practiceRun.meta, is_mock: false } });
    fireEvent.click(screen.getByRole('button', { name: 'Open in the editor' }));
    await settle();
    expect(card().querySelector('h2')!.textContent).toBe('Hire 3 from February 2026');
    expect(document.querySelector('[data-nova="lab-verdict"]')).not.toBeNull();
    const month = screen.getByLabelText(/^Start month/) as HTMLSelectElement;
    expect(month.selectedOptions[0]!.textContent).toBe('February 2026');
    expect(month.getAttribute('aria-invalid')).toBeNull();
  });

  it('keeps the title on the answer it shows while a new one is worked out', async () => {
    await open();
    hold = true;
    await type(PEOPLE, '5');
    expect(card().getAttribute('aria-busy')).toBe('true');
    expect(card().querySelector('h2')!.textContent).toMatch(/^Hire 2 from /);
    expect(document.querySelector('[data-nova="lab-verdict"]')!.textContent).toMatch(/^With 2 people /);
  });
});

describe('saving a what-if with a wrong entry', () => {
  const input = {
    revenueGrowthPpm: null,
    costGrowthPpm: null,
    capFirstYearPpm: null,
    capSecondYearPpm: null,
    hires: [{ people: 500, monthlyCostCents: 0, startMonth: '2027-03' }],
  };
  const button = (blocked: boolean) => {
    render(<SaveBox input={input} practice={false} canSave blocked={blocked} onSaved={() => {}} />);
    return screen.getByRole('button', { name: /Save this what-if/ }) as HTMLButtonElement;
  };

  it('is off, and says what to do', () => {
    expect(button(true).disabled).toBe(true);
    expect(screen.getByText('Fix the marked field to save this.')).toBeTruthy();
  });

  it('is on again once every field is good', () => {
    expect(button(false).disabled).toBe(false);
  });
});
