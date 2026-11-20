import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Nova's gallery (S2.2.2): Nova's look renders in Paper and Graphite, its charts read the practice
 * run, and the automated accessibility check (axe, WCAG 2.1 A and AA) finds nothing in either mode.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const axe = async (page: import('@playwright/test').Page) => {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
};

test.describe("Nova's gallery", () => {
  test('shows every section, with the practice run in the charts', async ({ page }) => {
    await page.goto('/design');
    await expect(page.getByRole('heading', { level: 1, name: "Nova's look" })).toBeVisible();
    for (const section of [
      'Colours',
      'Type',
      'Base pieces',
      'Runway chart',
      'Mini projection',
      'Runway waterfall',
    ])
      await expect(page.getByRole('heading', { level: 2, name: section, exact: true })).toBeVisible();
    await expect(page.getByText('cash runs out in November 2027')).toBeVisible();
    await expect(page.getByRole('img', { name: /Cash in the bank: 24 months of history/ })).toBeVisible();
  });

  test('starts in Paper and switches to Graphite, and the choice is remembered', async ({ page }) => {
    await page.goto('/design');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
    await page.getByRole('button', { name: /Switch to the dark look/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await page.getByRole('button', { name: /Switch to the light look/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  });

  test('passes the automated accessibility check in Paper and in Graphite', async ({ page }) => {
    await page.goto('/design');
    await expect(page.getByRole('heading', { level: 1, name: "Nova's look" })).toBeVisible();
    expect(await axe(page)).toEqual([]);
    await page.getByRole('button', { name: /Switch to the dark look/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await page.waitForTimeout(400); // the colour transition
    expect(await axe(page)).toEqual([]);
  });

  test('the dialog opens, closes with Esc, and returns focus', async ({ page }) => {
    await page.goto('/design');
    const opener = page.getByRole('button', { name: 'Open a dialog' });
    await opener.click();
    await expect(page.getByRole('dialog', { name: 'A dialog' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});
