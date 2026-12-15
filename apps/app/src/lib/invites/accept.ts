'use server';

import { redirect } from 'next/navigation';
import { logEvent } from '@/lib/audit';
import { APP_HOME } from '@/lib/auth/paths';
import { requireUser } from '@/lib/auth/session';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Accept every open invite to the signed-in person's own address (security sprint SEC2.E, ADR-0106). For a
 * login that already works in another company, such as a CFO invited by a client's owner. The invites were
 * created by each company's owner or admin; the person only says yes. Joining is done by the database
 * (`accept_invites_for`, server only), which reads the address from the login itself.
 */
export async function acceptInvitesAction(): Promise<void> {
  const session = await requireUser('/sign-in?next=/accept-invites');
  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  const { data: accepted, error } = await admin.rpc('accept_invites_for', { p_user_id: session.user.id });
  if (error) {
    console.error(`invites: accept_invites_for failed (${error.code ?? 'error'})`);
    redirect('/accept-invites?failed=1');
  }
  await logEvent('invites.accepted_by_existing_login', {
    actorId: session.user.id,
    details: { accepted: accepted ?? 0 },
  });
  redirect(APP_HOME);
}
