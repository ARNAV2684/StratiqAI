import { notFound, redirect } from 'next/navigation';
import { AS_OF, findResult, mockRunReader } from '@stratiq/mock-run';
import { PLAN_LABELS, type PlanCode } from '@stratiq/db';
import { requireMember } from '@/lib/auth/session';
import { canEditOnboarding, getProgress } from '@/lib/onboarding/progress';
import {
  canOpen,
  isOnboardingStepKey,
  previousStep,
  stepDefinition,
  stepStatus,
} from '@/lib/onboarding/steps';
import {
  connectQuickBooksAction,
  connectStripeAction,
  continuePlanAction,
  continueWelcomeAction,
  finishOnboardingAction,
  skipStripeAction,
} from '../actions';
import { OnboardingFrame } from '../frame';
import { CompanyForm } from './company-form';
import { ConnectStep } from './connect-step';
import { FirstLook } from './first-look';
import { ReadingLive } from './reading-live';

/**
 * One onboarding step (S4.2), wired to the company's saved progress (S4.1). The look is S2.3.1's
 * (`/design/onboarding`), as Arnav chose on 24 Nov 2026 ("Wire them as they are").
 */
export default async function OnboardingStepPage({
  params,
  searchParams,
}: {
  params: Promise<{ step: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { step } = await params;
  if (!isOnboardingStepKey(step)) notFound();
  const session = await requireMember();
  if (!canEditOnboarding(session)) redirect('/onboarding');
  const company = session.membership.company;
  const progress = await getProgress(company.id);
  if (!canOpen(progress, step)) redirect('/onboarding');

  const { result } = await searchParams;
  const definition = stepDefinition(step);
  const back = previousStep(step);
  const frame = { progress, current: step, heading: definition.heading, back } as const;

  switch (step) {
    case 'welcome':
      return (
        <OnboardingFrame {...frame} speaking>
          <div className="flex flex-col items-start gap-md">
            <p className="text-xl leading-snug text-ink">
              Hi, I’m Nova, your AI CFO. Connect your books and in about fifteen minutes I’ll tell you how
              long {company.name}’s money lasts, in plain English.
            </p>
            <ul className="space-y-2xs text-md text-ink-2">
              <li>See your cash and how long it lasts.</li>
              <li>Know your revenue and spending without a spreadsheet.</li>
              <li>Ask Nova anything, answered from your own numbers.</li>
            </ul>
            <p className="text-sm text-muted">Nova reads your numbers. It never changes your books.</p>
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

    case 'plan': {
      const plan = company.plan_code ? PLAN_LABELS[company.plan_code as PlanCode] : null;
      return (
        <OnboardingFrame {...frame}>
          <div className="space-y-md">
            <p className="text-md text-ink-2">
              This is StratiqAI’s own plan for {company.name}. It has nothing to do with your Stripe revenue,
              which you connect two steps from now.
            </p>
            <div className="panel p-md" data-slot="plan">
              <div className="text-sm text-muted">The plan your StratiqAI contact set up</div>
              <div className="text-xl text-ink">
                {plan ?? 'Your StratiqAI contact will confirm your plan'}
              </div>
            </div>
            <p className="text-sm text-muted">
              Adding a card comes later. There’s nothing to pay today, and we’ll ask before anything is
              charged.
            </p>
            <form action={continuePlanAction}>
              <button type="submit" className="btn btn-primary">
                Continue
              </button>
            </form>
          </div>
        </OnboardingFrame>
      );
    }

    case 'quickbooks':
      return (
        <OnboardingFrame {...frame}>
          <ConnectStep
            provider="QuickBooks"
            line="So we can read your books. We never change them."
            reads={['Accounts', 'Transactions', 'Profit and loss', '24 months of history']}
            status={progress.quickbooks_status}
            result={result}
            connect={connectQuickBooksAction}
            next="/onboarding/stripe"
          />
        </OnboardingFrame>
      );

    case 'stripe':
      return (
        <OnboardingFrame {...frame}>
          <ConnectStep
            provider="Stripe"
            line="So we can show your MRR and customers. We never charge or change anything."
            reads={['Customers', 'Subscriptions', 'Invoices']}
            status={progress.stripe_status}
            result={result}
            connect={connectStripeAction}
            skip={{ label: 'I don’t use Stripe', action: skipStripeAction }}
            next="/onboarding/reading"
          />
        </OnboardingFrame>
      );

    case 'reading':
      return (
        <OnboardingFrame {...frame} back={null}>
          <ReadingLive initial={null} stripe={progress.stripe_status === 'connected'} />
        </OnboardingFrame>
      );

    case 'first-look': {
      const run = await mockRunReader.latest(company.id);
      return (
        <OnboardingFrame {...frame} back={null}>
          <FirstLook
            runwayMonth={findResult(run, 'projected_runway_month', AS_OF, 'base')?.value ?? null}
            monthsFromNow={numberOrNull(
              findResult(run, 'projected_runway_months_from_now', AS_OF, 'base')?.value,
            )}
            cash={run.facts.tiles.cash ?? null}
            mrr={progress.stripe_status === 'connected' ? (run.facts.tiles.mrr ?? null) : null}
            finish={finishOnboardingAction}
          />
        </OnboardingFrame>
      );
    }
  }
}

const numberOrNull = (value: unknown): number | null =>
  typeof value === 'number' ? value : typeof value === 'string' && value !== '' ? Number(value) : null;
