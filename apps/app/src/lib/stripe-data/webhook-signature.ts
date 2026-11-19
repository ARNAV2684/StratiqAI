import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Stripe webhook signatures for the **data** endpoint (`/api/webhooks/stripe-data`): events about a
 * client's own Stripe account. Billing has its own copy on purpose: the two Stripes share no code (L7).
 *
 * This lives in the app while `packages/connectors` is parked (stabilization ST5). When S6 merges the
 * connectors back, the route can import the connectors' copy again and this file goes.
 *
 * Stripe signs `${timestamp}.${rawBody}` with HMAC-SHA256 and sends `t=…,v1=…` in `Stripe-Signature`.
 */
export type SignatureResult = { ok: true } | { ok: false; reason: string };

const FIVE_MINUTES = 300;

export function signStripeDataPayload(secret: string, rawBody: string, timestamp: number): string {
  const v1 = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  return `t=${timestamp},v1=${v1}`;
}

export function verifyStripeDataSignature(
  secret: string | undefined,
  rawBody: string,
  header: string | null,
  nowSeconds: number,
  toleranceSeconds = FIVE_MINUTES,
): SignatureResult {
  if (!secret) return { ok: false, reason: 'stripe-data webhook secret is not set' };
  if (!header) return { ok: false, reason: 'missing Stripe-Signature header' };
  // While a signing secret is being rolled, Stripe sends one v1 value per secret, so every v1 is
  // kept (stabilization ST5) and the event passes when any of them matches.
  let t = Number.NaN;
  const v1s: string[] = [];
  for (const part of header.split(',')) {
    const i = part.indexOf('=');
    const key = part.slice(0, i).trim();
    const value = part.slice(i + 1).trim();
    if (key === 't') t = Number(value);
    else if (key === 'v1' && value) v1s.push(value);
  }
  if (!Number.isFinite(t) || v1s.length === 0)
    return { ok: false, reason: 'malformed Stripe-Signature header' };
  if (Math.abs(nowSeconds - t) > toleranceSeconds)
    return { ok: false, reason: 'timestamp outside tolerance' };
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  const matches = v1s.some((v1) => {
    const given = Buffer.from(v1, 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  if (!matches) return { ok: false, reason: 'signature does not match' };
  return { ok: true };
}
