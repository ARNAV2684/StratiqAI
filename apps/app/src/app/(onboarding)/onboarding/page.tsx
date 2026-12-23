import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireMember } from '@/lib/auth/session';
import { canEditOnboarding, getProgress } from '@/lib/onboarding/progress';
import { resumeStep } from '@/lib/onboarding/steps';
import { OnboardingFrame } from './frame';

export const metadata: Metadata = { title: 'Set up StratiqAI' };

/**
 * `/onboarding` on its own: resume where the company left off (S4.1.2). Members and viewers can't move
 * onboarding forward, so they see where it stands and wait for the person setting it up.
 */
export default async function OnboardingPage() {
  const session = await requireMember();
  const progress = await getProgress(session.membership.company.id);
  const at = resumeStep(progress) ?? 'first-look';
  if (canEditOnboarding(session)) redirect(`/onboarding/${at}`);

  return (
    <OnboardingFrame progress={progress} current={at} heading="Your team is setting up StratiqAI" watching>
      <p className="text-md text-ink-2">
        Someone at {session.membership.company.name} is connecting the books. You’ll be able to open StratiqAI
        as soon as they finish. There’s nothing for you to do until then.
      </p>
    </OnboardingFrame>
  );
}
