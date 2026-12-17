import { findQuickBooksConnectionsByRealmHash } from '@stratiq/db/connectors';
import { inngest, QUICKBOOKS_CHANGED_EVENT } from '@stratiq/jobs';
import { env } from '@/env';
import { handleQuickBooksWebhook } from '@/lib/quickbooks/webhook';
import { createAdminClient } from '@/lib/supabase/admin';

/** `POST /api/webhooks/quickbooks` · Intuit's change notifications (S7.3.2). What happens: `lib/quickbooks/webhook.ts`. */
export async function POST(request: Request) {
  const db = createAdminClient();
  const result = await handleQuickBooksWebhook(
    await request.text(),
    request.headers.get('intuit-signature'),
    {
      verifierTokens: [env().INTUIT_WEBHOOK_VERIFIER_TOKEN, env().INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN],
      companiesForRealm: async (hash) =>
        (await findQuickBooksConnectionsByRealmHash(db, hash)).map((c) => c.company_id),
      changed: async (companyId) => {
        await inngest.send({ name: QUICKBOOKS_CHANGED_EVENT, data: { companyId } });
      },
    },
  );
  return Response.json(result.body, { status: result.status });
}
