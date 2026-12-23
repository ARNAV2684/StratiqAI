import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { mockRunReader, PRACTICE_COMPANY_ID } from '@stratiq/mock-run';
import { StatusChip } from '@stratiq/ui/nova';
import { CompanyForm } from '@/app/(onboarding)/onboarding/[step]/company-form';
import { QUICKBOOKS_STEP, STRIPE_STEP } from '@/app/(onboarding)/onboarding/[step]/connect-copy';
import { ConnectStep } from '@/app/(onboarding)/onboarding/[step]/connect-step';
import { FirstLook } from '@/app/(onboarding)/onboarding/[step]/first-look';
import { ReadingLive } from '@/app/(onboarding)/onboarding/[step]/reading-live';
import { Welcome } from '@/app/(onboarding)/onboarding/[step]/welcome';
import { OnboardingFrame } from '@/app/(onboarding)/onboarding/frame';
import { ConnectToQuickBooks } from '@/components/connections/connect-to-quickbooks';
import { Sky } from '@/components/look/sky';
import { firstLookView } from '@/lib/onboarding/first-look';
import { readingView, type SourceFacts } from '@/lib/onboarding/reading';
import {
  isOnboardingStepKey,
  previousStep,
  stepDefinition,
  stepNumber,
  type OnboardingStepKey,
  type Progress,
} from '@/lib/onboarding/steps';
import { connectResultLine } from '@/lib/quickbooks/status';
import { stripeConnectResultLine } from '@/lib/stripe-data/status';
import { previewGo, previewSaveCompany } from '../actions';

export const metadata: Metadata = {
  title: 'Onboarding preview · StratiqAI',
  description: "Onboarding's real screens on the practice company (S2.3.1, S4.2). Nothing is saved or sent.",
};

const BASE = '/design/onboarding';
const AT = '2026-12-23T09:00:00Z';

/** The progress of someone standing on this step: everything before it done. */
function standingOn(step: OnboardingStepKey): Progress {
  const past = (key: OnboardingStepKey) => stepNumber(key) < stepNumber(step);
  return {
    welcome_seen_at: past('welcome') ? AT : null,
    details_saved_at: past('company') ? AT : null,
    quickbooks_status: past('quickbooks') ? 'connected' : 'pending',
    stripe_status: past('stripe') ? 'connected' : 'pending',
    first_sync_status: past('reading') ? 'done' : past('stripe') ? 'running' : 'pending',
    first_look_at: null,
  };
}

/** Sample sync records, the shape the jobs save, for each state of the reading step. */
function sampleReading(state: string | undefined) {
  const at = (minutes: number) => new Date(Date.parse(AT) + minutes * 60_000).toISOString();
  const source = (change: Partial<SourceFacts>): SourceFacts => ({
    connection: 'connected',
    latest: null,
    firstReadAt: null,
    askedAt: AT,
    ...change,
  });
  const done = source({
    firstReadAt: at(3),
    latest: { status: 'succeeded', counts: {}, finished_at: at(3) },
  });
  const quickbooks = source({
    latest: {
      status: 'running',
      counts: { Account: 64, Customer: 31, Vendor: 48, Invoice: 208 },
      finished_at: null,
    },
  });
  const facts = { goodRunAt: null, failedRunAt: null, askedAt: AT, nowMs: Date.parse(at(4)) };
  if (state === 'working-out') return readingView({ ...facts, quickbooks: done, stripe: done });
  if (state === 'done') return readingView({ ...facts, quickbooks: done, stripe: done, goodRunAt: at(4) });
  if (state === 'reconnect')
    return readingView({ ...facts, quickbooks: source({ connection: 'error' }), stripe: done });
  if (state === 'failed')
    return readingView({
      ...facts,
      quickbooks: done,
      stripe: source({ latest: { status: 'failed', counts: { customer: 12 }, finished_at: at(2) } }),
    });
  return readingView({
    ...facts,
    quickbooks,
    stripe: source({
      latest: { status: 'running', counts: { customer: 41, price: 6, subscription: 38 }, finished_at: null },
    }),
  });
}

/**
 * Onboarding's real screens on the practice company, one page a step. `?state=` shows the others:
 * `cancelled`, `failed` or `connected` on a connect step; `working-out`, `done`, `failed` or `reconnect`
 * on the reading step; `no-stripe` or `no-record` on the first look.
 */
export default async function OnboardingPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ step: string }>;
  searchParams: Promise<{ state?: string }>;
}) {
  const { step } = await params;
  const { state } = await searchParams;
  if (!isOnboardingStepKey(step)) notFound();
  const run = await mockRunReader.latest(PRACTICE_COMPANY_ID);
  const name = run.company.name;

  let body;
  switch (step) {
    case 'welcome':
      body = <Welcome company={name} start={previewGo.bind(null, 'company')} />;
      break;
    case 'company':
      body = (
        <CompanyForm
          company={{
            name,
            legal_name: null,
            website: null,
            stage: null,
            team_size: null,
            fiscal_year_start_month: 1,
            timezone: 'America/Los_Angeles',
          }}
          saved={false}
          save={previewSaveCompany}
        />
      );
      break;
    case 'quickbooks':
      body = (
        <ConnectStep
          {...QUICKBOOKS_STEP}
          connected={state === 'connected'}
          problem={connectResultLine(state)}
          button={<ConnectToQuickBooks demo />}
          next={`${BASE}/stripe`}
        />
      );
      break;
    case 'stripe':
      body = (
        <ConnectStep
          {...STRIPE_STEP}
          connected={state === 'connected'}
          problem={stripeConnectResultLine(state)}
          button={<a className="btn btn-primary">Connect Stripe</a>}
          skip={{ label: 'I don’t use Stripe', action: previewGo.bind(null, 'reading') }}
          next={`${BASE}/reading`}
        />
      );
      break;
    case 'reading':
      body = (
        <ReadingLive
          key={state}
          initial={sampleReading(state)}
          skipStripe={previewGo.bind(null, 'first-look')}
          next={`${BASE}/first-look`}
        />
      );
      break;
    case 'first-look': {
      const view = firstLookView(run, state !== 'no-stripe');
      body = (
        <FirstLook
          view={state === 'no-record' ? { ...view, record: { calls: 0, hits: 0, items: [] } } : view}
          finish={previewGo.bind(null, 'welcome')}
        />
      );
    }
  }

  return (
    <>
      <Sky />
      <div className="flex justify-center pt-md">
        <StatusChip tone="arc">Preview: practice numbers, nothing is saved</StatusChip>
      </div>
      <OnboardingFrame
        progress={standingOn(step)}
        current={step}
        heading={stepDefinition(step).heading}
        back={previousStep(step)}
        speaking={step === 'welcome'}
        base={BASE}
      >
        {body}
      </OnboardingFrame>
    </>
  );
}
