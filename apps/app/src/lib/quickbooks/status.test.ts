import { describe, expect, it } from 'vitest';
import { QUICKBOOKS_SAMPLE_EXTRAS, QUICKBOOKS_SAMPLE_STATES, quickBooksSampleView } from './samples';
import {
  APPROVAL_WARNING_MS,
  connectResultLine,
  matchLine,
  quickBooksStatusView,
  readingLine,
  STALE_AFTER_MS,
} from './status';

const NOW = Date.parse('2026-11-29T10:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const connected = (over: Record<string, unknown> = {}) => ({
  status: 'connected',
  last_synced_at: ago(3600_000),
  disconnected_at: null,
  refresh_token_expires_at: new Date(NOW + 90 * 24 * 3600_000).toISOString(),
  ...over,
});
const run = (over: Record<string, unknown> = {}) => ({
  kind: 'nightly',
  status: 'succeeded',
  counts: { ledger_lines: 142, tie_out_checks: 8, tie_out_gaps: 0 },
  started_at: ago(3600_000),
  finished_at: ago(3500_000),
  error: null,
  ...over,
});

describe('the QuickBooks row on the Connections page (S7.6.1)', () => {
  it('not connected: Intuit’s button, nothing else', () => {
    for (const c of [null, connected({ status: 'pending' })])
      expect(quickBooksStatusView(c, null, NOW)).toMatchObject({
        state: 'not-connected',
        chip: { label: 'Not connected', tone: 'mute' },
        canConnect: true,
        canRefresh: false,
        canDisconnect: false,
      });
  });

  it('connected: the button is hidden; Refresh now and Disconnect show; the line counts and checks', () => {
    expect(quickBooksStatusView(connected(), run(), NOW)).toMatchObject({
      state: 'connected',
      chip: { label: 'Connected', tone: 'gain' },
      canConnect: false,
      canRefresh: true,
      canDisconnect: true,
      note: 'Last sync: 142 ledger lines read from QuickBooks · matches QuickBooks’ own reports.',
    });
    expect(quickBooksStatusView(connected(), run({ kind: 'first_load' }), NOW).note).toBe(
      'First load finished: 142 ledger lines read from QuickBooks · matches QuickBooks’ own reports.',
    );
  });

  it('a month that doesn’t match QuickBooks is named', () => {
    const counts = {
      ledger_lines: 933,
      tie_out_checks: 175,
      tie_out_gaps: 3,
      'tie_out_gaps:2025-09': 2,
      'tie_out_gaps:2026-01': 1,
    };
    expect(quickBooksStatusView(connected(), run({ counts }), NOW).note).toBe(
      'Last sync: 933 ledger lines read from QuickBooks. Sep 2025 and Jan 2026 don’t match QuickBooks’ own reports. Treat those months as unconfirmed while we look into it.',
    );
    expect(matchLine({ tie_out_checks: 6, tie_out_gaps: 1, 'tie_out_gaps:2025-09': 1 })).toBe(
      'Sep 2025 doesn’t match QuickBooks’ own reports. Treat that month as unconfirmed while we look into it.',
    );
  });

  it('a sync from before the match check still reads sensibly', () => {
    expect(quickBooksStatusView(connected(), run({ counts: { months_written: 1 } }), NOW).note).toBe(
      'Last sync.',
    );
    expect(matchLine({ months_written: 1 })).toBeNull();
  });

  it('reading: the first load counts records, not settings or reports', () => {
    const view = quickBooksStatusView(
      connected({ last_synced_at: null }),
      run({
        kind: 'first_load',
        status: 'running',
        counts: { settings: 2, Account: 90, Customer: 29, 'report:GeneralLedger': 1 },
      }),
      NOW,
    );
    expect(view).toMatchObject({
      state: 'reading',
      canConnect: false,
      canRefresh: false,
      canDisconnect: true,
    });
    expect(view.progress).toBe('Reading QuickBooks… 119 records so far');
    expect(readingLine({})).toBe('Reading QuickBooks…');
  });

  it('refreshing, failed, stale', () => {
    expect(quickBooksStatusView(connected(), run({ kind: 'refresh', status: 'running' }), NOW).state).toBe(
      'refreshing',
    );
    expect(quickBooksStatusView(connected(), run({ status: 'failed' }), NOW)).toMatchObject({
      state: 'out-of-date',
      canRefresh: true,
    });
    expect(
      quickBooksStatusView(connected({ last_synced_at: ago(STALE_AFTER_MS + 1) }), run(), NOW).state,
    ).toBe('out-of-date');
  });

  it('Intuit refused our tokens: reconnect with Intuit’s button; the old data stays', () => {
    expect(quickBooksStatusView(connected({ status: 'error' }), run(), NOW)).toMatchObject({
      state: 'needs-reconnect',
      chip: { tone: 'warn' },
      canConnect: true,
      canRefresh: false,
      canDisconnect: true,
    });
  });

  it('disconnected: the button comes back', () => {
    expect(
      quickBooksStatusView(connected({ status: 'disconnected', disconnected_at: ago(1000) }), null, NOW),
    ).toMatchObject({ state: 'disconnected', canConnect: true, canRefresh: false, canDisconnect: false });
  });

  it('warns 14 days before Intuit’s approval runs out', () => {
    const soon = connected({
      refresh_token_expires_at: new Date(NOW + APPROVAL_WARNING_MS - 1).toISOString(),
    });
    expect(quickBooksStatusView(soon, run(), NOW).note).toContain(
      'Intuit’s approval to read your books runs out on 13 Dec 2026.',
    );
    expect(quickBooksStatusView(connected(), run(), NOW).note).not.toContain('approval');
  });

  it('what Intuit’s page sent back, in plain words', () => {
    expect(connectResultLine('cancelled')).toBe('You cancelled on Intuit’s page. Nothing was connected.');
    expect(connectResultLine('wrong-company')).toContain('another company');
    expect(connectResultLine(undefined)).toBeNull();
    expect(connectResultLine('<script>')).toBeNull();
  });

  it('every practice-tour sample goes through the same rules', () => {
    for (const state of QUICKBOOKS_SAMPLE_STATES) expect(quickBooksSampleView(state).state).toBe(state);
    for (const extra of QUICKBOOKS_SAMPLE_EXTRAS)
      expect(quickBooksSampleView(extra).note).toContain('Sep 2025');
  });
});
