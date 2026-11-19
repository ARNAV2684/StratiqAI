import { requireMember } from '@/lib/auth/session';

export default async function OnboardingPage() {
  const session = await requireMember();
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Welcome to StratiqAI</h1>
      <p className="mt-2 text-[var(--sq-color-text-muted)]">
        You&apos;re in, and {session.membership.company.name} is set up. The onboarding steps arrive in S4.
      </p>
    </main>
  );
}
