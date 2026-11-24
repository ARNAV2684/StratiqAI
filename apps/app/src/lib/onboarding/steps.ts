/**
 * The onboarding steps and their rules (S4.1.2). Pure: no database, no React, so every path has a
 * unit test (steps.test.ts).
 *
 * Eight steps, as designed in S2.3.1 (docs/design/screens/onboarding.md). Step 1, set password, is
 * done before onboarding starts (S3.2.3). Rules:
 *   - required: welcome, company details, QuickBooks, reading your books, first look;
 *   - can be skipped: plan and card ("Skip for now"), Stripe ("I don't use Stripe");
 *   - QuickBooks has no skip, only "save and finish later", which leaves it the current step;
 *   - resume lands on the first step that is neither done nor skipped;
 *   - a step can be opened once every step before it is done or skipped.
 */
import type { Row } from '@stratiq/db';

export type Progress = Pick<
  Row<'onboarding_progress'>,
  | 'welcome_seen_at'
  | 'details_saved_at'
  | 'plan_status'
  | 'quickbooks_status'
  | 'stripe_status'
  | 'first_sync_status'
  | 'first_look_at'
>;

export const STEP_KEYS = [
  'password',
  'welcome',
  'company',
  'plan',
  'quickbooks',
  'stripe',
  'reading',
  'first-look',
] as const;
export type StepKey = (typeof STEP_KEYS)[number];
/** The steps that live under /onboarding (password lives at /set-password). */
export type OnboardingStepKey = Exclude<StepKey, 'password'>;

export interface StepDefinition {
  key: StepKey;
  /** The short name in the stepper. */
  label: string;
  /** The page's heading (S2.3.1 copy). */
  heading: string;
  skippable: boolean;
}

export const STEPS: readonly StepDefinition[] = [
  { key: 'password', label: 'Set password', heading: 'Set your password', skippable: false },
  { key: 'welcome', label: 'Welcome', heading: 'Welcome to StratiqAI', skippable: false },
  { key: 'company', label: 'Company details', heading: 'Tell us about your company', skippable: false },
  { key: 'plan', label: 'Plan and card', heading: 'Your StratiqAI plan', skippable: true },
  { key: 'quickbooks', label: 'QuickBooks', heading: 'Connect QuickBooks', skippable: false },
  { key: 'stripe', label: 'Stripe', heading: 'Let StratiqAI read your Stripe', skippable: true },
  { key: 'reading', label: 'Reading your books', heading: 'We’re reading your books', skippable: false },
  { key: 'first-look', label: 'First look', heading: 'Here’s your first look', skippable: false },
];

export const stepNumber = (key: StepKey) => STEP_KEYS.indexOf(key) + 1;
export const stepDefinition = (key: StepKey) => STEPS[STEP_KEYS.indexOf(key)]!;
export const isOnboardingStepKey = (value: string): value is OnboardingStepKey =>
  value !== 'password' && (STEP_KEYS as readonly string[]).includes(value);

/** What a step's saved state means. "failed" is still to do: the founder retries it. */
export type StepStatus = 'done' | 'skipped' | 'failed' | 'todo';

export function stepStatus(progress: Progress, key: StepKey): StepStatus {
  switch (key) {
    case 'password':
      return 'done';
    case 'welcome':
      return progress.welcome_seen_at ? 'done' : 'todo';
    case 'company':
      return progress.details_saved_at ? 'done' : 'todo';
    case 'plan':
      return progress.plan_status === 'done'
        ? 'done'
        : progress.plan_status === 'skipped'
          ? 'skipped'
          : 'todo';
    case 'quickbooks':
      return progress.quickbooks_status === 'connected'
        ? 'done'
        : progress.quickbooks_status === 'pending'
          ? 'todo'
          : 'failed';
    case 'stripe':
      return progress.stripe_status === 'connected'
        ? 'done'
        : progress.stripe_status === 'skipped'
          ? 'skipped'
          : progress.stripe_status === 'pending'
            ? 'todo'
            : 'failed';
    case 'reading':
      return progress.first_sync_status === 'done'
        ? 'done'
        : progress.first_sync_status === 'failed'
          ? 'failed'
          : 'todo';
    case 'first-look':
      return progress.first_look_at ? 'done' : 'todo';
  }
}

const settled = (status: StepStatus) => status === 'done' || status === 'skipped';

/** Where "resume" lands: the first step neither done nor skipped. Null once onboarding is complete. */
export function resumeStep(progress: Progress): OnboardingStepKey | null {
  for (const key of STEP_KEYS) {
    if (key === 'password') continue;
    if (!settled(stepStatus(progress, key))) return key;
  }
  return null;
}

/** A step can be opened when every step before it is done or skipped. */
export function canOpen(progress: Progress, key: StepKey): boolean {
  const index = STEP_KEYS.indexOf(key);
  return STEP_KEYS.slice(0, index).every((k) => settled(stepStatus(progress, k)));
}

/** Onboarding is complete when the first look is done. */
export const isProgressComplete = (progress: Progress) => progress.first_look_at !== null;

/** The step after this one, or null after the last. */
export function nextStep(key: OnboardingStepKey): OnboardingStepKey | null {
  const next = STEP_KEYS[STEP_KEYS.indexOf(key) + 1];
  return next && next !== 'password' ? next : null;
}

/** The step before this one, or null before the first onboarding step. */
export function previousStep(key: OnboardingStepKey): OnboardingStepKey | null {
  const previous = STEP_KEYS[STEP_KEYS.indexOf(key) - 1];
  return previous && previous !== 'password' ? previous : null;
}

/** "Step 5 of 8 · QuickBooks", for the admin console (S4.1.3). */
export function progressLabel(progress: Progress): string {
  const at = resumeStep(progress);
  if (!at) return 'Onboarding complete';
  const definition = stepDefinition(at);
  const failed = stepStatus(progress, at) === 'failed' ? ' (needs a retry)' : '';
  return `Step ${stepNumber(at)} of ${STEP_KEYS.length} · ${definition.label}${failed}`;
}
