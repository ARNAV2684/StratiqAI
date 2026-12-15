'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { env } from '@/env';
import { logEvent } from '@/lib/audit';
import { activeCompanyCookie, switchTarget } from '@/lib/auth/active-company';
import { APP_HOME } from '@/lib/auth/paths';
import { requireUser } from '@/lib/auth/session';
import { isOnboardingComplete } from '@/lib/onboarding/complete';

/**
 * Switch the company a person is working in (security sprint SEC2.B, ADR-0106). The company must be one of
 * the person's live memberships, read through row-level security; anything else is refused and logged.
 * The choice only selects among their own companies; it never grants access.
 */
export async function switchCompanyAction(formData: FormData): Promise<void> {
  const session = await requireUser();
  const requested = String(formData.get('companyId') ?? '');
  const target = switchTarget(session.memberships, requested);
  if (!target) {
    await logEvent('session.company_switch_refused', { actorId: session.user.id });
    redirect(APP_HOME);
  }
  (await cookies()).set(activeCompanyCookie(target.company_id, env().APP_URL.startsWith('https://')));
  await logEvent('session.company_switched', { actorId: session.user.id, companyId: target.company_id });
  redirect(isOnboardingComplete(target.company) ? APP_HOME : '/onboarding');
}
