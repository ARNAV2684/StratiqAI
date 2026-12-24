'use server';

import { redirect } from 'next/navigation';
import type { FormState } from '@/lib/form-state';
import { readCompanyDetails } from '@/lib/onboarding/company-details';
import { isOnboardingStepKey } from '@/lib/onboarding/steps';

/** The preview's buttons only move between its own pages: nothing is saved, read or sent. */
export async function previewGo(step: string): Promise<void> {
  redirect(`/design/onboarding/${isOnboardingStepKey(step) || step === 'plan' ? step : 'welcome'}`);
}

/** The company form with its real checks, and nothing saved. */
export async function previewSaveCompany(_prev: FormState, formData: FormData): Promise<FormState> {
  const read = readCompanyDetails(formData);
  if ('fieldErrors' in read) return { error: 'Some details need a look.', fieldErrors: read.fieldErrors };
  redirect('/design/onboarding/quickbooks');
}
