import { describe, expect, it } from 'vitest';
import { STRIPE_SAMPLE_STATES, stripeSampleView } from './samples';
import {
  readingLine,
  STALE_AFTER_MS,
  stripeConnectResultLine,
  stripeStatusView,
  syncedAtLabel,
} from './status';

const NOW = Date.parse('2026-11-27T10:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const connected = (lastMsAgo: number | null = 3600_000) => ({
  status: 'connected',
  last_synced_at: lastMsAgo === null ? null : ago(lastMsAgo),
  disconnected_at: null,
});
const run = (over: Record<string, unknown> = {}) => ({
  kind: 'nightly',
  status: 'succeeded',
  counts: { events: 0 },
  started_at: ago(3600_000),
  finished_at: ago(3500_000),
  error: null,
  ...over,
});

describe('the Stripe row on the Connections page (S6.5)', () => {
  it('not connected, or still pending', () => {
    for (const c of [null, { ...connected(), status: 'pending' }])
      expect(stripeStatusView(c, null, NOW)).toMatchObject({
        state: 'not-connected',
        chip: { label: 'Not connected', tone: 'mute' },
        canConnect: true,
        canRefresh: false,
        canDisconnect: false,
      });
  });

  it('a connection Stripe stopped (app uninstalled or approval expired) offers Reconnect, not Refresh', () => {
    expect(stripeStatusView({ ...connected(), status: 'error' }, run(), NOW)).toMatchObject({
      state: 'out-of-date',
      canConnect: true,
      canRefresh: false,
      canDisconnect: true,
    });
  });

  it('says in plain words what came back from Stripe’s page, and nothing for anything else', () => {
    expect(stripeConnectResultLine('connected')).toBe('Stripe is connected. Reading your revenue now.');
    expect(stripeConnectResultLine('cancelled')).toContain('cancelled');
    expect(stripeConnectResultLine('<script>')).toBeNull();
    expect(stripeConnectResultLine(undefined)).toBeNull();
  });

  it('connected: green, Refresh now and Disconnect, and what the last sync did', () => {
    expect(stripeStatusView(connected(), run(), NOW)).toMatchObject({
      state: 'connected',
      chip: { label: 'Connected', tone: 'gain' },
      note: 'Last sync: no changes in Stripe.',
      canRefresh: true,
      canDisconnect: true,
    });
    expect(
      stripeStatusView(
        connected(),
        run({ kind: 'first_load', counts: { customer: 12, invoice: 12, payouts_linked: 0 } }),
        NOW,
      ).note,
    ).toBe('First load finished: 24 records read.');
  });

  it('while the first load runs: what is read so far, and no Refresh now (Arnav, 27 Nov)', () => {
    const view = stripeStatusView(
      connected(null),
      run({
        kind: 'first_load',
        status: 'running',
        counts: { customer: 212, subscription: 240, invoice: 788 },
      }),
      NOW,
    );
    expect(view).toMatchObject({ state: 'reading', chip: { label: 'Reading' }, canRefresh: false });
    expect(view.progress).toBe('Reading invoices… 1,240 so far');
  });

  it('a refresh in progress', () => {
    expect(stripeStatusView(connected(), run({ kind: 'refresh', status: 'running' }), NOW)).toMatchObject({
      state: 'refreshing',
      canRefresh: false,
    });
  });

  it('a failed sync, a broken connection or a missed night: "May be out of date", keeps the last good data', () => {
    const failed = stripeStatusView(connected(), run({ status: 'failed', error: 'x' }), NOW);
    expect(failed).toMatchObject({
      state: 'out-of-date',
      chip: { label: 'May be out of date', tone: 'warn' },
      canRefresh: true,
    });
    expect(failed.note).toMatch(/last sync didn’t finish.*last good data/);
    expect(stripeStatusView({ ...connected(), status: 'error' }, run(), NOW).state).toBe('out-of-date');
    expect(stripeStatusView(connected(STALE_AFTER_MS + 60_000), run(), NOW).note).toMatch(/more than a day/);
    expect(stripeStatusView(connected(STALE_AFTER_MS - 60_000), run(), NOW).state).toBe('connected');
  });

  it('disconnected: grey, data kept, no buttons', () => {
    expect(stripeStatusView({ ...connected(), status: 'disconnected' }, run(), NOW)).toMatchObject({
      state: 'disconnected',
      canRefresh: false,
      canDisconnect: false,
    });
  });

  it('the reading line and the time, in the company’s timezone', () => {
    expect(readingLine({})).toBe('Reading customers…');
    expect(readingLine({ customer: 3 })).toBe('Reading customers… 3 so far');
    expect(syncedAtLabel('2026-11-27T09:45:00Z', 'America/Los_Angeles')).toBe('27 Nov 2026, 1:45 am PST');
    expect(syncedAtLabel(null, 'UTC')).toBe('Not yet');
  });

  it('every sample state for the practice tour comes out as the state it names', () => {
    for (const state of STRIPE_SAMPLE_STATES) expect(stripeSampleView(state).state).toBe(state);
  });
});
