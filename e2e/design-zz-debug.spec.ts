import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const url = process.env.DEBUG_URL ?? '/design';

test('debug', async ({ page }) => {
  await page.goto(url);
  await page.waitForTimeout(800);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  for (const v of results.violations)
    console.log(
      'AXE',
      v.id,
      v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')} :: ${n.failureSummary?.slice(0, 200)}`),
    );
  await page.screenshot({
    path: (process.env.SHOT_DIR ?? 'test-results') + '/design-desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const wide = await page.evaluate(() => {
    const out: string[] = [];
    const vw = document.documentElement.clientWidth;
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 2 && r.width > 0 && !el.closest('.sq-table__scroll') && !el.closest('.sq-sr-only'))
        out.push(
          `${el.tagName}.${String((el as HTMLElement).className).slice(0, 50)} right=${Math.round(r.right)} w=${Math.round(r.width)}`,
        );
    }
    return out.slice(0, 25);
  });
  console.log('WIDE', wide.join('\n'));
  console.log(
    'SCROLLW',
    await page.evaluate(() =>
      [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
        document.body.scrollWidth,
      ].join(','),
    ),
  );
  await page.screenshot({
    path: (process.env.SHOT_DIR ?? 'test-results') + '/design-phone.png',
    fullPage: true,
  });
});
