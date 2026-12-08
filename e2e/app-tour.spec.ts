import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * The practice tour (S2.2.5): every app screen renders on the practice run with Nova's shell, and passes
 * the automated accessibility check (axe, WCAG 2.1 A and AA). No sign-in: the tour only shows the
 * made-up practice company. The signed-in app shows the same screens (app-auth covers the guard).
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const SCREENS: [string, RegExp][] = [
  ['command', /^Hi/],
  ['lab', /What if/],
  ['health-check', /How healthy is the business/],
  ['forecast', /Will the money last/],
  ['revenue', /Recurring revenue/],
  ['spending', /Where the money goes/],
  ['alerts', /What needs you/],
  ['memory', /What Nova remembers/],
  ['connections', /Where your numbers come from/],
  ['report', /October 2026 investor update/],
  ['visuals', /Visual Lab/],
  ['ask', /Ask Nova/],
  ['settings', /Settings/],
];

test.describe('practice tour', () => {
  for (const [slug, heading] of SCREENS) {
    test(`${slug} renders and passes the accessibility check`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/design/app/${slug}`);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(WCAG).exclude('canvas').analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
      ).toEqual([]);
    });
  }

  // The redesign (step 4): the headline sentence moved under the greeting.
  test('the Command Center says until when the money lasts', async ({ page }) => {
    await page.goto('/design/app/command');
    await expect(page.locator('.page-head')).toContainText(
      'Your money never runs out on the forecast (cash-flow positive by October 2027).',
    );
  });

  // S11.4.1: the answer is Nova's real, checked answer from the practice run (the free stand-in on the tour),
  // so it carries the "practice mode" note (Arnav, 2 Dec 2026) where the canned answer said "Demo answer".
  test('Ask Nova opens, answers from the run and marks the answer as practice mode', async ({ page }) => {
    await page.goto('/design/app/command');
    await page.waitForLoadState('networkidle'); // the page is interactive once hydrated
    await page.getByRole('button', { name: 'Search or ask Nova' }).click();
    await page.getByRole('combobox', { name: 'Search or ask Nova' }).fill('How long will our money last?');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Ask Nova' });
    await expect(dialog).toBeVisible();
    const answer = dialog.getByRole('article', { name: 'Nova’s answer' });
    await expect(answer.getByText(/October 2027/).first()).toBeVisible();
    await expect(answer.getByText('Practice mode: a simpler answer, same checked numbers.')).toBeVisible();
    await expect(dialog.getByText('Nova reads your numbers. It never changes your books.')).toBeVisible();
  });

  test('the hire input changes the answer', async ({ page }) => {
    await page.goto('/design/app/lab');
    await page.waitForLoadState('networkidle');
    // S10 chunk E: any number of people, as a trial run (was a 1/2/3 choice from pre-worked hires).
    await page.getByRole('spinbutton', { name: 'How many people' }).fill('3');
    await expect(
      page.getByText(/With 3 people from March 2027, your money lasts until August 2027/),
    ).toBeVisible();
  });
});

test.describe("Nova's intro on the practice run", () => {
  test('Wake shows the morning message and passes the accessibility check', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/design/intro/welcome');
    await expect(page.getByRole('heading', { level: 1, name: 'Your CFO messages you first.' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Your money never runs out on the forecast/ }),
    ).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG).exclude('canvas').analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  test("Wake's 'Open today's briefing' goes to Boot", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/design/intro/welcome');
    await expect(page.getByRole('link', { name: /read the books/i })).toHaveCount(0);
    await page.getByRole('button', { name: 'Open today’s briefing' }).click();
    await expect(page).toHaveURL(/\/design\/intro\/boot$/);
  });

  test('Boot is a loading screen: it reads the books, then opens the Command Center by itself', async ({
    page,
  }) => {
    await page.goto('/design/intro/boot');
    await expect(page.getByRole('heading', { level: 1, name: 'Nova is reading your books' })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG).exclude('canvas').analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
    await expect(page.getByText('933 ledger lines')).toBeVisible();
    await expect(page.getByRole('button', { name: /Start my briefing/ })).toHaveCount(0);
    await expect(page).toHaveURL(/\/design\/app\/command$/, { timeout: 15_000 });
  });
});
