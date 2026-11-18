import { verifyBillingSignature } from '@stratiq/billing';
import { env } from '@/env';

/**
 * Webhooks from StratiqAI's own **billing** Stripe account (our clients paying us).
 * Signed with STRIPE_BILLING_WEBHOOK_SECRET. Events from a client's Stripe never come here:
 * they go to /api/webhooks/stripe-data and are signed with a different secret.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const check = verifyBillingSignature(
    env().STRIPE_BILLING_WEBHOOK_SECRET,
    rawBody,
    request.headers.get('stripe-signature'),
    Math.floor(Date.now() / 1000),
  );
  if (!check.ok) return Response.json({ error: check.reason }, { status: 400 });

  let event: { id?: string; type?: string };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: 'body is not JSON' }, { status: 400 });
  }
  // Handling arrives in S4.3.4. For now: acknowledge.
  return Response.json({ received: true, route: 'billing', id: event.id ?? null, type: event.type ?? null });
}
