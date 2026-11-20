import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * W2.4.1: every page of the website loads, has one h1, passes the automated accessibility rules
 * and does not scroll sideways on a phone. The budget is in docs/website/seo.md.
 */
const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:3001';
// LCP and JavaScript weight only mean something on the production build (CI runs `next start`).
const PRODUCTION_BUILD = !!process.env.CI || !!process.env.E2E_WEB_PROD;

/**
 * Pages whose look needs more than the default 300 KB of compressed JavaScript, each with its own allowance
 * in KB (S2.5.2; Arnav, 21 Nov 2026: "if it is needed on that specific page, make a specific special
 * alliance [allowance] for it", "UI should not sacrifice"). Home carries Nova's 3D orb (about 237 KB).
 * Raise an allowance when a page needs it; record why in docs/website/seo.md.
 */
const SCRIPT_ALLOWANCE: Record<string, number> = { '/': 500 };

const pages = [
  { path: '/', h1: 'The AI CFO for founders who don’t speak finance.' },
  { path: '/how-it-works', h1: 'How StratiqAI works' },
  { path: '/product', h1: 'What StratiqAI does in version 1' },
  { path: '/security', h1: 'How we look after your data' },
  { path: '/pricing', h1: 'Pricing' },
  { path: '/about', h1: 'About StratiqAI' },
  { path: '/blog', h1: 'Blog' },
  { path: '/blog/runway-not-safety', h1: 'Runway ≠ Safety: Why Burn Rate Alone Can Fool Founders' },
  { path: '/blog/five-metrics-youre-misusing', h1: /^The 5 Startup Metrics/ },
  { path: '/blog/modeling-first-10-hires', h1: /^Modeling Your First 10 Hires/ },
  { path: '/blog/capital-efficiency-flywheel', h1: /^The Capital Efficiency Flywheel/ },
  { path: '/early-access', h1: 'Get early access' },
  { path: '/legal/privacy', h1: 'Privacy policy' },
  { path: '/legal/terms', h1: 'Terms of service' },
  { path: '/legal/cookies', h1: 'Cookie policy' },
] as const;

test.describe('website pages', () => {
  const titles = new Map<string, string>();

  for (const { path, h1 } of pages) {
    test.describe(path, () => {
      test('loads with one h1, a title and a description', async ({ page }) => {
        const response = await page.goto(`${WEB}${path}`);
        expect(response?.status()).toBe(200);

        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);

        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        const title = await page.title();
        expect(title).toMatch(/StratiqAI/);
        expect(title.length).toBeLessThanOrEqual(110);
        for (const [otherPath, otherTitle] of titles) {
          expect(title, `${path} and ${otherPath} share a title`).not.toBe(otherTitle);
        }
        titles.set(path, title);

        const description = await page.locator('meta[name="description"]').getAttribute('content');
        expect(description?.length ?? 0).toBeGreaterThan(20);
        // Blog posts use the author's own summary, which may run longer than a search result shows.
        expect(description!.length).toBeLessThanOrEqual(path.startsWith('/blog/') ? 300 : 160);

        await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
        await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);

        // Landmarks every page shares.
        await expect(page.getByRole('banner')).toBeVisible();
        await expect(page.getByRole('main')).toBeVisible();
        await expect(page.getByRole('contentinfo')).toContainText('NeuraCraft LLC');
      });

      test('has no accessibility violations (axe, WCAG 2.1 A and AA)', async ({ page }) => {
        await page.goto(`${WEB}${path}`);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
          .analyze();
        expect(
          results.violations.map(
            (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
          ),
        ).toEqual([]);
      });

      test('does not scroll sideways at 375px wide', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 800 });
        await page.goto(`${WEB}${path}`);
        const { scrollWidth, clientWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth);

        // Also clean at phone width, where the menu replaces the link row.
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        expect(results.violations.map((v) => v.id)).toEqual([]);
      });

      test('meets the speed budget', async ({ page }) => {
        const webHost = new URL(WEB).host;
        const thirdParty: string[] = [];
        let scriptBytes = 0;
        page.on('request', (request) => {
          const url = new URL(request.url());
          if (url.protocol.startsWith('http') && url.host !== webHost) thirdParty.push(request.url());
        });
        page.on('response', async (response) => {
          if (response.request().resourceType() !== 'script') return;
          const sizes = await response
            .request()
            .sizes()
            .catch(() => null);
          if (sizes) scriptBytes += sizes.responseBodySize;
        });

        await page.goto(`${WEB}${path}`, { waitUntil: 'networkidle' });

        const vitals = await page.evaluate(
          () =>
            new Promise<{ cls: number; lcp: number }>((resolve) => {
              let cls = 0;
              let lcp = 0;
              new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                  const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
                  if (!shift.hadRecentInput) cls += shift.value;
                }
              }).observe({ type: 'layout-shift', buffered: true });
              new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) lcp = Math.max(lcp, entry.startTime);
              }).observe({ type: 'largest-contentful-paint', buffered: true });
              setTimeout(() => resolve({ cls, lcp }), 300);
            }),
        );

        expect(thirdParty, 'no requests to other hosts while analytics is off').toEqual([]);
        expect(vitals.cls, 'layout shift').toBeLessThanOrEqual(0.1);

        if (PRODUCTION_BUILD) {
          expect(vitals.lcp, 'largest contentful paint (ms)').toBeLessThanOrEqual(2500);
          expect(scriptBytes, 'compressed JavaScript on first load (bytes)').toBeLessThanOrEqual(
            (SCRIPT_ALLOWANCE[path] ?? 300) * 1024,
          );
        }
      });
    });
  }
});

test.describe('website shell', () => {
  test('the skip link is the first thing a keyboard reaches and moves focus to the content', async ({
    page,
  }) => {
    await page.goto(`${WEB}/`);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#content$/);
  });

  test('the header links reach every main page', async ({ page }) => {
    await page.goto(`${WEB}/`);
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const [name, heading] of [
      ['How it works', 'How StratiqAI works'],
      ['Product', 'What StratiqAI does in version 1'],
      ['Security', 'How we look after your data'],
      ['Pricing', 'Pricing'],
      ['Blog', 'Blog'],
    ] as const) {
      await nav.getByRole('link', { name, exact: true }).first().click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    }
    await nav.getByRole('link', { name: 'Get early access' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Get early access');
  });

  test('the phone menu opens without JavaScript tricks and lists the pages', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(`${WEB}/`);
    await page.getByText('Menu', { exact: true }).click();
    const menu = page.locator('details.menu');
    await expect(menu.getByRole('link', { name: 'Pricing' })).toBeVisible();
    await menu.getByRole('link', { name: 'Pricing' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pricing');
  });

  test('the footer names the legal entity and links the legal pages', async ({ page }) => {
    await page.goto(`${WEB}/`);
    const footer = page.getByRole('contentinfo');
    await expect(footer).toContainText('NeuraCraft LLC, Chicago, Illinois');
    for (const name of ['Privacy policy', 'Terms of service', 'Cookie policy']) {
      await expect(footer.getByRole('link', { name })).toBeVisible();
    }
  });

  test('an unknown address answers 404 with a helpful page', async ({ page }) => {
    const response = await page.goto(`${WEB}/no-such-page`);
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("We can't find that page");
    await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  test('the legal pages are marked DRAFT and kept out of search results', async ({ page }) => {
    for (const path of ['/legal/privacy', '/legal/terms', '/legal/cookies']) {
      await page.goto(`${WEB}${path}`);
      await expect(page.getByRole('note', { name: 'Draft' })).toContainText('DRAFT');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    }
  });

  test('no cookie notice and no cookies while analytics is off', async ({ page, context }) => {
    test.skip(!!process.env.NEXT_PUBLIC_POSTHOG_KEY, 'analytics is switched on in this environment');
    await page.goto(`${WEB}/`);
    await expect(page.getByRole('region', { name: 'Cookies and analytics' })).toHaveCount(0);
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe('the honesty rule', () => {
  // The site may only claim what V1 does. These words are on the old site and must not come back.
  const banned = [
    /plaid/i,
    /google sheets/i,
    /\bexcel\b/i,
    /risk radar/i,
    /3-statement/i,
    /three-statement/i,
    /50\+ founders/i,
    /spots? (remaining|left)/i,
    /soc 2 (type|certified|compliant)/i,
    /real-time/i,
    /august 2026/i,
  ];

  // Blog posts are general advice in the author's own words ("track real-time net burn"), so they
  // are held to the product claims only. Posts that make those are held back, not published.
  const bannedInPosts = [/plaid/i, /risk radar/i, /twilio/i, /phone line/i, /soc 2/i, /google sheets/i];

  for (const { path } of pages) {
    test(`${path} makes no claim beyond version 1`, async ({ page }) => {
      await page.goto(`${WEB}${path}`);
      const text = await page.getByRole('main').innerText();
      const patterns = path.startsWith('/blog/') ? bannedInPosts : banned;
      for (const pattern of patterns) expect(text, `${path} mentions ${pattern}`).not.toMatch(pattern);
    });
  }

  // Prices stay hidden until DEC-16 is agreed with the owner (Arnav, ST6). See src/lib/plans.ts.
  test('pricing shows the three plans, no prices until the owner agrees them, and no scarcity', async ({
    page,
  }) => {
    for (const path of ['/pricing', '/']) {
      await page.goto(`${WEB}${path}`);
      // Home shows the live product on a practice company's books (S2.7.1, marked data-practice): its dollar
      // figures are the company's, not our prices, so they are left out of this check.
      const text = await page.getByRole('main').evaluate((main) => {
        const copy = main.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('[data-practice]').forEach((n) => n.remove());
        return copy.textContent ?? '';
      });
      expect(text, `${path} shows a price`).not.toMatch(/\$\d{3}\b/);
    }
    await page.goto(`${WEB}/pricing`);
    for (const plan of ['design-partner', 'early-bird', 'standard'])
      await expect(page.locator(`[data-plan="${plan}"]`)).toBeVisible();
    await expect(page.getByRole('main')).toContainText('we agree your plan and price with you');
  });

  test('security says "building to SOC 2 controls" and gives no date', async ({ page }) => {
    await page.goto(`${WEB}/security`);
    const main = page.getByRole('main');
    await expect(main).toContainText('We are building to SOC 2 controls. We are not certified yet');
    expect(await main.innerText()).not.toMatch(/Q[1-4] 20\d\d/);
  });
});

test.describe('SEO files', () => {
  test('sitemap.xml lists the pages and published posts, and leaves out drafts and held posts', async ({
    request,
  }) => {
    const response = await request.get(`${WEB}/sitemap.xml`);
    expect(response.status()).toBe(200);
    const xml = await response.text();
    for (const path of [
      '/how-it-works',
      '/product',
      '/security',
      '/pricing',
      '/about',
      '/blog',
      '/early-access',
    ]) {
      expect(xml).toContain(`${path}</loc>`);
    }
    expect(xml).toContain('/blog/runway-not-safety</loc>');
    expect(xml).not.toContain('/legal/');
    expect(xml).not.toContain('ai-native-finance-tools');
  });

  test('robots.txt allows the site, blocks /api/ and points to the sitemap', async ({ request }) => {
    const response = await request.get(`${WEB}/robots.txt`);
    expect(response.status()).toBe(200);
    const text = await response.text();
    expect(text).toMatch(/Allow: \//);
    expect(text).toMatch(/Disallow: \/api\//);
    expect(text).toMatch(/Sitemap: .*\/sitemap\.xml/);
  });

  test('the social image is a 1200 × 630 PNG', async ({ page, request }) => {
    await page.goto(`${WEB}/`);
    const src = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(src).toBeTruthy();
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    const image = await request.get(new URL(new URL(src!).pathname + new URL(src!).search, WEB).toString());
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/png');
  });
});
