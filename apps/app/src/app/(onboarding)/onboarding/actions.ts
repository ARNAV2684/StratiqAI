'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  ENGINE_RUN_EVENT,
  inngest,
  QUICKBOOKS_SYNC_EVENT,
  STRIPE_SYNC_EVENT,
  type EngineRunRequest,
  type QuickBooksSyncRequest,
  type StripeSyncRequest,
} from '@stratiq/jobs';
import { APP_HOME } from '@/lib/auth/paths';
import type { FormState } from '@/lib/form-state';
import { INTRO_COOKIE, INTRO_PATH, INTRO_SEEN } from '@/lib/intro';
import { readCompanyDetails } from '@/lib/onboarding/company-details';
import { settleReading } from '@/lib/onboarding/load-reading';
import { getProgress, requireOnboardingEditor, saveCompany, saveProgress } from '@/lib/onboarding/progress';
import type { ReadingView } from '@/lib/onboarding/reading';
import { canOpen, type OnboardingStepKey } from '@/lib/onboarding/steps';

/**
 * Onboarding's server actions (S4.2). Each checks the person may move onboarding forward (owner,
 * advisor or admin), checks the step may be opened yet, saves, and goes to the next step.
 */

const now = () => new Date().toISOString();
const go = (step: OnboardingStepKey): never => redirect(`/onboarding/${step}`);

async function editorAt(step: OnboardingStepKey) {
  const session = await requireOnboardingEditor();
  const progress = await getProgress(session.membership.company.id);
  if (!canOpen(progress, step)) redirect('/onboarding');
  return { session, progress };
}

// ----- Welcome ------------------------------------------------------------------------------------

export async function continueWelcomeAction(): Promise<void> {
  const { session, progress } = await editorAt('welcome');
  if (!progress.welcome_seen_at) await saveProgress(session, { welcome_seen_at: now() });
  go('company');
}

// ----- Company details ----------------------------------------------------------------------------

export async function saveCompanyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session } = await editorAt('company');
  const read = readCompanyDetails(formData);
  if ('fieldErrors' in read) return { error: 'Some details need a look.', fieldErrors: read.fieldErrors };
  try {
    await saveCompany(session, { ...read.details });
    await saveProgress(session, { details_saved_at: now() });
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'onboarding: company details not saved');
    return { error: 'Your details couldn’t be saved. Try again.' };
  }
  return go('quickbooks');
}

// ----- Stripe -------------------------------------------------------------------------------------

/** "I don't use Stripe", also when Stripe connected but couldn't be read. It can be connected later. */
export async function skipStripeAction(): Promise<void> {
  const { session, progress } = await editorAt('stripe');
  await saveProgress(session, {
    stripe_status: 'skipped',
    stripe_at: now(),
    ...(progress.first_sync_status === 'failed' ? { first_sync_status: 'running' } : {}),
  });
  go('reading');
}

// ----- Reading your books -------------------------------------------------------------------------

/** Where the first load is; the screen asks every few seconds. Finishing is saved the first time it's seen. */
export async function readingStatusAction(): Promise<ReadingView> {
  const { session, progress } = await editorAt('reading');
  return settleReading(session, progress);
}

/**
 * "Try again" on the reading screen. It asks for work only when the server itself finds that something
 * failed, so pressing it over and over can't queue syncs.
 */
export async function retryReadingAction(): Promise<ReadingView> {
  const { session, progress } = await editorAt('reading');
  const view = await settleReading(session, progress);
  if (view.state !== 'failed' || !view.about) return view;

  const companyId = session.membership.company_id;
  try {
    if (view.about === 'numbers') {
      const data: EngineRunRequest = { companyId, trigger: 'first_load', reason: 'onboarding-try-again' };
      await inngest.send({ name: ENGINE_RUN_EVENT, data });
    } else {
      const data: QuickBooksSyncRequest & StripeSyncRequest = { companyId, kind: 'first_load' };
      await inngest.send({
        name: view.about === 'quickbooks' ? QUICKBOOKS_SYNC_EVENT : STRIPE_SYNC_EVENT,
        data,
      });
    }
  } catch (error) {
    console.error(`onboarding: retry not sent (${error instanceof Error ? error.name : 'error'})`);
    return { ...view, problem: 'That didn’t start. Try again in a moment.' };
  }
  const change = { first_sync_status: 'running', first_sync_started_at: now() };
  await saveProgress(session, change);
  return settleReading(session, { ...progress, ...change });
}

// ----- First look ---------------------------------------------------------------------------------

export async function finishOnboardingAction(): Promise<void> {
  const { session } = await editorAt('first-look');
  const at = now();
  await saveProgress(session, { first_look_at: at });
  // A client our team paused stays paused.
  const paused = session.membership.company.status === 'paused';
  await saveCompany(session, { onboarding_completed_at: at, ...(paused ? {} : { status: 'active' }) });
  // Nova's Wake and Boot once on this browser (S2.2.5), then Home.
  const seen = (await cookies()).get(INTRO_COOKIE)?.value === INTRO_SEEN;
  redirect(seen ? APP_HOME : INTRO_PATH);
}
