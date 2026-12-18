import { describe, expect, it } from 'vitest';
import { assessQuickBooksLive, liveCheckText, type LiveCheckInput, type LiveSyncRun } from './live-check';

const now = new Date('2026-12-20T12:00:00Z');
const firstLoad: LiveSyncRun = {
  kind: 'first_load',
  status: 'succeeded',
  started_at: '2026-12-20T10:00:00Z',
  finished_at: '2026-12-20T10:05:00Z',
  counts: {
    months_written: 25,
    tie_out_checks: 200,
    tie_out_gaps: 0,
    cleaning_problems: 0,
    intuit_calls: 140,
  },
  error: null,
};
const healthy: LiveCheckInput = {
  now,
  connection: {
    status: 'connected',
    environment: 'production',
    connected_at: '2026-12-20T09:59:00Z',
    last_synced_at: '2026-12-20T10:05:00Z',
    refresh_token_expires_at: '2027-03-30T00:00:00Z',
    external_account_hash: 'a'.repeat(64),
  },
  syncRuns: [firstLoad],
  coverage: { covered_from: '2024-12-01', data_as_of: '2026-12-19' },
  latestEngineRun: { status: 'succeeded', created_at: '2026-12-20T10:06:00Z' },
};
const byName = (input: LiveCheckInput) =>
  Object.fromEntries(assessQuickBooksLive(input).map((c) => [c.name, c]));

describe('the live QuickBooks check (QB-D)', () => {
  it('a real company after a clean first load passes every check', () => {
    const checks = assessQuickBooksLive(healthy);
    expect(checks.filter((c) => c.status !== 'pass')).toEqual([]);
    expect(byName(healthy)['First load']?.detail).toContain('25 months');
    expect(liveCheckText('Acme', checks).trimEnd().endsWith('PASS')).toBe(true);
  });

  it('a practice company fails "A real company"', () => {
    const input = { ...healthy, connection: { ...healthy.connection!, environment: 'sandbox' } };
    expect(byName(input)['A real company']?.status).toBe('fail');
  });

  it('no connection is one failing line', () => {
    const checks = assessQuickBooksLive({ ...healthy, connection: null });
    expect(checks).toHaveLength(1);
    expect(liveCheckText('Acme', checks)).toMatch(/FAIL$/);
  });

  it('a gap with QuickBooks or an unreadable record fails', () => {
    const run = {
      ...firstLoad,
      counts: { ...(firstLoad.counts as object), tie_out_gaps: 2, cleaning_problems: 1 },
    };
    const checks = byName({ ...healthy, syncRuns: [run] });
    expect(checks['Matches QuickBooks']?.status).toBe('fail');
    expect(checks['Matches QuickBooks']?.detail).toContain('2 of 200');
    expect(checks['Every record read']?.status).toBe('fail');
  });

  it('judges the newest finished sync, and a running first load is a warning', () => {
    const failed: LiveSyncRun = {
      ...firstLoad,
      kind: 'refresh',
      status: 'failed',
      started_at: '2026-12-20T11:00:00Z',
      finished_at: '2026-12-20T11:01:00Z',
      error: 'Intuit said 401',
    };
    expect(byName({ ...healthy, syncRuns: [firstLoad, failed] })['Latest sync']?.detail).toContain('401');
    const running: LiveSyncRun = { ...firstLoad, status: 'running', finished_at: null };
    expect(byName({ ...healthy, syncRuns: [running] })['First load']?.status).toBe('warn');
  });

  it('an engine run older than the sync is a warning; none is a failure', () => {
    expect(
      byName({ ...healthy, latestEngineRun: { status: 'succeeded', created_at: '2026-12-19T00:00:00Z' } })[
        'Numbers recalculated'
      ]?.status,
    ).toBe('warn');
    expect(byName({ ...healthy, latestEngineRun: null })['Numbers recalculated']?.status).toBe('fail');
  });

  it('warns when the sign-in approval is close to expiring, fails when it has', () => {
    const at = (iso: string) =>
      byName({ ...healthy, connection: { ...healthy.connection!, refresh_token_expires_at: iso } });
    expect(at('2026-12-25T00:00:00Z')['Sign-in approval']?.status).toBe('warn');
    expect(at('2026-12-01T00:00:00Z')['Sign-in approval']?.status).toBe('fail');
  });

  it('adds up this month’s Intuit calls only, and warns near the allowance', () => {
    const lastMonth = { ...firstLoad, started_at: '2026-11-30T10:00:00Z', counts: { intuit_calls: 999 } };
    expect(
      byName({ ...healthy, syncRuns: [firstLoad, lastMonth] })['Intuit calls this month']?.detail,
    ).toMatch(/^140 for this company/);
    const heavy = { ...firstLoad, counts: { ...(firstLoad.counts as object), intuit_calls: 450_000 } };
    expect(byName({ ...healthy, syncRuns: [heavy] })['Intuit calls this month']?.status).toBe('warn');
  });

  it('shows a company switch found by the latest sync', () => {
    const run = {
      ...firstLoad,
      counts: { ...(firstLoad.counts as object), realm_switched: 1, raw_copies_retired: 9 },
    };
    expect(byName({ ...healthy, syncRuns: [run] })['Company switch']?.detail).toContain('9 old copies');
  });
});
