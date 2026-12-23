import 'server-only';
import type { MembershipWithCompany } from '@stratiq/db';
import type { Session } from '@/lib/auth/session';
import { isOnboardingComplete } from './complete';
import { connectOutcome, connectPage, type ConnectSource } from './connect-outcome';
import { canEditOnboarding, getProgress, saveProgress } from './progress';

/** Where a connect result shows, as a path: `/onboarding/stripe?stripe=cancelled`. */
export function connectResultPath(
  membership: MembershipWithCompany | null | undefined,
  source: ConnectSource,
  result: string,
): string {
  const onboarded = !membership || isOnboardingComplete(membership.company);
  return `${connectPage(source, onboarded)}?${source}=${result}`;
}

/** Saves what came back from Intuit or Stripe on the onboarding step, while onboarding is open. */
export async function saveConnectOutcome(
  session: Session,
  source: ConnectSource,
  result: string,
): Promise<void> {
  const { membership } = session;
  if (!membership || isOnboardingComplete(membership.company)) return;
  const member = { ...session, membership };
  // Anyone signed in can open the return address, so the role is checked here too.
  if (!canEditOnboarding(member)) return;
  const change = connectOutcome(
    await getProgress(membership.company_id),
    source,
    result,
    new Date().toISOString(),
  );
  if (change) await saveProgress(member, change);
}
