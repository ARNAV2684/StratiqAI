// S9 follow-up · S10's saved figures on screen (Arnav, 2 Dec 2026: the seams "Saved figures on screen" and
// "Practice tour unchanged"). The danger line is the engine's saved `runway_danger_cash`, on a real run too, and
// hides when there isn't one; MRR growth is a tile beside MRR. Expected values are written out by hand: the
// answer key's `runway_danger_cash` is 22564713 (3 × the 6-month average Net Cash Burn of 7,521,571).
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import type { EngineReadSource, EngineRunInfo, SavedResult } from '@stratiq/db/engine-runs';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { companyRun } from '@/lib/run/company-run';
import { CommandCenter } from './command/command-center';
import { CashForecast } from './forecast/cash-forecast';
import { Revenue } from './revenue/revenue';

vi.mock('next/navigation', () => ({
  usePathname: () => '/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const COMPANY = { id: 'c-acme', name: 'Acme, Inc.', isTest: false };
const INFO: EngineRunInfo = {
  id: 'run-7',
  companyId: COMPANY.id,
  createdAt: '2026-11-30T02:05:00Z',
  trigger: 'nightly',
  status: 'succeeded',
  asOf: '2026-11-19',
  dataVersion: '',
  rulesVersion: '1',
  assumptionsVersion: '1',
  inputHash: null,
  resultCount: 0,
};

/** A real company's run: the practice company's saved rows, with the danger row as given ('none': not saved). */
async function realRun(danger: number | null | 'none'): Promise<SavedRun> {
  const rows: SavedResult[] = practiceRun.results
    .filter((r) => danger !== 'none' || r.metric !== 'runway_danger_cash')
    .map((r) =>
      r.metric === 'runway_danger_cash' && danger !== 'none'
        ? { ...r, label: r.label ?? '', value: danger, unit: danger === null ? 'unavailable' : 'cents' }
        : { ...r, label: r.label ?? '' },
    );
  const source = {
    latestRun: async () => INFO,
    results: async () => rows,
  } as unknown as EngineReadSource;
  const got = await companyRun(source, COMPANY);
  if (got.state !== 'ready') throw new Error('expected a run');
  return got.run;
}

const text = (run: SavedRun, node: ReactNode) =>
  renderToString(<RunProvider run={run}>{node}</RunProvider>)
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

describe('the danger line (S9.6.6)', () => {
  it('a real run reads its saved amount', async () => {
    expect((await realRun(22564713)).facts.runway_danger_cents).toBe(22564713);
  });

  it('not burning cash (saved as unavailable): no line', async () => {
    expect((await realRun(null)).facts.runway_danger_cents).toBeNull();
  });

  it('Home’s chart key and Cash Forecast follow the saved amount', async () => {
    const withLine = await realRun(22564713);
    const without = await realRun(null);
    expect(text(withLine, <CommandCenter />)).toContain('3 months of runway');
    expect(text(without, <CommandCenter />)).not.toContain('3 months of runway');
    // Not burning cash: no line, and no "arrives later" note (it never will).
    expect(text(withLine, <CashForecast />)).not.toContain('arrives once your numbers save');
    expect(text(without, <CashForecast />)).not.toContain('arrives once your numbers save');
  });

  it('a run saved before the figure existed: no line, and the "not ready" note', async () => {
    const older = await realRun('none');
    expect(older.facts.runway_danger_cents).toBeNull();
    expect(text(older, <CashForecast />)).toContain('arrives once your numbers save the cash it stands for');
  });
});

describe('MRR growth (Arnav: "A tile beside MRR")', () => {
  it('Revenue shows the tile with the saved figure, and no "not saved yet" note', () => {
    const t = text(practiceRun, <Revenue />);
    expect(t).toContain('MRR growth');
    expect(t).toContain('October 2026, on the month before');
    // The figure is marked as a number, so Hide numbers blurs it: October 2026's saved growth is 0 bp.
    const html = renderToString(
      <RunProvider run={practiceRun}>
        <Revenue />
      </RunProvider>,
    );
    expect(html).toMatch(/MRR growth<\/div><div class="num[^"]*">(?:(?!<\/div>).)*0\.0%/);
    expect(t).not.toContain('isn’t saved with your numbers yet');
  });
});

describe('MRR compared with last month or any month (Arnav, 8 Dec 2026)', () => {
  it('a real company sees it, with last month picked and every earlier month to choose; never "Not ready yet"', async () => {
    const t = text(await realRun(null), <Revenue />);
    expect(t).not.toContain('MRR against last month');
    expect(t).toContain('MRR compared');
    expect(t).toContain('Last month (September 2026)');
    expect(t).toContain('October 2025');
    // $20,800 in both months (the answer key).
    expect(t).toContain('No change since September 2026');
  });
});

describe('the practice tour is unchanged', () => {
  it('its danger line is the same amount as before, now read from the saved figure', () => {
    expect(practiceRun.facts.runway_danger_cents).toBe(22564713);
  });
});
