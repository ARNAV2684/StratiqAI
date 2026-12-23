import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { ConnectToQuickBooks } from '@/components/connections/connect-to-quickbooks';
import { requireMember } from '@/lib/auth/session';
import { canEditOnboarding, getProgress } from '@/lib/onboarding/progress';
import {
  canOpen,
  isOnboardingStepKey,
  previousStep,
  stepDefinition,
  stepStatus,
} from '@/lib/onboarding/steps';
import { connectResultLine } from '@/lib/quickbooks/status';
import { stripeConnectResultLine } from '@/lib/stripe-data/status';
import { continueWelcomeAction, skipStripeAction } from '../actions';
import { OnboardingFrame } from '../frame';
import { CompanyForm } from './company-form';
import { ConnectStep } from './connect-step';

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

    case 'quickbooks':
      return (
        <OnboardingFrame {...frame}>
          <ConnectStep
            provider="QuickBooks"
            why="So Nova can read your books: your cash, your spending and your profit and loss."
            reads={[
              'Your accounts, vendors and customers',
              'Up to 24 months of transactions',
              'Your profit and loss and balance sheet, to check Nova’s figures against',
            ]}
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
            provider="Stripe"
            why="So Nova can show your MRR and your customers. This is your own Stripe, where your customers pay you."
            reads={['Customers and subscriptions', 'Invoices, payments and refunds', 'Payouts to your bank']}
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

    // Part D (reading your books, first look) replaces this.
    default:
      return (
        <OnboardingFrame {...frame}>
          <p className="text-md text-ink-2">
            Nova is reading {company.name}’s books. Your numbers open here next: your StratiqAI contact will
            tell you when.
          </p>
        </OnboardingFrame>
      );
  }
}
