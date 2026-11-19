import { redirect } from 'next/navigation';

/** Onboarding starts at the first step. (The real app resumes at the first unfinished step.) */
export default function OnboardingIndex() {
  redirect('/prototype/onboarding/password');
}
