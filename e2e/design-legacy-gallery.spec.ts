import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * The earlier design-system gallery (S2.4.7), at /design/legacy until Arnav decides (S2.1.9): every
 * component renders, the keyboard works,
 * and the automated accessibility check (axe, WCAG 2.1 A and AA) finds nothing.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('earlier design gallery (kept until S2.1.9)', () => {
  test('shows every section of the design system', async ({ page }) => {
    await page.goto('/design/legacy');
    await expect(page.getByRole('heading', { level: 1, name: 'Design system' })).toBeVisible();
    for (const section of ['Tokens', 'Layout', 'Data', 'Charts', 'Inputs', 'States', 'Explain']) {
      await expect(page.getByRole('heading', { level: 2, name: section, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('img', { name: /Projected cash for 24 months/ })).toBeVisible();
    await expect(page.getByRole('region', { name: /Cash runs out in/ })).toContainText('November 2027');
  });

  test('passes the automated accessibility check', async ({ page }) => {
    await page.goto('/design/legacy');
    await expect(page.getByRole('heading', { level: 1, name: 'Design system' })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    ).toEqual([]);
  });

  test('passes the accessibility check with the drill-down drawer open', async ({ page }) => {
    await page.goto('/design/legacy');
    await page.getByRole('button', { name: 'Open the drill-down drawer' }).click();
    await expect(page.getByRole('dialog', { name: 'MRR' })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .include('[data-slot="drill-down"]')
      .withTags(WCAG)
      .analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    ).toEqual([]);
  });

  test('the keyboard reaches the content, and the drawer traps and returns focus', async ({ page }) => {
    await page.goto('/design/legacy');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();

    const opener = page.getByRole('button', { name: 'Open the drill-down drawer' });
    await opener.focus();
    await page.keyboard.press('Enter');
    const drawer = page.getByRole('dialog', { name: 'MRR' });
    await expect(drawer).toBeVisible();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      expect(await drawer.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('the privacy toggle blurs every marked number', async ({ page }) => {
    await page.goto('/design/legacy');
    const cash = page
      .getByRole('region', { name: /Cash in the bank/ })
      .locator('[data-sq-number]')
      .first();
    await expect(cash).toHaveCSS('filter', 'none');
    await page.locator('[data-slot="topbar"]').getByRole('button', { name: 'Hide numbers' }).click();
    await expect(cash).toHaveCSS('filter', /blur/);
    for (const el of await page.locator('[data-sq-number]').all())
      await expect(el).toHaveCSS('filter', /blur/);
  });

  test('the date range offers presets and the compare switch hides comparisons', async ({ page }) => {
    await page.goto('/design/legacy');
    const header = page.locator('.sq-page-header').first();
    await expect(page.getByText('vs previous period').first()).toBeVisible();
    await header.getByRole('switch', { name: 'Compare to previous period' }).click();
    await expect(page.getByText('vs previous period')).toHaveCount(0);
    await header.getByRole('button', { name: /Last 12 months/ }).click();
    await page.getByRole('radio', { name: 'Year to date' }).click();
    await expect(header.getByRole('button', { name: /Year to date/ })).toBeVisible();
  });

  test('the table searches, filters and pages', async ({ page }) => {
    await page.goto('/design/legacy');
    const table = page.locator('.sq-table').first();
    await expect(table.getByRole('status')).toHaveText('Showing 1–5 of 12 rows');
    await table.getByRole('button', { name: 'Cancelled' }).click();
    await expect(table.getByRole('status')).toHaveText('Showing 1–2 of 2 rows');
    await table.getByRole('button', { name: 'Cancelled' }).click();
    await table.getByRole('searchbox').fill('juniper');
    await expect(table.getByRole('status')).toHaveText('Showing 1–1 of 1 row');
  });

  test('works at phone width: the rooms move into a drawer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/design/legacy');
    await expect(page.locator('[data-slot="sidebar"]')).toBeHidden();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Charts' })).toBeVisible();
    await page.keyboard.press('Escape');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
