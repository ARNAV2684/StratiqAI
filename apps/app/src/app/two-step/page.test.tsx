/** ADR-0115 · What the two-step page offers: someone who must have it is never shown a way to do without. */
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({ on: false, required: false }));

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/lib/auth/landing', () => ({ landing: async () => '/command' }));
vi.mock('@/lib/auth/two-step-actions', () => ({
  confirmSetUpAction: async () => ({}),
  startSetUpAction: async () => ({}),
  turnOffAction: async () => ({}),
}));
vi.mock('@/lib/auth/two-step', async (original) => ({
  ...(await original<typeof import('@/lib/auth/two-step')>()),
  readLogin: async () => ({ codeNeeded: false, setUpNeeded: s.required && !s.on, twoStepOn: s.on }),
  twoStepRequired: async () => s.required,
}));

const { default: TwoStepPage } = await import('./page');
const page = async () => renderToString(await TwoStepPage({ searchParams: Promise.resolve({}) }));

beforeEach(() => {
  s.on = false;
  s.required = false;
});

describe('someone who must have two-step sign-in', () => {
  beforeEach(() => {
    s.required = true;
  });

  it('with no phone yet: sets it up or signs out, and can’t skip it', async () => {
    const html = await page();
    expect(html).toContain('Set up with my phone');
    expect(html).toContain('Sign out');
    expect(html).not.toContain('Not now');
  });

  it('with a phone: can only move to a new one', async () => {
    s.on = true;
    const html = await page();
    expect(html).toContain('Moving to a new phone');
    expect(html).not.toMatch(/turn it off/i);
  });
});

describe('while the switch is off', () => {
  it('it is a choice: not now, or off again', async () => {
    expect(await page()).toContain('Not now');
    s.on = true;
    expect(await page()).toMatch(/turn it off/i);
  });
});
