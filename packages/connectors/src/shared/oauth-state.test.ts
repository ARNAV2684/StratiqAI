import { describe, expect, it } from 'vitest';
import { createOAuthState, verifyOAuthState } from './oauth-state';
import { fakeClock } from '../testing/stub-fetch';

const secret = 'state-secret-for-tests-only';
const base = { secret, provider: 'stripe' as const, companyId: 'co_1', userId: 'user_1' };

describe('OAuth state (CSRF protection)', () => {
  it('round-trips the company, user and nonce', () => {
    const clock = fakeClock(1_000_000);
    const state = createOAuthState({ ...base, clock, nonce: 'n1' });
    const result = verifyOAuthState({ secret, state, provider: 'stripe', clock });
    expect(result).toEqual({
      ok: true,
      payload: { provider: 'stripe', companyId: 'co_1', userId: 'user_1', nonce: 'n1', exp: 1_000 + 600 },
    });
  });

  it('uses a fresh random nonce each time', () => {
    const clock = fakeClock(0);
    expect(createOAuthState({ ...base, clock })).not.toBe(createOAuthState({ ...base, clock }));
  });

  it('refuses a state that has expired', () => {
    const clock = fakeClock(0);
    const state = createOAuthState({ ...base, clock, ttlSeconds: 60 });
    clock.advance(61_000);
    expect(verifyOAuthState({ secret, state, provider: 'stripe', clock })).toEqual({
      ok: false,
      reason: 'state has expired',
    });
  });

  it('refuses a tampered payload, a wrong secret and a missing or malformed value', () => {
    const clock = fakeClock(0);
    const state = createOAuthState({ ...base, clock });
    const [body, mac] = state.split('.');
    const forged = Buffer.from(
      JSON.stringify({ provider: 'stripe', companyId: 'co_other', userId: 'user_1', nonce: 'x', exp: 9e9 }),
    ).toString('base64url');
    expect(verifyOAuthState({ secret, state: `${forged}.${mac}`, provider: 'stripe', clock }).ok).toBe(false);
    expect(verifyOAuthState({ secret: 'another-secret-entirely', state, provider: 'stripe', clock }).ok).toBe(
      false,
    );
    expect(verifyOAuthState({ secret, state: null, provider: 'stripe', clock }).ok).toBe(false);
    expect(verifyOAuthState({ secret, state: body, provider: 'stripe', clock }).ok).toBe(false);
    expect(verifyOAuthState({ secret, state: 'a.b.c', provider: 'stripe', clock }).ok).toBe(false);
  });

  it('refuses a state issued for the other connector', () => {
    const clock = fakeClock(0);
    const state = createOAuthState({ ...base, clock });
    expect(verifyOAuthState({ secret, state, provider: 'quickbooks', clock })).toEqual({
      ok: false,
      reason: 'state was issued for another provider',
    });
  });

  it('refuses a short signing secret', () => {
    expect(() => createOAuthState({ ...base, secret: 'short', clock: fakeClock(0) })).toThrow(/too short/);
  });
});
