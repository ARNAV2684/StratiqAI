// S9 chunk A · The welcome intro for a real company (Arnav, 30 Nov 2026: "Show a short version"): before its
// run carries facts, Wake and Boot show a short hello from Nova with no numbers; the practice company keeps
// the full intro.
import { renderToString } from 'react-dom/server';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { emptyFacts } from '@/lib/run/company-run';
import { RunProvider } from '../run-context';
import { Boot } from './boot';
import { Wake } from './wake';

vi.mock('next/navigation', () => ({
  usePathname: () => '/welcome',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const real: SavedRun = {
  meta: { ...practiceRun.meta, run_id: 'run-7', trigger: 'nightly', is_mock: false, input_hash: '' },
  company: { ...practiceRun.company, company_id: 'c-acme', name: 'Acme, Inc.', is_test_company: false },
  results: practiceRun.results,
  facts: emptyFacts(),
};
const MONEY = /\$\d/;
const SHORT = 'I’m reading your books now';

describe('the welcome intro', () => {
  it('a real company, with or without a run, gets the short hello and no numbers', () => {
    for (const run of [real, null]) {
      for (const Page of [Wake, Boot]) {
        const html = renderToString(
          <RunProvider run={run}>
            <Page founder="Ada" />
          </RunProvider>,
        );
        expect(html).toContain(SHORT);
        expect(html).toContain('Hi Ada.');
        expect(html).not.toMatch(MONEY);
        expect(html).not.toContain('checks passed');
        expect(html).not.toContain('Your money lasts until');
      }
    }
  });

  it('the practice company keeps the full intro', () => {
    const html = renderToString(
      <RunProvider run={practiceRun}>
        <Wake founder="Ada" />
      </RunProvider>,
    );
    expect(html).not.toContain(SHORT);
    expect(html).toContain('Your CFO messages you first.');
  });
});
