import { expect, test } from '@playwright/test';

/**
 * W2.3.2: every address of the old site reaches its new home in one hop.
 * The table is docs/website/url-plan.md; the redirects live in apps/web/next.config.ts.
 */
const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:3001';

const redirects: [from: string, to: string, status: 307 | 308][] = [
  ['/platform', '/product', 308],
  ['/getearlyaccess', '/early-access', 308],
  ['/privacypolicy', '/legal/privacy', 308],
  ['/termsofservice', '/legal/terms', 308],
  ['/cookiepolicy', '/legal/cookies', 308],
  ['/thanks', '/early-access', 308],
  ['/eula', '/legal/terms', 307],
  ['/simulator', '/product', 307],
  ['/sample-report', '/product', 307],
  ['/blog/smart-funding-ai-capital-stack', '/blog', 307],
  ['/blog/cash-flow-score', '/blog', 307],
  ['/blog/ai-native-finance-tools', '/blog', 307],
  ['/contact', '/early-access', 308],
  ['/get-early-access', '/early-access', 308],
  ['/privacy', '/legal/privacy', 308],
  ['/terms', '/legal/terms', 308],
  ['/cookies', '/legal/cookies', 308],
];

// Addresses that the old site had and the new site keeps as they are.
const kept = [
  '/',
  '/pricing',
  '/blog',
  '/blog/runway-not-safety',
  '/blog/five-metrics-youre-misusing',
  '/blog/modeling-first-10-hires',
  '/blog/capital-efficiency-flywheel',
];

test.describe('old addresses', () => {
  for (const [from, to, status] of redirects) {
    test(`${from} → ${to} (${status})`, async ({ request }) => {
      const hop = await request.get(`${WEB}${from}`, { maxRedirects: 0 });
      expect(hop.status()).toBe(status);
      expect(new URL(hop.headers()['location']!, WEB).pathname).toBe(to);

      // One hop only: the destination answers 200 itself.
      const landed = await request.get(`${WEB}${to}`, { maxRedirects: 0 });
      expect(landed.status()).toBe(200);
    });
  }

  for (const path of kept) {
    test(`${path} is kept`, async ({ request }) => {
      const response = await request.get(`${WEB}${path}`, { maxRedirects: 0 });
      expect(response.status()).toBe(200);
    });
  }

  test('old plan links keep working: /getearlyaccess?plan=design pre-selects Design Partner', async ({
    page,
  }) => {
    await page.goto(`${WEB}/getearlyaccess?plan=design`);
    await expect(page).toHaveURL(/\/early-access\?plan=design$/);
    await expect(page.getByLabel('Plan you are interested in')).toHaveValue('design-partner');
  });

  test('a blog address that never existed answers 404', async ({ request }) => {
    const response = await request.get(`${WEB}/blog/not-a-post`, { maxRedirects: 0 });
    expect(response.status()).toBe(404);
  });
});
