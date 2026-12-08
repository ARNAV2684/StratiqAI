import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { Sky } from '@/components/look/sky';
import { SignOutButton } from '@/components/sign-out-button';
import { requireMember } from '@/lib/auth/session';
import { APP_HOME } from '@/lib/auth/paths';
import { isOnboardingComplete } from '@/lib/onboarding/complete';

/**
 * Onboarding has its own frame: no sidebar until the books are connected.
 * Guard (S3.2.5): a signed-in member whose company hasn't finished onboarding. Once it has, they
 * go to the app.
 */
export default async function OnboardingLayout({ children }: { children: ReactNode }) {
  const session = await requireMember();
  if (isOnboardingComplete(session.membership.company)) redirect(APP_HOME);
  return (
    <div className="min-h-screen">
      <Sky />
      <header className="flex items-center justify-between border-b border-[var(--edge)] bg-[var(--glass)] px-6 py-3">
        <div className="text-lg font-semibold">StratiqAI</div>
        <div className="flex items-center gap-4 text-sm text-muted">
          <span>{session.user.email}</span>
          <SignOutButton />
        </div>
      </header>
      {children}
    </div>
  );
}
