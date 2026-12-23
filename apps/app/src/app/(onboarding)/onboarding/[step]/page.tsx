import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { ConnectToQuickBooks } from '@/components/connections/connect-to-quickbooks';
import { requireMember } from '@/lib/auth/session';
import { firstLookView } from '@/lib/onboarding/first-look';
import { settleReading } from '@/lib/onboarding/load-reading';
import { canEditOnboarding, getProgress } from '@/lib/onboarding/progress';
import {
  canOpen,
  isOnboardingStepKey,
  previousStep,
  stepDefinition,
  stepStatus,
} from '@/lib/onboarding/steps';
import { connectResultLine } from '@/lib/quickbooks/status';
import { loadAppRun } from '@/lib/run/load';
import { stripeConnectResultLine } from '@/lib/stripe-data/status';
import {
  continueWelcomeAction,
  finishOnboardingAction,
  readingStatusAction,
  retryReadingAction,
  skipStripeAction,
} from '../actions';
import { OnboardingFrame } from '../frame';
import { CompanyForm } from './company-form';
import { QUICKBOOKS_STEP, STRIPE_STEP } from './connect-copy';
import { ConnectStep } from './connect-step';
import { FirstLook } from './first-look';
import { ReadingLive } from './reading-live';
import { Welcome } from './welcome';

export const metadata: Metadata = { title: 'Set up StratiqAI' };

/** What the last try ended in: the answer just back from the provider, else the one saved. */
const lastTry = (result: string | undefined, saved: string) =>
  result && result !== 'connected' ? result : saved;

/** One onboarding step (S4.2), on the company's saved progress (S4.1), in the look of `/design/onboarding`. */
export default async function OnboardingStepPage({
  params,
  searchParams,
}: {
  params: Promise<{ step: string }>;
  /** What came back from Intuit's or Stripe's page. */
  searchParams: Promise<{ quickbooks?: string; stripe?: string }>;
}) {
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

  const result = await searchParams;

  switch (step) {
    case 'welcome':
      return (
        <OnboardingFrame {...frame} speaking>
          <Welcome company={company.name} start={continueWelcomeAction} />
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

    case 'quickbooks':
      return (
        <OnboardingFrame {...frame}>
          <ConnectStep
            {...QUICKBOOKS_STEP}
            connected={progress.quickbooks_status === 'connected'}
            problem={connectResultLine(lastTry(result.quickbooks, progress.quickbooks_status))}
            button={<ConnectToQuickBooks />}
            next="/onboarding/stripe"
          />
        </OnboardingFrame>
      );

    case 'stripe':
      return (
        <OnboardingFrame {...frame}>
          <ConnectStep
            {...STRIPE_STEP}
            connected={progress.stripe_status === 'connected'}
            problem={stripeConnectResultLine(lastTry(result.stripe, progress.stripe_status))}
            button={
              <a className="btn btn-primary" href="/api/connect/stripe/start">
                Connect Stripe
              </a>
            }
            skip={{ label: 'I don’t use Stripe', action: skipStripeAction }}
            next="/onboarding/reading"
          />
        </OnboardingFrame>
      );

    case 'reading':
      return (
        <OnboardingFrame {...frame}>
          <ReadingLive
            initial={await settleReading(session, progress)}
            check={readingStatusAction}
            retry={retryReadingAction}
            skipStripe={skipStripeAction}
          />
        </OnboardingFrame>
      );

    case 'first-look': {
      const { run } = await loadAppRun(session);
      return (
        <OnboardingFrame {...frame}>
          <FirstLook
            view={run ? firstLookView(run, progress.stripe_status === 'connected') : null}
            finish={finishOnboardingAction}
          />
        </OnboardingFrame>
      );
    }
  }
}
