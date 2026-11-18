import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (S1.4.2). They run against the local stack: Supabase local must be up
 * (`pnpm db:start`). Playwright starts the app and the website itself, or reuses `pnpm dev`.
 *
 * A second checkout (a git worktree) can run on other ports so two sets of servers don't collide:
 *   E2E_APP_PORT=3200 E2E_WEB_PORT=3201 pnpm test:e2e
 */
const CI = !!process.env.CI;
const appPort = Number(process.env.E2E_APP_PORT ?? 3000);
const webPort = Number(process.env.E2E_WEB_PORT ?? 3001);
const appUrl = `http://localhost:${appPort}`;
const webUrl = `http://localhost:${webPort}`;
process.env.E2E_APP_URL = appUrl;
process.env.E2E_WEB_URL = webUrl;

const next = (app: string, port: number) =>
  `pnpm --filter @stratiq/${app} exec next ${CI ? 'start' : 'dev'} --port ${port}`;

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
    baseURL: appUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: next('app', appPort),
      url: `${appUrl}/api/ping`,
      reuseExistingServer: !CI,
      timeout: 120_000,
      env: { APP_URL: appUrl, WEB_URL: webUrl },
    },
    {
      command: next('web', webPort),
      url: webUrl,
      reuseExistingServer: !CI,
      timeout: 120_000,
      env: { APP_URL: appUrl, WEB_URL: webUrl },
    },
  ],
});
