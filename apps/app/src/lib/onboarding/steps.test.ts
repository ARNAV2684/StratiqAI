import { describe, expect, it } from 'vitest';
import {
  canOpen,
  isOnboardingStepKey,
  isProgressComplete,
  nextStep,
  previousStep,
  progressLabel,
  resumeStep,
  stepStatus,
  type Progress,
} from './steps';

const fresh: Progress = {
  welcome_seen_at: null,
  details_saved_at: null,
  plan_status: 'pending',
  quickbooks_status: 'pending',
  stripe_status: 'pending',
  first_sync_status: 'pending',
  first_look_at: null,
};
const at = '2026-11-24T10:00:00Z';

describe('onboarding step rules (S4.1.2)', () => {
  it('a fresh invitee starts at welcome, with the password already done', () => {
    expect(resumeStep(fresh)).toBe('welcome');
    expect(stepStatus(fresh, 'password')).toBe('done');
    expect(progressLabel(fresh)).toBe('Step 2 of 8 · Welcome');
  });

  it('the happy path walks every step in order, then is complete', () => {
    const steps: [Partial<Progress>, string | null][] = [
      [{ welcome_seen_at: at }, 'company'],
      [{ details_saved_at: at }, 'plan'],
      [{ plan_status: 'done' }, 'quickbooks'],
      [{ quickbooks_status: 'connected' }, 'stripe'],
      [{ stripe_status: 'connected' }, 'reading'],
      [{ first_sync_status: 'done' }, 'first-look'],
      [{ first_look_at: at }, null],
    ];
    let progress = fresh;
    for (const [change, expected] of steps) {
      progress = { ...progress, ...change };
      expect(resumeStep(progress)).toBe(expected);
    }
    expect(isProgressComplete(progress)).toBe(true);
    expect(progressLabel(progress)).toBe('Onboarding complete');
  });

  it('the plan and Stripe can be skipped; skipped steps never show as done', () => {
    const progress = {
      ...fresh,
      welcome_seen_at: at,
      details_saved_at: at,
      plan_status: 'skipped',
      quickbooks_status: 'connected',
      stripe_status: 'skipped',
    };
    expect(stepStatus(progress, 'plan')).toBe('skipped');
    expect(stepStatus(progress, 'stripe')).toBe('skipped');
    expect(resumeStep(progress)).toBe('reading');
  });

  it('QuickBooks can only be connected: a failed or cancelled try stays the current step', () => {
    const base = { ...fresh, welcome_seen_at: at, details_saved_at: at, plan_status: 'skipped' };
    for (const status of ['failed', 'cancelled']) {
      const progress = { ...base, quickbooks_status: status };
      expect(stepStatus(progress, 'quickbooks')).toBe('failed');
      expect(resumeStep(progress)).toBe('quickbooks');
      expect(progressLabel(progress)).toBe('Step 5 of 8 · QuickBooks (needs a retry)');
    }
  });

  it('leaving and coming back lands on the same step', () => {
    const progress = { ...fresh, welcome_seen_at: at, details_saved_at: at };
    expect(resumeStep(progress)).toBe('plan');
    expect(resumeStep({ ...progress })).toBe('plan');
  });

  it('a step opens only once every step before it is settled', () => {
    const progress = { ...fresh, welcome_seen_at: at };
    expect(canOpen(progress, 'welcome')).toBe(true);
    expect(canOpen(progress, 'company')).toBe(true);
    expect(canOpen(progress, 'plan')).toBe(false);
    expect(canOpen(progress, 'first-look')).toBe(false);
  });

  it('reading your books is required, and a failed read stays to do', () => {
    const progress = {
      ...fresh,
      welcome_seen_at: at,
      details_saved_at: at,
      plan_status: 'skipped',
      quickbooks_status: 'connected',
      stripe_status: 'connected',
      first_sync_status: 'running',
    };
    expect(resumeStep(progress)).toBe('reading');
    expect(stepStatus({ ...progress, first_sync_status: 'failed' }, 'reading')).toBe('failed');
  });

  it('next and previous stay inside the onboarding steps', () => {
    expect(previousStep('welcome')).toBeNull();
    expect(nextStep('welcome')).toBe('company');
    expect(nextStep('first-look')).toBeNull();
    expect(isOnboardingStepKey('stripe')).toBe(true);
    expect(isOnboardingStepKey('password')).toBe(false);
    expect(isOnboardingStepKey('admin')).toBe(false);
  });
});
