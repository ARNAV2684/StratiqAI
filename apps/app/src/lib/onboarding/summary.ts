/**
 * Where a company is on the way in, for the admin console's clients list (S3.4.4).
 *
 * S3 knows three stages from the company row. S4 adds the per-step progress
 * (details, plan, QuickBooks, Stripe, first sync, first look) beside it.
 */
export type OnboardingStage = 'invited' | 'in-progress' | 'complete';

export function onboardingStage(company: {
  status: string;
  onboarding_completed_at: string | null;
}): OnboardingStage {
  if (company.onboarding_completed_at) return 'complete';
  return company.status === 'invited' ? 'invited' : 'in-progress';
}

export const ONBOARDING_STAGE_LABELS: Record<OnboardingStage, string> = {
  invited: 'Invited, not signed in yet',
  'in-progress': 'Onboarding in progress',
  complete: 'Onboarding complete',
};
