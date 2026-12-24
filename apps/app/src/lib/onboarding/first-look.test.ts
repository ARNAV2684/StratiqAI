// The first look on a real-shaped run: every figure must be the run's own. Cash today is the practice
// company's $736,461 (its "Cash today" tile is the end of October); MRR is checked against the tile, which
// is saved apart from the rows.
import { cents } from '@stratiq/ui/nova';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { emptyFacts } from '@/lib/run/company-run';
import { firstLookView } from './first-look';

const real: SavedRun = {
  ...practiceRun,
  meta: { ...practiceRun.meta, is_mock: false },
  facts: emptyFacts(),
};
const without = (...metrics: string[]): SavedRun => ({
  ...real,
  results: real.results.filter((r) => !metrics.some((m) => r.metric.startsWith(m))),
});
const figure = (run: SavedRun, label: string, stripe = true) =>
  firstLookView(run, stripe).figures.find((f) => f.label.startsWith(label));
const { tiles } = practiceRun.facts;

describe('the first look', () => {
  it('shows the run’s own cash and MRR, and a sentence about how long the money lasts', () => {
    const view = firstLookView(real, true);
    expect(view.headline).toBe('Your money lasts 12 months if past growth continues (until October 2027).');
    expect(view.headline).not.toContain('—');
    expect(figure(real, 'Cash today')?.value).toBe('$736,461');
    expect(figure(real, 'MRR')?.value).toBe(cents(tiles.mrr!.value));
  });

  it('carries the run’s own track record', () => {
    const { record } = firstLookView(real, true);
    const saved = (metric: string) =>
      real.results.find((r) => r.metric === metric && r.period === 'as-of')?.value ?? null;
    expect(record.calls).toBe(saved('track_record_calls'));
    expect(record.hits).toBe(saved('track_record_hits'));
  });

  it('says MRR isn’t connected when Stripe was skipped, and still shows the rest', () => {
    expect(figure(real, 'MRR', false)).toMatchObject({ value: 'Not connected' });
    expect(figure(without('mrr'), 'Cash today', false)?.value).toBe('$736,461');
  });

  it('never makes a figure up: missing ones say so', () => {
    const view = firstLookView(
      without('projected_', 'cash_flow_positive', 'available_cash', 'net_cash_burn', 'mrr'),
      true,
    );
    expect(view.headline).toBe('Your first numbers are ready.');
    for (const label of ['Cash today', 'Net burn', 'MRR'])
      expect(view.figures.find((f) => f.label === label)).toMatchObject({ value: '—' });
  });
});
