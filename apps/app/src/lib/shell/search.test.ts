// S9 chunk B · Search finds each kind (Arnav, 30 Nov 2026: the seam "Search finds each kind", and "One
// search box": Ctrl K opens one search list over pages, numbers, customers and vendors, and the last line
// is always "Ask Nova: …"). The practice run is the independent source: its customer and vendor names
// are written here as literals.
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { emptyFacts } from '@/lib/run/company-run';
import { searchIndex, searchShell, type SearchItem } from './search';

const PAGES = [
  { to: '/command', label: 'Command Center' },
  { to: '/forecast', label: 'Cash Forecast' },
  { to: '/revenue', label: 'Revenue' },
  { to: '/spending', label: 'Spending' },
  { to: '/settings', label: 'Settings' },
];

const index = searchIndex(practiceRun, PAGES);
const find = (query: string) => searchShell(index, query);
const kinds = (items: SearchItem[]) => items.map((i) => i.kind);

describe('search finds each kind', () => {
  it('finds a page by its name', () => {
    expect(find('forecast')).toContainEqual({ kind: 'page', label: 'Cash Forecast', to: '/forecast' });
  });

  it('finds a number by its name in the vocabulary, and opens the page it lives on', () => {
    expect(find('available')).toContainEqual({
      kind: 'number',
      label: 'Available Cash',
      hint: 'Cash Forecast',
      to: '/forecast',
    });
    expect(find('net cash burn')).toContainEqual({
      kind: 'number',
      label: 'Net Cash Burn',
      hint: 'Cash Forecast',
      to: '/forecast',
    });
    expect(find('mrr')).toContainEqual({ kind: 'number', label: 'MRR', hint: 'Revenue', to: '/revenue' });
  });

  it('finds a customer from the company’s own Stripe numbers', () => {
    expect(find('juniper')).toContainEqual({
      kind: 'customer',
      label: 'Juniper Bio',
      hint: 'Revenue',
      to: '/revenue',
    });
  });

  it('finds a vendor from the company’s own QuickBooks numbers', () => {
    expect(find('cloudharbor')).toContainEqual({
      kind: 'vendor',
      label: 'Cloudharbor Hosting',
      hint: 'Spending',
      to: '/spending',
    });
  });

  it('lists each customer and vendor once, whatever the months they appear in', () => {
    expect(find('juniper').filter((i) => i.kind === 'customer')).toHaveLength(1);
  });

  it('never offers the "no vendor" bucket as a vendor', () => {
    expect(find('no vendor').filter((i) => i.kind === 'vendor')).toEqual([]);
  });

  it('shows the kinds in order: pages, numbers, customers, vendors, then Ask Nova', () => {
    const order = ['page', 'number', 'customer', 'vendor', 'ask'];
    const got = kinds(find('a'));
    expect(got).toEqual([...got].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
  });
});

describe('"Ask Nova: …" is always the last line', () => {
  it('after the matches', () => {
    const items = find('cash');
    expect(items.at(-1)).toEqual({ kind: 'ask', label: 'Ask Nova: “cash”', question: 'cash' });
    expect(items.length).toBeGreaterThan(1);
  });

  it('alone, when a question matches nothing', () => {
    expect(find('Can we afford two engineers?')).toEqual([
      {
        kind: 'ask',
        label: 'Ask Nova: “Can we afford two engineers?”',
        question: 'Can we afford two engineers?',
      },
    ]);
  });

  it('not while the box is empty: then the list holds the pages to jump to', () => {
    expect(find('   ')).toEqual(PAGES.map((p) => ({ kind: 'page', label: p.label, to: p.to })));
  });
});

describe('a company whose books are still being read', () => {
  it('finds pages and asks Nova, with no numbers, customers or vendors', () => {
    const items = searchShell(searchIndex(null, PAGES), 'revenue');
    expect(kinds(items)).toEqual(['page', 'ask']);
  });

  it('a real run finds only the numbers it carries', () => {
    const real: SavedRun = {
      ...practiceRun,
      meta: { ...practiceRun.meta, is_mock: false },
      results: practiceRun.results.filter((r) => r.metric === 'mrr'),
      facts: emptyFacts(),
    };
    const items = searchShell(searchIndex(real, PAGES), 'burn');
    expect(kinds(items)).toEqual(['ask']);
  });
});
