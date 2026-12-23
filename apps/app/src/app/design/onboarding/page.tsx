import { redirect } from 'next/navigation';

/** The onboarding preview starts at Welcome. */
export default function OnboardingPreviewStart() {
  redirect('/design/onboarding/welcome');
}
