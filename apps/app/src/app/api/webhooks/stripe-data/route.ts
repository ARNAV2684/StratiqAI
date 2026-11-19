import { verifyStripeDataSignature } from '@/lib/stripe-data/webhook-signature';
import { env } from '@/env';

/**
 * Webhooks about a **client's own** Stripe account (the data we read for their numbers).
 * Signed with STRIPE_DATA_WEBHOOK_SECRET. StratiqAI's billing events never come here:
 * they go to /api/webhooks/billing and are signed with a different secret.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const check = verifyStripeDataSignature(
    env().STRIPE_DATA_WEBHOOK_SECRET,
    rawBody,
    request.headers.get('stripe-signature'),
    Math.floor(Date.now() / 1000),
  );
  if (!check.ok) return Response.json({ error: check.reason }, { status: 400 });

  let event: { id?: string; type?: string; account?: string };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: 'body is not JSON' }, { status: 400 });
  }
  // Handling arrives in S6.3.1. For now: acknowledge.
  return Response.json({
    received: true,
    route: 'stripe-data',
    id: event.id ?? null,
    type: event.type ?? null,
    account: event.account ?? null,
  });
}
