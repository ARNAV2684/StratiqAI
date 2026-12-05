// S9.4.3 · The "Data as of … · Last synced …" line on every page (Arnav, 30 Nov 2026: the seam
// "The 'data as of · last synced' line"). Expected lines are written out by hand.
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { dataAge } from './data-age';

const real: SavedRun = {
  ...practiceRun,
  meta: { ...practiceRun.meta, run_id: 'run-7', trigger: 'nightly', is_mock: false },
  company: { ...practiceRun.company, data_as_of: '2026-11-29', is_test_company: false },
  results: [],
};

describe('the data-age line', () => {
  it('the practice company says its numbers are sample company data, not when they synced', () => {
    expect(dataAge({ state: 'ready', run: practiceRun }, [], 'Asia/Kolkata')).toEqual({
      dataAsOf: 'Data as of Thu, 19 Nov 2026',
      lastSynced: 'Sample company data',
      line: 'Data as of Thu, 19 Nov 2026 · Sample company data',
      failedUpdate: null,
      notConnected: [],
    });
  });

  it('a connected company shows its data date and the newest sync, in its own time zone', () => {
    const age = dataAge(
      { state: 'ready', run: real },
      ['2026-11-29T20:10:00Z', null, '2026-11-30T02:05:00Z'],
      'Asia/Kolkata',
    );
    expect(age.line).toBe('Data as of Sun, 29 Nov 2026 · Last synced 30 Nov 2026, 7:35 am GMT+5:30');
  });

  it('a company still being read has no data date, and says when it last synced', () => {
    expect(dataAge({ state: 'reading' }, ['2026-11-27T09:45:00Z'], 'America/Los_Angeles').line).toBe(
      'Still reading your books · Last synced 27 Nov 2026, 1:45 am PST',
    );
  });

  it('a company that has never synced says so plainly', () => {
    expect(dataAge({ state: 'reading' }, [null, null], 'UTC').line).toBe(
      'Still reading your books · Not synced yet',
    );
  });

  // S9 piece F (Arnav, 1 Dec 2026, the seam "Failed update shows the note"): "Last good numbers + a note".
  it('a failed update newer than the numbers says when it failed and how old the numbers are', () => {
    const age = dataAge({ state: 'ready', run: real, failedAt: '2026-11-30T20:40:00Z' }, [], 'Asia/Kolkata');
    expect(age.failedUpdate).toBe('Your latest update didn’t finish (1 Dec). These numbers are from 29 Nov.');
  });

  it('a failed first load says the first update didn’t finish', () => {
    expect(dataAge({ state: 'reading', failedAt: '2026-12-01T03:00:00Z' }, [], 'UTC').failedUpdate).toBe(
      'Your first update didn’t finish (1 Dec). Nova tries again at the next sync.',
    );
  });

  it('no failed update, no note', () => {
    expect(dataAge({ state: 'ready', run: real }, [], 'UTC').failedUpdate).toBeNull();
  });

  it('lists the sources not connected, Stripe first', () => {
    expect(dataAge({ state: 'ready', run: real }, [], 'UTC', ['QuickBooks', 'Stripe']).notConnected).toEqual([
      'Stripe',
      'QuickBooks',
    ]);
  });
});
