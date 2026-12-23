import { describe, expect, it } from 'vitest';
import { connectOutcome, connectPage } from './connect-outcome';

const at = '2026-12-23T09:00:00Z';
const fresh = { quickbooks_status: 'pending', stripe_status: 'pending', first_sync_status: 'pending' };

describe('coming back from Intuit or Stripe during onboarding', () => {
  it('a connection is saved and the first load counts as started', () => {
    expect(connectOutcome(fresh, 'quickbooks', 'connected', at)).toEqual({
      quickbooks_status: 'connected',
      quickbooks_at: at,
      first_sync_status: 'running',
      first_sync_started_at: at,
      first_sync_finished_at: null,
    });
    expect(connectOutcome(fresh, 'stripe', 'connected', at)).toMatchObject({ stripe_status: 'connected' });
  });

  it('cancelling or a refusal is saved, and starts nothing', () => {
    expect(connectOutcome(fresh, 'quickbooks', 'cancelled', at)).toEqual({
      quickbooks_status: 'cancelled',
      quickbooks_at: at,
    });
    expect(connectOutcome(fresh, 'stripe', 'failed', at)).toEqual({ stripe_status: 'failed', stripe_at: at });
  });

  it('stopping a second try keeps the connection that works', () => {
    const connected = { ...fresh, quickbooks_status: 'connected', first_sync_status: 'running' };
    expect(connectOutcome(connected, 'quickbooks', 'cancelled', at)).toBeNull();
    expect(connectOutcome(connected, 'stripe', 'cancelled', at)).not.toBeNull();
  });

  it('never restarts a first load that has finished', () => {
    const done = { ...fresh, first_sync_status: 'done' };
    expect(connectOutcome(done, 'stripe', 'connected', at)).toEqual({
      stripe_status: 'connected',
      stripe_at: at,
    });
  });

  it('saves nothing for problems that are not the person’s answer', () => {
    for (const result of ['invalid-state', 'wrong-company', 'signed-out', 'not-allowed', 'not-set-up'])
      expect(connectOutcome(fresh, 'quickbooks', result, at)).toBeNull();
  });

  it('returns to the step until onboarding is finished, then to Connections', () => {
    expect(connectPage('quickbooks', false)).toBe('/onboarding/quickbooks');
    expect(connectPage('stripe', false)).toBe('/onboarding/stripe');
    expect(connectPage('stripe', true)).toBe('/connections');
  });
});
