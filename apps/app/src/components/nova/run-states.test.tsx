// S9 piece F (S9.5.1) · Every page has its states (Arnav, 1 Dec 2026: the seams "Every page has its states"
// and "Failed update shows the note"). For each of the 10 app pages: the failed-update note above the last
// good numbers, the partial note for each source the page reads that isn't connected, the friendly
// "couldn't load" box when the run can't be read, the loading look, and the page-error box with "Try again".
// Expected words are written out here, never built from the code under test.
import { renderToString } from 'react-dom/server';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { emptyFacts } from '@/lib/run/company-run';
import type { DataAge, DataSource } from '@/lib/run/data-age';
import PageError from '@/app/(app)/error';
import Loading from '@/app/(app)/loading';
import { RunGate } from './run-gate';
import { RunProvider } from './run-context';

const path = vi.hoisted(() => ({ now: '/command' }));
vi.mock('next/navigation', () => ({
  usePathname: () => path.now,
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const real: SavedRun = {
  meta: { ...practiceRun.meta, run_id: 'run-7', trigger: 'nightly', is_mock: false, input_hash: '' },
  company: { ...practiceRun.company, company_id: 'c-acme', name: 'Acme, Inc.', is_test_company: false },
  results: practiceRun.results,
  facts: emptyFacts(),
};

const FAILED = 'Your latest update didn’t finish (1 Dec). These numbers are from 29 Nov.';
const age = (over: Partial<DataAge> = {}): DataAge => ({
  dataAsOf: 'Data as of Sun, 29 Nov 2026',
  lastSynced: 'Last synced 30 Nov 2026, 7:35 am',
  line: 'Data as of Sun, 29 Nov 2026 · Last synced 30 Nov 2026, 7:35 am',
  failedUpdate: null,
  notConnected: [],
  ...over,
});

const gate = (at: string, a: DataAge, broken = false, run: SavedRun | null = real) => {
  path.now = at;
  return renderToString(
    <RunProvider run={run} age={a}>
      <RunGate broken={broken}>
        <p>the page</p>
      </RunGate>
    </RunProvider>,
  );
};

/** The 10 app pages and the sources their numbers come from (written out, not read from the code). */
const PAGES: [string, DataSource[]][] = [
  ['/command', ['Stripe', 'QuickBooks']],
  ['/forecast', ['QuickBooks']],
  ['/health-check', ['Stripe', 'QuickBooks']],
  ['/revenue', ['Stripe']],
  ['/spending', ['QuickBooks']],
  ['/alerts', []],
  ['/lab', ['QuickBooks']],
  ['/memory', []],
  ['/report', ['Stripe', 'QuickBooks']],
  ['/visuals', ['Stripe', 'QuickBooks']],
  ['/connections', []],
];

const STRIPE_NOTE =
  'Stripe isn’t connected yet, so MRR, subscribers and customers from Stripe are missing here.';
const QB_NOTE =
  'QuickBooks isn’t connected yet, so cash, spending and profit and loss from QuickBooks are missing here.';
const text = (html: string) => html.replace(/<!-- -->/g, '');

describe('every page has its states', () => {
  it('all is well: no note on any page, the page shows', () => {
    for (const [p] of PAGES) {
      const html = gate(p, age());
      expect(html, p).toContain('the page');
      expect(html, p).not.toContain('data-slot="run-notes"');
    }
  });

  it('a failed update: every page that shows numbers keeps them, with the note on top', () => {
    for (const [p] of PAGES) {
      const html = text(gate(p, age({ failedUpdate: FAILED })));
      expect(html, p).toContain('the page');
      if (p === '/connections') expect(html, p).not.toContain(FAILED);
      else {
        expect(html, p).toContain(FAILED);
        expect(html, p).toContain('See your connections');
      }
    }
  });

  it('partial data: each page notes only the sources it reads that are not connected', () => {
    for (const [p, sources] of PAGES) {
      const html = text(gate(p, age({ notConnected: ['Stripe', 'QuickBooks'] })));
      expect(html.includes(STRIPE_NOTE), `${p} Stripe`).toBe(sources.includes('Stripe'));
      expect(html.includes(QB_NOTE), `${p} QuickBooks`).toBe(sources.includes('QuickBooks'));
    }
    expect(text(gate('/revenue', age({ notConnected: ['QuickBooks'] })))).not.toContain('isn’t connected');
  });

  it('a run that can’t be read: the friendly box instead of the page, except where no numbers are needed', () => {
    for (const [p] of PAGES) {
      const html = text(gate(p, age(), true));
      if (p === '/connections') {
        expect(html, p).toContain('the page');
        continue;
      }
      expect(html, p).not.toContain('the page');
      expect(html, p).toContain('This page couldn’t load');
      expect(html, p).toContain('Your numbers are safe');
      expect(html, p).toContain('Try again');
      expect(html, p).toContain('Back to Home');
    }
  });

  it('a failed first load: "still reading", with the note', () => {
    const html = text(
      gate('/command', age({ failedUpdate: 'Your first update didn’t finish (1 Dec).' }), false, null),
    );
    expect(html).toContain('Still reading your books');
    expect(html).toContain('Your first update didn’t finish (1 Dec).');
  });

  it('before the first run: Ask Nova opens like Connections; the number pages wait (S11.4.1)', () => {
    for (const p of ['/ask', '/connections', '/settings']) {
      const html = text(gate(p, age(), false, null));
      expect(html, p).toContain('the page');
      expect(html, p).not.toContain('Still reading your books');
    }
    for (const [p] of PAGES.filter(([p]) => p !== '/connections')) {
      expect(text(gate(p, age(), false, null)), p).toContain('Still reading your books');
    }
  });

  it('the loading look: grey shapes, read out as loading, no spinner', () => {
    const html = renderToString(<Loading />);
    expect(html).toContain('data-slot="page-loading"');
    expect(html).toContain('Loading your numbers');
    expect(html).not.toMatch(/spinner|animate-spin/);
  });

  it('a page that breaks: the friendly box with "Try again"', () => {
    const html = text(
      renderToString(
        <RunProvider run={real} age={age()}>
          <PageError error={new Error('boom')} reset={() => {}} />
        </RunProvider>,
      ),
    );
    expect(html).toContain('This page couldn’t load');
    expect(html).toContain('Try again');
    expect(html).not.toContain('boom');
  });
});
