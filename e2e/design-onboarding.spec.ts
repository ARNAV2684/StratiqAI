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
  test('walks all eight steps, with the reading counters and the first look', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/design/onboarding');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { level: 1, name: 'Set password' })).toBeVisible();
    for (const step of [
      'Welcome',
      'Company details',
      'Plan and card',
      'QuickBooks',
      'Stripe',
      'Reading your books',
      'First look',
    ]) {
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('heading', { level: 1, name: step })).toBeVisible();
      expect(await axe(page)).toEqual([]);
      if (step === 'Reading your books') {
        await expect(page.getByRole('region', { name: 'Reading your books' })).toContainText('208');
        await expect(page.getByRole('region', { name: 'Reading your books' })).toContainText('invoices read');
      }
    }
    await expect(page.getByText(/Your money never runs out on the forecast/)).toBeVisible();
    await page.getByRole('button', { name: /Switch to the dark look/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    expect(await axe(page)).toEqual([]);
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
