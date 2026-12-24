import type { ReactNode } from 'react';
import { StatusChip } from '@stratiq/ui/nova';
import { OnboardingFrame } from '@/app/(onboarding)/onboarding/frame';
import { Sky } from '@/components/look/sky';
import { BASE, previewBack, previewSteps, type PreviewStepKey } from './preview-steps';

/** Every practice step's page: the real frame, with the practice's own steps and a line that says so. */
export function PreviewFrame({
  step,
  heading,
  children,
}: {
  step: PreviewStepKey;
  heading: string;
  children: ReactNode;
}) {
  return (
    <>
      <Sky />
      <div className="flex justify-center pt-md">
        <StatusChip tone="arc">Preview: practice numbers, nothing is saved</StatusChip>
      </div>
      <OnboardingFrame
        steps={previewSteps(step)}
        current={step}
        heading={heading}
        back={previewBack(step)}
        speaking={step === 'welcome'}
        base={BASE}
      >
        {children}
      </OnboardingFrame>
    </>
  );
}
