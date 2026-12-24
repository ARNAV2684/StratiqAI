import type { Metadata } from 'next';
import { mockRunReader, PRACTICE_COMPANY_ID } from '@stratiq/mock-run';
import { PreviewFrame } from '../preview-frame';
import { PLAN_STEP } from '../preview-steps';
import { PlanAndCard } from './plan-and-card';

export const metadata: Metadata = {
  title: 'Plan & card preview · StratiqAI',
  description: 'A design of the plan and card step, with made-up prices. Nothing is charged, saved or sent.',
};

/** The practice "Plan & card" step. `?state=required` hides "Add a card later"; `?state=declined` shows a refusal. */
export default async function PlanPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const { state } = await searchParams;
  const { company } = await mockRunReader.latest(PRACTICE_COMPANY_ID);
  return (
    <PreviewFrame step="plan" heading={PLAN_STEP.heading}>
      <PlanAndCard
        company={company.name}
        next="/design/app/command"
        canSkip={state !== 'required'}
        declined={state === 'declined'}
      />
    </PreviewFrame>
  );
}
