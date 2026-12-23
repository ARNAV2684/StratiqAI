import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { requireMember } from '@/lib/auth/session';
import { canEditOnboarding, getProgress } from '@/lib/onboarding/progress';
import {
  canOpen,
  isOnboardingStepKey,
  previousStep,
  stepDefinition,
  stepStatus,
} from '@/lib/onboarding/steps';
import { continueWelcomeAction } from '../actions';
import { OnboardingFrame } from '../frame';
import { CompanyForm } from './company-form';

export const metadata: Metadata = { title: 'Set up StratiqAI' };

/** One onboarding step (S4.2), on the company's saved progress (S4.1), in the look of `/design/onboarding`. */
export default async function OnboardingStepPage({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (!isOnboardingStepKey(step)) notFound();
  const session = await requireMember();
  if (!canEditOnboarding(session)) redirect('/onboarding');
  const company = session.membership.company;
  const progress = await getProgress(company.id);
  if (!canOpen(progress, step)) redirect('/onboarding');

  const frame = {
    progress,
    current: step,
    heading: stepDefinition(step).heading,
    back: previousStep(step),
  } as const;

  switch (step) {
    case 'welcome':
      return (
        <OnboardingFrame {...frame} speaking>
          <div className="flex flex-col items-start gap-md">
            <p className="text-xl leading-snug text-ink">
              Hi, I’m Nova, your AI CFO. Connect your books and I’ll tell you how long {company.name}’s money
              lasts, in plain English.
            </p>
            <ul className="list-disc space-y-2xs pl-lg text-md text-ink-2">
              <li>See your cash and how long it lasts.</li>
              <li>Know your revenue and spending without a spreadsheet.</li>
              <li>Ask me anything, answered from your own numbers.</li>
            </ul>
            <p className="text-sm text-muted">I read your numbers. I never change your books.</p>
            <form action={continueWelcomeAction}>
              <button type="submit" className="btn btn-primary">
                Let’s start
              </button>
            </form>
          </div>
        </OnboardingFrame>
      );

    case 'company':
      return (
        <OnboardingFrame {...frame}>
          <CompanyForm
            company={{
              name: company.name,
              legal_name: company.legal_name,
              website: company.website,
              stage: company.stage,
              team_size: company.team_size,
              fiscal_year_start_month: company.fiscal_year_start_month,
              timezone: company.timezone,
            }}
            saved={stepStatus(progress, 'company') === 'done'}
          />
        </OnboardingFrame>
      );

    // Part C (QuickBooks and Stripe) and Part D (reading, first look) replace this.
    default:
      return (
        <OnboardingFrame {...frame}>
          <p className="text-md text-ink-2">
            {company.name}’s details are saved. Connecting your books opens here next: your StratiqAI contact
            will tell you when.
          </p>
        </OnboardingFrame>
      );
  }
}
