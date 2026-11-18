import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Stripe webhook signatures for the **data** endpoint (`/api/webhooks/stripe-data`): events about a
 * client's own Stripe account. Billing has its own copy on purpose: the two Stripes share no code (L7).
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
  const parts = Object.fromEntries(
    header.split(',').map((p) => {
      const i = p.indexOf('=');
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isFinite(t) || !v1) return { ok: false, reason: 'malformed Stripe-Signature header' };
  if (Math.abs(nowSeconds - t) > toleranceSeconds)
    return { ok: false, reason: 'timestamp outside tolerance' };
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  const given = Buffer.from(v1, 'hex');
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return { ok: false, reason: 'signature does not match' };
  return { ok: true };
}
