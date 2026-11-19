import { describe, it, expect } from 'vitest';
import { signBillingPayload, verifyBillingSignature } from './webhook-signature';

const secret = 'whsec_test_billing';
const body = JSON.stringify({ id: 'evt_1', type: 'invoice.paid' });
const now = 1_800_000_000;

describe('billing webhook signature', () => {
  it('accepts a payload signed with the billing secret', () => {
    expect(verifyBillingSignature(secret, body, signBillingPayload(secret, body, now), now)).toEqual({
      ok: true,
    });
  });
  it('rejects a payload signed with another secret (for example the data endpoint’s)', () => {
    const other = signBillingPayload('whsec_test_data', body, now);
    expect(verifyBillingSignature(secret, body, other, now).ok).toBe(false);
  });
  it('rejects a changed body, an old timestamp, a missing header and a missing secret', () => {
    const sig = signBillingPayload(secret, body, now);
    expect(verifyBillingSignature(secret, body + ' ', sig, now).ok).toBe(false);
    expect(verifyBillingSignature(secret, body, sig, now + 301).ok).toBe(false);
    expect(verifyBillingSignature(secret, body, null, now).ok).toBe(false);
    expect(verifyBillingSignature(undefined, body, sig, now).ok).toBe(false);
    expect(verifyBillingSignature(secret, body, 'garbage', now).ok).toBe(false);
  });
  it('accepts any of several v1 signatures, as Stripe sends while a secret is rolled (ST5)', () => {
    const old = signBillingPayload('whsec_test_old', body, now).split(',')[1];
    const current = signBillingPayload(secret, body, now).split(',')[1];
    expect(verifyBillingSignature(secret, body, `t=${now},${old},${current}`, now).ok).toBe(true);
    expect(verifyBillingSignature(secret, body, `t=${now},${current},${old}`, now).ok).toBe(true);
    expect(verifyBillingSignature(secret, body, `t=${now},${old}`, now).ok).toBe(false);
  });
});
