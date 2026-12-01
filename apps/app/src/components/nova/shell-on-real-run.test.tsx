// S9 chunk A · The shell around every page on a real company (Arnav, 30 Nov 2026: the seams "Which numbers a
// company gets" and "Every page opens on real numbers"): a company still being read sees "still reading your
// books" and no numbers, except on the pages that need none; the shell and Nova never show practice facts.
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { emptyFacts } from '@/lib/run/company-run';
import type { DataAge } from '@/lib/run/data-age';
import { answerFor } from './console/answers';
import { NovaShell } from './nova-shell';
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
const READING_AGE: DataAge = {
  dataAsOf: 'Still reading your books',
  lastSynced: 'Last synced 30 Nov 2026, 7:35 am',
  line: 'Still reading your books · Last synced 30 Nov 2026, 7:35 am',
  failedUpdate: null,
  notConnected: [],
};

const shell = (run: SavedRun | null, page: ReactNode, opts: { age?: DataAge; isTest?: boolean } = {}) =>
  renderToString(
    <RunProvider run={run} age={opts.age}>
      <NovaShell company="Acme, Inc." founder="Ada" isTestCompany={opts.isTest ?? false}>
        <RunGate>{page}</RunGate>
      </NovaShell>
    </RunProvider>,
  );

/** A dollar figure, as the formatter writes one ("$793,402", "$1.2M"). */
const MONEY = /\$\d/;

describe('a company still being read', () => {
  it('sees "still reading your books" instead of a page of numbers, with no figures anywhere', () => {
    path.now = '/command';
    const html = shell(null, <p>page with $793,402</p>, { age: READING_AGE });
    expect(html).toContain('Still reading your books');
    expect(html).toContain('Last synced 30 Nov 2026, 7:35 am');
    expect(html).not.toContain('page with');
    expect(html).not.toMatch(MONEY);
  });

  it('still reaches Connections and Settings, which need no numbers', () => {
    for (const p of ['/connections', '/settings', '/settings/team']) {
      path.now = p;
      expect(shell(null, <p>the page itself</p>, { age: READING_AGE }), p).toContain('the page itself');
    }
  });
});

describe('the shell on a real run', () => {
  it('shows the data-age line and no practice mark or practice alert count', () => {
    path.now = '/command';
    const html = shell(real, <p>page</p>, {
      age: {
        dataAsOf: 'Data as of Thu, 19 Nov 2026',
        lastSynced: 'Last synced 20 Nov 2026, 11:40 am',
        line: 'Data as of Thu, 19 Nov 2026 · Last synced 20 Nov 2026, 11:40 am',
        failedUpdate: null,
        notConnected: [],
      },
    });
    expect(html).toContain('Data as of Thu, 19 Nov 2026');
    expect(html).toContain('Last synced 20 Nov 2026, 11:40 am');
    expect(html).not.toContain('Practice numbers');
    expect(html).not.toContain('need you');
  });

  it('a test company gets the test banner; a real one gets no banner', () => {
    path.now = '/command';
    expect(shell(real, <p>page</p>, { isTest: true })).toContain('data-slot="company-banner"');
    expect(shell(real, <p>page</p>)).not.toContain('data-slot="company-banner"');
  });

  it('the practice company gets the practice banner', () => {
    path.now = '/command';
    const html = shell(practiceRun, <p>page</p>, { isTest: true });
    expect(html).toContain('data-slot="company-banner"');
    expect(html).toContain('Practice numbers');
  });
});

describe("Nova's demo answers", () => {
  it('on a real run, Nova says it cannot answer yet instead of giving a practice answer', () => {
    for (const q of [
      'How long will our money last?',
      'Can we afford to hire two engineers?',
      'What changed?',
    ]) {
      const a = answerFor(q, real);
      expect(a.headline, q).toBe('I can’t answer questions about your numbers yet.');
      expect(a.tiles, q).toBeUndefined();
      expect(JSON.stringify(a), q).not.toMatch(MONEY);
    }
  });

  it('with no run at all, the same', () => {
    expect(answerFor('How long will our money last?', null).headline).toBe(
      'I can’t answer questions about your numbers yet.',
    );
  });

  it('the practice run keeps its demo answers', () => {
    expect(answerFor('How long will our money last?', practiceRun).headline).not.toBe(
      'I can’t answer questions about your numbers yet.',
    );
  });
});
