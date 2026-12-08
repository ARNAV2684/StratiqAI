import { expect, test } from '@playwright/test';

/**
 * S9.5.4 (S9 piece F) · The app's speed budget: every page shows its main numbers within 2.5 s with two years
 * of numbers (Arnav, 1 Dec 2026: "Under 2.5 seconds"), nothing jumps as it loads, and the JavaScript a page
 * downloads doesn't grow past its guard. The budget and the measured numbers are in
 * docs/design/app-speed-budget.md.
 *
 * Read only: the /design/real-run previews (Sample Co, the practice company's 24 months of rows and the
 * 24-month forecast), no sign-in, no database. The paint and script checks only mean something on a
 * production build: run it against `next start` with `E2E_APP_PROD=1` (the dev server is slower and heavier).
 */
const PRODUCTION_BUILD = !!process.env.CI || !!process.env.E2E_APP_PROD;

/** Largest paint, in milliseconds (Google's "good" line). */
const PAINT_BUDGET_MS = 2500;
/** Layout shift, as on the website. */
const SHIFT_BUDGET = 0.1;
/** Compressed JavaScript on first load: a "don't grow" guard over the 627 KB measured on 1 Dec 2026. */
const SCRIPT_GUARD_KB = 700;

const PAGES = [
  'command',
  'forecast',
  'health-check',
  'revenue',
  'spending',
  'alerts',
  'lab',
  'memory',
  'report',
  'visuals',
  'connections',
  'rows',
];

for (const p of PAGES) {
  test(`/design/real-run/${p} meets the speed budget`, async ({ page }) => {
    let scriptBytes = 0;
    page.on('response', async (response) => {
      if (response.request().resourceType() !== 'script') return;
      const sizes = await response
        .request()
        .sizes()
        .catch(() => null);
      if (sizes) scriptBytes += sizes.responseBodySize;
    });

    // Memory's privacy note has no preview page: its prefetch never ends, so the page would never look finished.
    await page.route('**/memory/privacy**', (r) => r.abort());
    await page.goto(`/design/real-run/${p}`, { waitUntil: 'networkidle' });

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
          setTimeout(() => resolve({ cls, lcp }), 400);
        }),
    );

    expect(vitals.cls, 'layout shift').toBeLessThanOrEqual(SHIFT_BUDGET);
    if (PRODUCTION_BUILD) {
      expect(vitals.lcp, 'largest contentful paint (ms)').toBeLessThanOrEqual(PAINT_BUDGET_MS);
      expect(scriptBytes, 'compressed JavaScript on first load (bytes)').toBeLessThanOrEqual(
        SCRIPT_GUARD_KB * 1024,
      );
    }
  });
}
