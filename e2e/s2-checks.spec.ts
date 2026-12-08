import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext } from '@playwright/test';

/**
 * S2.5.1, the checks for S2: every page passes the automated accessibility rules (axe, WCAG 2.1 A and AA)
 * in **Nova**, the dark look, too (the other specs check Glass, the light look), and reduced motion is
 * honoured: Nova's demo waits to be picked, the product clips don't play by themselves.
 * No sign-in: the app's pages here are the practice tour and the public screens.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:3001';

async function darkLook(context: BrowserContext) {
  // The same cookie the light/dark switch sets; cookies ignore the port, so it covers both apps.
  await context.addCookies([{ name: 'stratiq-mode', value: 'dark', domain: 'localhost', path: '/' }]);
}

const APP_PAGES = [
  '/design/app/command',
  '/design/app/lab',
  '/design/app/health-check',
  '/design/app/forecast',
  '/design/app/revenue',
  '/design/app/spending',
  '/design/app/alerts',
  '/design/app/memory',
  '/design/app/connections',
  '/design/app/report',
  '/design/app/visuals',
  '/design/app/ask',
  '/design/app/settings',
  '/design/intro/welcome',
  '/design/onboarding',
  '/sign-in',
  '/admin/sign-in',
];

/**
 * S9.5.3 (S9 piece F) · The real-run previews (a made-up company on real-shaped numbers, no sign-in): every
 * page, the screens before the first run, and piece F's states. Checked in both looks.
 */
const REAL_RUN_PAGES = [
  ...['command', 'lab', 'health-check', 'forecast', 'revenue', 'spending', 'alerts', 'memory'].map(
    (p) => `/design/real-run/${p}`,
  ),
  ...['connections', 'report', 'visuals', 'rows', 'still-reading', 'welcome'].map(
    (p) => `/design/real-run/${p}`,
  ),
  '/design/real-run/revenue?state=failed',
  '/design/real-run/command?state=partial',
  '/design/real-run/spending?state=broken',
  '/design/real-run/forecast?state=loading',
  '/design/real-run/still-reading?state=failed',
  // S9 piece G's states: an honest tag, nothing moved or landed, the first update.
  '/design/real-run/command?state=short',
  '/design/real-run/command?state=quiet',
  '/design/real-run/command?state=first',
];

const WEB_PAGES = [
  '/',
  '/how-it-works',
  '/product',
  '/security',
  '/pricing',
  '/about',
  '/blog',
  '/early-access',
];

test.describe('Glass (light) passes the accessibility check on the real-run previews', () => {
  for (const path of REAL_RUN_PAGES) {
    test(`app ${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page }).withTags(WCAG).exclude('canvas').analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
      ).toEqual([]);
    });
  }
});

test.describe('Nova (dark) passes the accessibility check', () => {
  for (const path of [...APP_PAGES, ...REAL_RUN_PAGES]) {
    test(`app ${path}`, async ({ page, context }) => {
      await darkLook(context);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page }).withTags(WCAG).exclude('canvas').analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
      ).toEqual([]);
    });
  }

  for (const path of WEB_PAGES) {
    test(`website ${path}`, async ({ page, context }) => {
      await darkLook(context);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`${WEB}${path}`);
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page }).withTags(WCAG).exclude('canvas').analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
      ).toEqual([]);
    });
  }
});

test.describe('reduced motion is honoured', () => {
  test.use({ reducedMotion: 'reduce' });

  test("Home's five-step demo waits to be picked", async ({ page }) => {
    await page.goto(`${WEB}/`);
    await page.locator('#demo').scrollIntoViewIfNeeded();
    await expect(page.getByText('Pick a chapter to see it.')).toBeVisible();
    await expect(page.getByRole('tab', { name: /Connect/ })).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(8000); // longer than one chapter: it must not move on by itself
    await expect(page.getByRole('tab', { name: /Connect/ })).toHaveAttribute('aria-selected', 'true');
  });

  test("the Product page's clips show their still and wait for play", async ({ page }) => {
    await page.goto(`${WEB}/product`);
    const first = page.locator('video').first();
    await first.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    expect(await first.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await expect(page.getByRole('button', { name: /^Play: / }).first()).toBeVisible();
  });
});
