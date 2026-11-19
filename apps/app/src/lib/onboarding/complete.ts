/**
 * Has this company finished onboarding? (S3.2.5)
 *
 * In S3 this is a placeholder: the company row carries `onboarding_completed_at`. S4 fills that
 * column from the real step rules (`onboarding_progress`), so this one question keeps one answer.
 */
export function isOnboardingComplete(company: { onboarding_completed_at: string | null }): boolean {
  return company.onboarding_completed_at !== null;
}
