import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Onboarding in Nova's look (S2.3.1) and the signed-out pages (S2.3.2): every step of the practice preview
 * works and passes the automated accessibility check (axe, WCAG 2.1 A and AA), and so do the sign-in pages.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const axe = async (page: import('@playwright/test').Page) =>
  (await new AxeBuilder({ page }).withTags(WCAG).exclude('canvas').analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
  );

test.describe('onboarding preview', () => {
  test('walks every step, with the reading progress and the first look', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/design/onboarding');
    const on = async (heading: string) => {
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      expect(await axe(page)).toEqual([]);
    };
    await on('Welcome to StratiqAI');
    await page.getByRole('button', { name: 'Let’s start' }).click();
    await on('Tell us about your company');

    // A mistake is explained, and what was typed stays.
    await page.getByLabel('Legal name').fill('Fernhollow Software LLC');
    await page.getByLabel('Website').fill('not a site');
    await page.locator('main form button[type=submit]').click();
    await expect(page.getByText('That doesn’t look like a web address.')).toBeVisible();
    await expect(page.getByLabel('Legal name')).toHaveValue('Fernhollow Software LLC');
    await page.getByLabel('Website').fill('fernhollow.com');
    await page.locator('main form button[type=submit]').click();
    await on('Connect QuickBooks');

    await page.goto('/design/onboarding/quickbooks?state=connected');
    await page.getByRole('link', { name: 'Continue' }).click();
    await on('Let StratiqAI read your Stripe');
    await page.getByRole('button', { name: 'I don’t use Stripe' }).click();
    await on('We’re reading your books');
    await expect(page.getByRole('region', { name: 'QuickBooks' })).toContainText('208');

    await page.goto('/design/onboarding/reading?state=done');
    await page.getByRole('link', { name: 'See your first look' }).click();
    await on('Here’s your first look');
    await expect(page.getByText(/Your money never runs out on the forecast/)).toBeVisible();
    await expect(page.getByText('Can you trust the forecast?')).toBeVisible();
    await page.getByRole('button', { name: /Switch to the dark look/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    expect(await axe(page)).toEqual([]);

    // The practice's last step, a design with made-up prices: the card boxes are a picture.
    await page.getByRole('button', { name: 'Continue' }).click();
    await on('Choose your plan');
    await page.getByRole('radio', { name: /Early Bird/ }).check({ force: true });
    await expect(page.getByText('Early Bird plan')).toBeVisible();
    await expect(page.getByLabel('Card number')).not.toBeEditable();
    await page.getByRole('link', { name: 'Add a card later' }).click();
    await expect(page).toHaveURL(/design\/app\/command/);
  });
});

test.describe('signed-out pages in Nova’s look', () => {
  for (const path of ['/sign-in', '/forgot-password', '/admin/sign-in']) {
    test(`${path} passes the accessibility check`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await axe(page)).toEqual([]);
      // The light/dark switch is on every signed-out page; the dark look passes too.
      await page.getByRole('button', { name: /Switch to the dark look/ }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      expect(await axe(page)).toEqual([]);
    });
  }
});
