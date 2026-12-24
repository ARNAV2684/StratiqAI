/** The practice "Plan & card" step (24 Dec 2026): a picture, never a form, and never part of the real flow. */
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STEPS } from '@/lib/onboarding/steps';
import { previewBack, previewSteps } from '../preview-steps';
import { PLACEHOLDER_PLANS } from './placeholder-plans';
import { PlanAndCard } from './plan-and-card';

const step = (change: Partial<Parameters<typeof PlanAndCard>[0]> = {}) =>
  renderToString(<PlanAndCard company="Acme" next="/next" canSkip {...change} />);

describe('the picture of the step', () => {
  it('can’t take a card: every box is locked, has no name to send, and there is no form', () => {
    const boxes = (step().match(/<input[^>]*>/g) ?? []).filter((box) => !box.includes('radio'));
    expect(boxes).toHaveLength(6);
    for (const box of boxes) {
      expect(box).toMatch(/readonly/i);
      expect(box).not.toContain(' name=');
    }
    expect(step()).not.toContain('<form');
  });

  it('says the prices and the card are not real, and shows each price from the one data file', () => {
    expect(step()).toContain('Placeholder prices, not real ones');
    expect(step()).toContain('nothing is sent');
    for (const plan of PLACEHOLDER_PLANS) expect(step()).toContain(String(plan.pricePerMonth));
  });

  it('offers "later" only when the card can be skipped', () => {
    expect(step()).toContain('Add a card later');
    const required = step({ canSkip: false, declined: true });
    expect(required).toContain('Your card was declined');
    expect(required).not.toContain('later');
  });
});

describe('where it sits', () => {
  it('is the last step of the practice, after the first look, and unknown to the real flow', () => {
    expect(previewBack('plan')).toBe('first-look');
    expect(previewSteps('plan').map((s) => s.key)).toEqual([...STEPS.map((s) => s.key), 'plan']);
    expect(STEPS.map((s) => s.key)).not.toContain('plan');
  });
});
