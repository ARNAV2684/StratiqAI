import { getSession } from '@/lib/auth/session';
import { loadQuickBooksStatus } from '@/lib/quickbooks/load';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * `GET /api/connections/quickbooks/status` · the signed-in person's company's QuickBooks status
 * (S7.6.1), for the Connections page while a sync runs. Status words and counts only: no amounts, no
 * company (realm) ID.
 */
export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const companyId = session.membership?.company_id;
  if (!companyId) return Response.json({ error: 'No company.' }, { status: 403 });
  const status = await loadQuickBooksStatus(createAdminClient({ userId: session.user.id }), companyId);
  return Response.json(status, { headers: { 'cache-control': 'no-store' } });
}
