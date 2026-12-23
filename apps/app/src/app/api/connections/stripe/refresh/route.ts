import { getSession } from '@/lib/auth/session';
import { refreshNow } from '@/lib/connections/refresh-now';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * `POST /api/connections/stripe/refresh` · "Refresh now" for the signed-in person's company (S6.3.3).
 * Any member of the company may ask; the limit is per company (`lib/stripe-data/refresh.ts`). The
 * Connections page's button (chunk E) calls it. Answers 202 when a sync started, 409 when Stripe isn't
 * connected, 429 with a plain-English message when it's too soon.
 */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ started: false, message: 'Sign in first.' }, { status: 401 });
  const companyId = session.membership?.company_id;
  if (!companyId)
    return Response.json({ started: false, message: 'No company to refresh.' }, { status: 403 });

  const result = await refreshNow(createAdminClient({ userId: session.user.id }), companyId, 'stripe');
  return Response.json(result.body, { status: result.status });
}
