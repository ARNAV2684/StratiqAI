import { describe, it, expect } from 'vitest';
import { signStripeDataPayload, verifyStripeDataSignature } from './webhook-signature';

const secret = 'whsec_test_data_x';
const body = JSON.stringify({ id: 'evt_1', type: 'customer.subscription.updated' });
const now = 1_800_000_000;

describe('stripe-data webhook signature', () => {
  it('accepts a payload signed with the data secret', () => {
    expect(verifyStripeDataSignature(secret, body, signStripeDataPayload(secret, body, now), now)).toEqual({
      ok: true,
    });
  });
  it('rejects a payload signed with another secret (for example the billing endpoint’s)', () => {
    const other = signStripeDataPayload('whsec_test_billing', body, now);
    expect(verifyStripeDataSignature(secret, body, other, now).ok).toBe(false);
  });
  it('rejects a changed body, an old timestamp, a missing header and a missing secret', () => {
    const sig = signStripeDataPayload(secret, body, now);
    expect(verifyStripeDataSignature(secret, body + ' ', sig, now).ok).toBe(false);
    expect(verifyStripeDataSignature(secret, body, sig, now + 301).ok).toBe(false);
    expect(verifyStripeDataSignature(secret, body, null, now).ok).toBe(false);
    expect(verifyStripeDataSignature(undefined, body, sig, now).ok).toBe(false);
    expect(verifyStripeDataSignature(secret, body, 'garbage', now).ok).toBe(false);
  });
  it('accepts any of several v1 signatures, as Stripe sends while a secret is rolled (ST5)', () => {
    const old = signStripeDataPayload('whsec_test_old', body, now).split(',')[1];
    const current = signStripeDataPayload(secret, body, now).split(',')[1];
    expect(verifyStripeDataSignature(secret, body, `t=${now},${old},${current}`, now).ok).toBe(true);
    expect(verifyStripeDataSignature(secret, body, `t=${now},${current},${old}`, now).ok).toBe(true);
    expect(verifyStripeDataSignature(secret, body, `t=${now},${old}`, now).ok).toBe(false);
  });
});
