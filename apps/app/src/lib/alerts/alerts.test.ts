// The redesign, step 7 · What needs the founder: the words the checks save, how several findings read as one,
// and the count the menu shows. Amounts are saved rows, written out by hand here.
import { practiceRun, type AlertFact, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { emptyFacts } from '@/lib/run/company-run';
import { advice, alertEntries, alertFact, alertView, exactCents, needsYou } from './alerts';

const item = (over: Partial<AlertFact>): AlertFact => ({
  id: 'i',
  rule: 'setup_entry',
  priority: 'low',
  title: 'A title',
  message: 'A message.',
  fix: 'A fix.',
  view: null,
  ...over,
});
const records = (metric: string, period = 'as-of') =>
  ({ kind: 'records', metric, period, scenario: '' }) as const;

const real = (alerts: AlertFact[] | undefined): SavedRun => ({
  ...practiceRun,
  meta: { ...practiceRun.meta, is_mock: false },
  results: [
    {
      metric: 'possible_duplicate:77',
      period: 'as-of',
      scenario: '',
      value: 4250,
      unit: 'cents',
      label: '',
      sources: [],
    },
    {
      metric: 'revenue_check_gap',
      period: '2026-10',
      scenario: '',
      value: 980000,
      unit: 'cents',
      label: '',
      sources: [],
    },
  ],
  facts: { ...emptyFacts(), ...(alerts ? { alerts } : {}) },
});

describe('alertEntries on a real run', () => {
  it('is null when the list couldn’t be read, and empty when nothing was found', () => {
    expect(alertEntries(real(undefined))).toBeNull();
    expect(alertEntries(real([]))).toEqual([]);
  });

  it('five accounts that fail one check read as one thing, with all five kept', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((id) =>
      item({
        id,
        rule: 'data_check_failed',
        priority: 'high',
        title: `${id}'s balances don't add up`,
        message: `Place ${id}.`,
        view: records('rollforward_breaks'),
      }),
    );
    const list = alertEntries(real([...five, item({ id: 'm', priority: 'medium' })]))!;
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ level: 'act', figure: '5 accounts' });
    expect(list[0]!.places.map((p) => p.text)).toEqual(five.map((f) => f.message));
    expect(needsYou(list)).toHaveLength(2);
  });

  it('different checks stay apart, and one finding keeps its own words', () => {
    const list = alertEntries(
      real([
        item({ id: 'a', rule: 'data_check_failed', priority: 'high', view: records('rollforward_breaks') }),
        item({
          id: 'b',
          rule: 'data_check_failed',
          priority: 'high',
          view: records('cash_tieout_mismatches'),
        }),
      ]),
    )!;
    expect(list.map((e) => [e.id, e.title, e.figure])).toEqual([
      ['a', 'A title', null],
      ['b', 'A title', null],
    ]);
  });

  it('an amount is the saved row, cents and all', () => {
    const list = alertEntries(
      real([
        item({ rule: 'possible_duplicate', view: records('possible_duplicate:77') }),
        item({ rule: 'revenue_gap', view: records('revenue_check_reason:timing', '2026-10') }),
        item({ rule: 'possible_duplicate', view: records('possible_duplicate:gone') }),
      ]),
    )!;
    expect(list.map((e) => e.figure)).toEqual(['$42.50', '$9,800', null]);
  });

  it('notes and good news don’t count as needing you; good news is its own sentence', () => {
    const list = alertEntries(
      real([
        item({ id: 'n' }),
        item({ id: 'g', priority: 'good_news', title: 'Good news', message: 'Costs fell.' }),
      ]),
    )!;
    expect(needsYou(list)).toEqual([]);
    expect(list[1]).toMatchObject({ level: 'good', title: 'Costs fell.', text: '', next: null });
  });

  it('links to the page the morning email links to', () => {
    const list = alertEntries(real([item({ view: { kind: 'page', page: 'cash' } })]))!;
    expect(list[0]!.look).toEqual({ kind: 'page', to: '/forecast', label: 'Open Cash Forecast' });
  });
});

it('the practice tour keeps its own four, and its good news', () => {
  const list = alertEntries(practiceRun)!;
  expect(needsYou(list)).toHaveLength(4);
  expect(list.filter((e) => e.level === 'good').map((e) => e.figure)).toEqual(['$2,316']);
  // Arnav, 23 Dec 2026: a worst-case warning is "Take a look", as Key insights marks runway "watch".
  expect(list.filter((e) => e.level === 'act').map((e) => e.id)).toEqual(['churn-nov']);
});

describe('saved words', () => {
  it('advice never points at a dismiss button that isn’t there', () => {
    expect(advice('Nothing is wrong; dismiss this with that reason.')).toBe(
      'Nothing is wrong, and there’s nothing to do.',
    );
    expect(advice('If both are real, dismiss this with a reason.')).toBe(
      'If both are real, there’s nothing to do.',
    );
    expect(advice('Check it in QuickBooks; otherwise dismiss this.')).toBe(
      'Check it in QuickBooks; otherwise there’s nothing to do.',
    );
    expect(advice("It's a risk to watch. Dismiss it with a reason if you know about it.")).toBe(
      "It's a risk to watch.",
    );
  });

  it('a target the screens don’t know becomes no link', () => {
    expect(alertView({ kind: 'page', page: 'payroll' })).toBeNull();
    expect(alertView({ kind: 'page', page: 'toString' })).toBeNull();
    expect(alertView({ kind: 'records', metric: 'mrr', period: '2026-10', scenario: 'custom' })).toBeNull();
    expect(alertView(null)).toBeNull();
    expect(alertFact({ ...item({}), viewTarget: { kind: 'page', page: 'revenue' } }).view).toEqual({
      kind: 'page',
      page: 'revenue',
    });
  });

  it('writes cents only when there are some', () => {
    expect([4250, 980000, -50].map(exactCents)).toEqual(['$42.50', '$9,800', '−$0.50']);
  });
});
