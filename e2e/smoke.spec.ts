import { test, expect } from '@playwright/test';

test.describe('smoke', () => {
  test('the client app loads', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveTitle(/StratiqAI/);
  });

  test('the website loads', async ({ page }) => {
    await page.goto('http://localhost:3001/');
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
