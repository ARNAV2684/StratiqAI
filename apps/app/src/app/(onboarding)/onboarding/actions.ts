'use server';

import { redirect } from 'next/navigation';
import type { FormState } from '@/lib/form-state';
import { readCompanyDetails } from '@/lib/onboarding/company-details';
import { getProgress, requireOnboardingEditor, saveCompany, saveProgress } from '@/lib/onboarding/progress';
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
