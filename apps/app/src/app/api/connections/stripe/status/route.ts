import { getSession } from '@/lib/auth/session';
import { loadStripeStatus } from '@/lib/stripe-data/load';
import { createClient } from '@/lib/supabase/server';

/**
 * `GET /api/connections/stripe/status` · the signed-in person's company's Stripe status (S6.5.1), for
 * the Connections page while a sync runs. Status words and counts only: no amounts, no account IDs.
 */
export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const companyId = session.membership?.company_id;
  if (!companyId) return Response.json({ error: 'No company.' }, { status: 403 });
  const status = await loadStripeStatus(await createClient(), companyId);
  return Response.json(status, { headers: { 'cache-control': 'no-store' } });
}
