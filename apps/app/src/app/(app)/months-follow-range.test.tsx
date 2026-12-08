// S9 piece F · Months are right (Arnav, 1 Dec 2026: the seam "Months are right"). Board Report and Health
// Check read the range's last whole month and name it ("Follow the date range"); in January, "Year to date"
// shows all of last year with its note ("Last year, and say so"). Expected figures are the practice run's
// saved values, written out by hand (answer key: MRR October $20,800, November $17,200; paying customers
// October 12, November 10).
import { renderToString } from 'react-dom/server';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { rangeMonths, rangeNote } from '@/lib/shell/date-range';
import { HealthCheck } from './health-check/health-check';
import { BoardReport } from './report/board-report';

const query = vi.hoisted(() => ({ now: '' }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/report',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(query.now),
}));

/** The practice run, with its data date moved so November is the last whole month. */
const novemberDone: SavedRun = {
  ...practiceRun,
  company: { ...practiceRun.company, data_as_of: '2026-11-30' },
  // The two rows a run saves once November is whole, which the practice run (to 19 Nov) doesn't have.
  results: [
    ...practiceRun.results,
    {
      metric: 'cash_month_end',
      period: '2026-11',
      scenario: '',
      value: 70000000,
      unit: 'cents',
      label: '',
      sources: [],
    },
    {
      metric: 'revenue_check_warn',
      period: '2026-11',
      scenario: '',
      value: 0,
      unit: 'flag',
      label: '',
      sources: [],
    },
  ],
};

const text = (run: SavedRun, node: React.ReactNode) =>
  renderToString(<RunProvider run={run}>{node}</RunProvider>)
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;/g, "'");

describe('Health Check follows the range', () => {
  it('on the practice run (data to 19 Nov) it reads and names October', () => {
    const t = text(practiceRun, <HealthCheck />);
    expect(t).toContain('for October 2026');
    expect(t).toContain('Recurring revenue each month, in October');
    expect(t).toContain('$20,800');
    expect(t).not.toContain('so far in November');
  });

  it('once November is whole it reads and names November, whatever range is picked', () => {
    for (const range of ['', 'range=3m', 'range=ytd', 'range=all']) {
      query.now = range;
      const t = text(novemberDone, <HealthCheck />);
      expect(t, range).toContain('for November 2026');
      expect(t, range).toContain('Customers with a subscription in November');
      expect(t, range).toContain('$17,200');
      expect(t, range).toContain('November 2026 revenue agrees with MRR');
    }
    query.now = '';
  });
});

describe('Board Report follows the range', () => {
  it('on the practice run it is the October update', () => {
    const t = text(practiceRun, <BoardReport />);
    expect(t).toContain('October 2026 investor update');
    expect(t).toContain('October 2026');
    expect(t).toContain('at the end of October');
    expect(t).toContain('31 October 2026');
  });

  it('once November is whole it is the November update, with November’s figures', () => {
    const t = text(novemberDone, <BoardReport />);
    expect(t).toContain('November 2026 investor update');
    expect(t).toContain('30 November 2026');
    expect(t).toContain('at the end of November');
    expect(t).not.toContain('October 2026 investor update');
  });
});

describe('January’s year to date', () => {
  it('in January it covers all of last year and says so', () => {
    expect(rangeMonths('ytd', '2027-01-05')).toMatchObject({ from: '2026-01', to: '2026-12' });
    expect(rangeNote('ytd', '2027-01-05')).toBe('No whole month this year yet, showing last year.');
  });

  it('on 31 January, January is whole: this year, no note', () => {
    expect(rangeMonths('ytd', '2027-01-31')).toMatchObject({ from: '2027-01', to: '2027-01' });
    expect(rangeNote('ytd', '2027-01-31')).toBeNull();
  });

  it('later in the year, and for the other choices, no note', () => {
    expect(rangeNote('ytd', '2026-11-19')).toBeNull();
    expect(rangeNote('12m', '2027-01-05')).toBeNull();
  });
});
