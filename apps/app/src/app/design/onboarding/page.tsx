import type { Metadata } from 'next';
import { mockRunReader, PRACTICE_COMPANY_ID } from '@stratiq/mock-run';
import { OnboardingPreview } from './onboarding-preview';

export const metadata: Metadata = {
  title: 'Onboarding preview · StratiqAI',
  description: "Onboarding's eight steps in Nova's look, on the practice company (S2.3.1).",
};

/** Onboarding's eight steps in Nova's look, on the practice run (S2.3.1). S4 builds the logic. */
export default async function OnboardingPreviewPage() {
  const run = await mockRunReader.latest(PRACTICE_COMPANY_ID);
  return <OnboardingPreview run={run} />;
}
