import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (S1.4.2). They run against the local stack: Supabase local must be up
 * (`pnpm db:start`). Playwright starts the app and the website itself, or reuses `pnpm dev`.
 */
const CI = !!process.env.CI;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  forbidOnly: CI,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: CI ? 'pnpm --filter @stratiq/app start' : 'pnpm --filter @stratiq/app dev',
      url: 'http://localhost:3000/api/ping',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    {
      command: CI ? 'pnpm --filter @stratiq/web start' : 'pnpm --filter @stratiq/web dev',
      url: 'http://localhost:3001',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
