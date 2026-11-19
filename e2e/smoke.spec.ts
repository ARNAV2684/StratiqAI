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

// The app shell and the admin console now need a login (S3.2.5). Their checks moved to
// e2e/app-auth.spec.ts, which signs in with the local test logins.
test.describe('signed out', () => {
  test('the sign-in pages render', async ({ page }) => {
    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.goto('/admin/sign-in');
    await expect(page.getByRole('heading', { name: 'Staff sign in' })).toBeVisible();
  });
});
