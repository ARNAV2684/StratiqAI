import { getSession } from '@/lib/auth/session';
import { refreshNow } from '@/lib/connections/refresh-now';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * `POST /api/connections/quickbooks/refresh` · "Refresh now" for the signed-in person's company
 * (S7.3.4). Any member may ask; the limit is per company (`lib/quickbooks/refresh.ts`). Answers 202 when
 * a sync started, 409 when QuickBooks isn't connected, 429 with a plain-English message when it's too soon.
 */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ started: false, message: 'Sign in first.' }, { status: 401 });
  const companyId = session.membership?.company_id;
  if (!companyId)
    return Response.json({ started: false, message: 'No company to refresh.' }, { status: 403 });

  const result = await refreshNow(createAdminClient({ userId: session.user.id }), companyId, 'quickbooks');
  return Response.json(result.body, { status: result.status });
}
