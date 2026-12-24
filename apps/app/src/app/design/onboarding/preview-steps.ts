import type { ShownStep } from '@/app/(onboarding)/onboarding/frame';
import { STEPS, type OnboardingStepKey } from '@/lib/onboarding/steps';

export const BASE = '/design/onboarding';

/**
 * The practice onboarding ends with one step the real one doesn't have yet: "Plan & card" (Arnav, 24 Dec 2026:
 * "After First look"). It lives here and not in `lib/onboarding/steps.ts`, so the real flow, its database and
 * the admin console don't know it.
 */
export const PLAN_STEP = { key: 'plan', label: 'Plan & card', heading: 'Choose your plan' } as const;
export type PreviewStepKey = OnboardingStepKey | 'plan';

const ORDER = [...STEPS, PLAN_STEP];
const placeOf = (key: PreviewStepKey) => ORDER.findIndex((s) => s.key === key);

/** The stepper of someone standing on this step: everything before it done. */
export function previewSteps(current: PreviewStepKey): ShownStep[] {
  const here = placeOf(current);
  return ORDER.map(({ key, label }, i) => ({
    key,
    label,
    status: i < here ? 'done' : 'todo',
    open: i < here && key !== 'password',
  }));
}

export function previewBack(key: PreviewStepKey): PreviewStepKey | null {
  const before = ORDER[placeOf(key) - 1]?.key;
  return before && before !== 'password' ? before : null;
}
