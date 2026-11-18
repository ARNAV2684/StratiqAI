import { test, expect } from '@playwright/test';

const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:3001';

test.describe('smoke', () => {
  test('the client app loads', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveTitle(/StratiqAI/);
  });

  test('the website loads', async ({ page }) => {
    await page.goto(`${WEB}/`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveTitle(/StratiqAI/);
  });

  test('the health page lists the local services', async ({ page }) => {
    await page.goto('/health');
    await expect(page.getByRole('heading', { name: 'Health' })).toBeVisible();
    await expect(page.getByRole('row', { name: /Supabase Auth/ })).toHaveAttribute('data-state', 'up');
    await expect(page.getByRole('row', { name: /Supabase database API/ })).toHaveAttribute(
      'data-state',
      'up',
    );
  });
});

test.describe('app shell', () => {
  test('the sidebar rooms are navigable', async ({ page }) => {
    await page.goto('/home');
    await expect(page.locator('[data-slot="sidebar"]')).toBeVisible();
    await expect(page.locator('[data-slot="topbar"]')).toBeVisible();
    for (const room of [
      'Cash & runway',
      'Revenue',
      'Spending',
      'Scenarios',
      'Ask',
      'Action required',
      'Connections',
      'Settings',
    ]) {
      await page.getByRole('link', { name: room, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name: room })).toBeVisible();
    }
  });

  test('sign-in and admin placeholders render', async ({ page }) => {
    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Admin console' })).toBeVisible();
  });
});
