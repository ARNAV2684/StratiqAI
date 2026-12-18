import {
  createStripeDataClient,
  handleStripeDataEvent,
  loadStripeCredentials,
  systemClock,
  type FetchLike,
} from '@stratiq/connectors/stripe-data';
import {
  findStripeConnectionsByAccountHash,
  markStripeConnection,
  SupabaseEventLedger,
  SupabaseRawStore,
  VaultSecretStore,
} from '@stratiq/db/connectors';
import { inngest, STRIPE_CHANGED_EVENT, stripeAppAccess } from '@stratiq/jobs';
import { env } from '@/env';
import { createAdminClient } from '@/lib/supabase/admin';
import { handleStripeDataWebhook } from '@/lib/stripe-data/webhook';

/**
 * Webhooks about a **client's own** Stripe account (the data we read for their numbers, S6.3.1).
 * Signed with STRIPE_DATA_WEBHOOK_SECRET. StratiqAI's billing events never come here: they go to
 * /api/webhooks/billing and are signed with a different secret. What happens: `lib/stripe-data/webhook.ts`.
 */
export async function POST(request: Request) {
  const e = env();
  const db = createAdminClient();
  const rawStore = new SupabaseRawStore(db);
  const eventLedger = new SupabaseEventLedger(db);
  const secrets = new VaultSecretStore(db);
  const app = stripeAppAccess(db);

  const result = await handleStripeDataWebhook(
    await request.text(),
    request.headers.get('stripe-signature'),
    {
      secret: e.STRIPE_DATA_WEBHOOK_SECRET,
      nowSeconds: Math.floor(Date.now() / 1000),
      companiesForAccount: async (hash) =>
        (await findStripeConnectionsByAccountHash(db, hash)).map((c) => c.company_id),
      handleEvent: async (companyId, event) => {
        // With the connection's credentials, an invoice's extra lines are fetched (GET only).
        const credentials = await loadStripeCredentials({
          companyId,
          secrets,
          platformKey: e.STRIPE_PLATFORM_SECRET_KEY,
          app,
        }).catch(() => null);
        const client = credentials
          ? createStripeDataClient({ credentials, fetch: globalThis.fetch as unknown as FetchLike })
          : undefined;
        return handleStripeDataEvent(event, {
          companyId,
          rawStore,
          eventLedger,
          syncRunId: 'webhook',
          clock: systemClock,
          client,
          expectedAccountId:
            credentials && credentials.kind !== 'direct-key' ? credentials.accountId : undefined,
        });
      },
      changed: async (companyId) => {
        await inngest.send({ name: STRIPE_CHANGED_EVENT, data: { companyId } });
      },
      disconnected: (companyId) =>
        markStripeConnection(db, companyId, { status: 'disconnected', atIso: new Date().toISOString() }),
    },
  );
  return Response.json(result.body, { status: result.status });
}
