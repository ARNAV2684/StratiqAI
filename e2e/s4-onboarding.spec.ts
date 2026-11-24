import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  STAFF_ADMIN,
  followLinkAndChoosePassword,
  signIn,
  signOut,
  uniqueEmail,
  waitForEmail,
} from './app-helpers';

/**
 * S4.5.1 · Onboarding, end to end: a fresh invitee goes through the eight steps (happy path), and
 * the skip, failure and resume paths. Billing is set aside (Arnav, 24 Nov 2026), so the plan step is
 * passed as skipped. The connections are practice ones until S6 and S7.
 *
 * It creates leads, companies and logins, so it runs only in CI, against GitHub's throwaway
 * Supabase stack (never the cloud project).
 */
const APP = process.env.E2E_APP_URL ?? 'http://localhost:3000';
const randomIp = () =>
  `10.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}`;

/** A new founder with a fresh company, signed in on the first onboarding step, in their own browser. */
async function newFounder(page: Page, browser: Browser, prefix: string) {
  const founder = uniqueEmail(prefix);
  const company = `Onboarding E2E ${Date.now().toString(36)}`;
  const started = new Date(Date.now() - 2_000);

  const res = await page.request.post(`${APP}/api/leads`, {
    data: {
      name: 'Ada Founder',
      work_email: founder,
      company,
      stage: 'seed',
      website: '',
      loi_interest: false,
      started_at: Date.now() - 6_000,
    },
    headers: { 'x-forwarded-for': randomIp() },
  });
  expect(res.status()).toBe(201);

  await signIn(page, STAFF_ADMIN, `${APP}/sign-in`);
  await expect(page).not.toHaveURL(/sign-in/);
  await page.goto(`${APP}/admin/leads`);
  await page.locator(`[data-lead-email="${founder}"]`).getByRole('link').click();
  await page.getByRole('button', { name: 'Convert and send invite' }).click();
  await expect(page).toHaveURL(/\/admin\/clients\/[0-9a-f-]{36}\?invited=1$/, { timeout: 30_000 });
  const clientUrl = page.url().replace(/\?.*$/, '');

  const invite = await waitForEmail(founder, /invited to StratiqAI/i, { after: started });
  const context = await browser.newContext();
  const their = await context.newPage();
  await followLinkAndChoosePassword(their, invite.link!, 'founder-pass-2026', /Save password and continue/);
  await expect(their).toHaveURL(/\/onboarding\/welcome$/, { timeout: 30_000 });
  return { founder, company, their, context, clientUrl };
}

const step = (page: Page, key: string) => page.locator(`[data-step="${key}"]`);

test.describe('onboarding (S4)', () => {
  test.skip(!process.env.CI, 'Creates leads, companies and logins: runs in CI only.');

  test('the happy path: every step, then Nova’s Wake', async ({ page, browser }) => {
    test.setTimeout(180_000);
    const { company, their, context, clientUrl } = await newFounder(page, browser, 'onboard-happy');

    // 2 · Welcome
    await expect(their.getByRole('heading', { name: 'Welcome to StratiqAI' })).toBeVisible();
    await expect(step(their, 'password')).toHaveAttribute('data-status', 'done');
    await their.getByRole('button', { name: 'Let’s start' }).click();

    // 3 · Company details: a missing name is refused, with the reason under the field.
    await expect(their).toHaveURL(/\/onboarding\/company$/);
    await their.getByLabel('Company name').fill('');
    await their.getByRole('button', { name: 'Save and continue' }).click();
    await expect(their.getByText('Enter your company name.')).toBeVisible();
    await their.getByLabel('Company name').fill(company);
    await their.getByLabel('Website').fill('example.com');
    await their.getByLabel('Team size').fill('12');
    await their.getByLabel('Your fiscal year starts in').selectOption('4');
    await their.getByRole('button', { name: 'Save and continue' }).click();

    // 4 · Plan: billing is set aside, so the step is passed as skipped.
    await expect(their).toHaveURL(/\/onboarding\/plan$/);
    await expect(their.locator('[data-slot="plan"]')).toContainText('Design Partner');
    await their.getByRole('button', { name: 'Continue' }).click();

    // 5 and 6 · The practice connections, with the read-only line.
    await expect(their).toHaveURL(/\/onboarding\/quickbooks$/);
    await expect(their.getByText('Read-only. Nova never changes your books.')).toBeVisible();
    await their.getByRole('button', { name: 'Connect QuickBooks' }).click();
    await expect(their).toHaveURL(/\/onboarding\/stripe$/);
    await their.getByRole('button', { name: 'Connect Stripe' }).click();

    // 7 · Reading your books: the counters run, both sources finish.
    await expect(their).toHaveURL(/\/onboarding\/reading$/);
    await expect(their.getByRole('link', { name: 'See your first look' })).toBeVisible({ timeout: 40_000 });
    await expect(their.locator('[data-line="Invoices"]')).toHaveAttribute('data-state', 'done');
    await their.getByRole('link', { name: 'See your first look' }).click();

    // 8 · First look, then into Nova's Wake (first sign-in on this browser).
    await expect(their.getByText(/Your money lasts until/)).toBeVisible();
    await expect(step(their, 'plan')).toHaveAttribute('data-status', 'skipped');
    await their.getByRole('button', { name: 'Open today’s briefing' }).click();
    await their.waitForURL((url) => url.pathname === '/welcome', { timeout: 30_000 });

    // Onboarding is over: /onboarding now sends them into the app.
    await their.goto('/onboarding');
    await expect(their).not.toHaveURL(/\/onboarding/);

    // Staff see it complete, with the time from invite to first numbers (S4.1.3, S4.6.3).
    await page.goto(clientUrl);
    await expect(page.locator('[data-onboarding="complete"]')).toBeVisible();
    await expect(page.locator('[data-time-to-first-numbers]')).toContainText(/\d+ minutes?/);
    await context.close();
  });

  test('skip, fail and resume: QuickBooks fails, they leave, come back to it, skip Stripe', async ({
    page,
    browser,
  }) => {
    test.setTimeout(180_000);
    const { founder, their, context, clientUrl } = await newFounder(page, browser, 'onboard-resume');

    await their.getByRole('button', { name: 'Let’s start' }).click();
    await their.getByRole('button', { name: 'Save and continue' }).click();
    await their.getByRole('button', { name: 'Continue' }).click();

    // QuickBooks fails: the reason shows, and the step stays.
    await expect(their).toHaveURL(/\/onboarding\/quickbooks$/);
    await their.getByLabel('What happens when you connect').selectOption('failed');
    await their.getByRole('button', { name: 'Connect QuickBooks' }).click();
    await expect(their.getByText('QuickBooks didn’t give us access', { exact: false })).toBeVisible();
    // A later step can't be opened yet.
    await their.goto('/onboarding/first-look');
    await expect(their).toHaveURL(/\/onboarding\/quickbooks$/);

    // Staff see where they are stuck.
    await page.goto(clientUrl);
    await expect(page.locator('[data-onboarding-step]')).toContainText(
      'Step 5 of 8 · QuickBooks (needs a retry)',
    );

    // They leave and come back: they land on the same step.
    await signOut(their);
    await signIn(their, { email: founder, password: 'founder-pass-2026' });
    await expect(their).toHaveURL(/\/onboarding\/quickbooks$/, { timeout: 30_000 });
    await their.getByRole('button', { name: 'Connect QuickBooks' }).click();

    // "I don't use Stripe": skipped, so reading has no Stripe lines and MRR is not connected.
    await their.getByRole('button', { name: 'I don’t use Stripe' }).click();
    await expect(their).toHaveURL(/\/onboarding\/reading$/);
    await expect(their.locator('[data-line="Invoices"]')).toHaveCount(0);
    await expect(their.getByRole('link', { name: 'See your first look' })).toBeVisible({ timeout: 40_000 });
    await their.getByRole('link', { name: 'See your first look' }).click();
    await expect(their.locator('[data-slot="mrr-not-connected"]')).toContainText('Not connected');
    await expect(step(their, 'stripe')).toHaveAttribute('data-status', 'skipped');
    await context.close();
  });
});
