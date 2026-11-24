import { redirect } from 'next/navigation';
import { requireMember } from '@/lib/auth/session';
import { canEditOnboarding, getProgress } from '@/lib/onboarding/progress';
import { resumeStep } from '@/lib/onboarding/steps';
import { OnboardingFrame } from './frame';

/**
 * `/onboarding` on its own: resume where the company left off (S4.1.2). Members and viewers can't
 * move onboarding forward, so they see where it stands and wait for their owner.
 */
export default async function OnboardingPage() {
  const session = await requireMember();
  const progress = await getProgress(session.membership.company.id);
  const at = resumeStep(progress) ?? 'first-look';
  if (canEditOnboarding(session)) redirect(`/onboarding/${at}`);

  return (
    <OnboardingFrame progress={progress} current={at} heading="Your team is setting up StratiqAI">
      <p className="text-md text-ink-2">
        {session.membership.company.name}’s owner is connecting the books. You’ll be able to open StratiqAI as
        soon as they finish. Nothing to do until then.
      </p>
    </OnboardingFrame>
  );
}
