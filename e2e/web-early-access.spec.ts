import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { STAFF_ADMIN, localEnv, signIn, uniqueEmail, waitForEmail } from './app-helpers';

/**
 * W2.2: the early-access form. The form posts to the website's own /api/early-access route,
 * which forwards to the app's POST /api/leads (contract: docs/api/leads.md).
 *
 * The app's /api/leads belongs to the accounts lane and may not exist yet. Everything except the
 * last block runs without it (the forwarding answer is stubbed in the browser). The last block,
 * "submit → 201" for real, skips itself with a reason until the app answers on /api/leads.
 */
const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:3001';
const APP = process.env.E2E_APP_URL ?? 'http://localhost:3000';

async function fillRequired(page: Page) {
  await page.getByTestId('early-access-form').getByLabel('Your name').fill('Ada Founder');
  await page.getByTestId('early-access-form').getByLabel('Work email').fill('ada@example.com');
  await page.getByTestId('early-access-form').getByLabel('Company').fill('Example Co');
  await page.getByTestId('early-access-form').getByLabel('Stage').selectOption('seed');
}

const stubRoute = (page: Page, status: number, body: unknown) =>
  page.route('**/api/early-access', (route) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }),
  );

test.describe('early-access form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${WEB}/early-access`);
    await expect(page.getByTestId('early-access-form')).toBeVisible();
  });

  test('every field has a label, and the honeypot is hidden from people', async ({ page }) => {
    for (const label of [
      'Your name',
      'Work email',
      'Company',
      'Stage',
      'Plan you are interested in',
      'How did you hear about us?',
      'What is your biggest finance challenge right now?',
      "I'm open to signing a non-binding letter of intent",
    ]) {
      await expect(page.getByTestId('early-access-form').getByLabel(label)).toBeVisible();
    }
    const honeypot = page.locator('input[name="website"]');
    await expect(honeypot).toHaveCount(1);
    await expect(honeypot).not.toBeInViewport();
    await expect(honeypot).toHaveAttribute('tabindex', '-1');
  });

  test('an empty submit shows a message under each required field and focuses the first', async ({
    page,
  }) => {
    let sent = false;
    await page.route('**/api/early-access', (route) => {
      sent = true;
      return route.abort();
    });
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(page.getByText('Enter your name.')).toBeVisible();
    await expect(page.getByText('Enter your work email.')).toBeVisible();
    await expect(page.getByText('Enter your company name.')).toBeVisible();
    await expect(page.getByText('Choose the stage closest to yours.')).toBeVisible();
    await expect(page.getByTestId('early-access-form').getByLabel('Your name')).toBeFocused();
    await expect(page.getByTestId('early-access-form').getByLabel('Your name')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await expect(page.getByTestId('early-access-form').getByLabel('Your name')).toHaveAttribute(
      'aria-describedby',
      /name-error/,
    );
    expect(sent).toBe(false);

    // The error state is accessible too.
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  test('a bad email gets a plain-English message', async ({ page }) => {
    await fillRequired(page);
    await page.getByTestId('early-access-form').getByLabel('Work email').fill('ada-at-example');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Enter your work email, like name@company.com.')).toBeVisible();
    await expect(page.getByTestId('early-access-form').getByLabel('Work email')).toBeFocused();
  });

  test('sends exactly the contract fields, then shows the thank-you message', async ({ page }) => {
    let body: Record<string, unknown> | undefined;
    await page.route('**/api/early-access', async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' });
    });

    const before = Date.now();
    await fillRequired(page);
    await page
      .getByTestId('early-access-form')
      .getByLabel('Plan you are interested in')
      .selectOption('early-bird');
    await page.getByTestId('early-access-form').getByLabel('How did you hear about us?').fill('A friend');
    await page
      .getByTestId('early-access-form')
      .getByLabel('What is your biggest finance challenge right now?')
      .fill('Knowing our runway.');
    await page
      .getByTestId('early-access-form')
      .getByLabel("I'm open to signing a non-binding letter of intent")
      .check();
    await page.getByRole('button', { name: 'Send' }).click();

    const thanks = page.getByTestId('early-access-thanks');
    await expect(thanks).toContainText('Thanks. We have your details.');
    await expect(thanks).toContainText('A person from our team will reply by email.');
    await expect(thanks).toBeFocused();
    await expect(page.getByTestId('early-access-form')).toHaveCount(0);

    expect(body).toMatchObject({
      name: 'Ada Founder',
      work_email: 'ada@example.com',
      company: 'Example Co',
      stage: 'seed',
      plan_interest: 'early-bird',
      heard_from: 'A friend',
      challenge: 'Knowing our runway.',
      loi_interest: true,
      website: '',
    });
    expect(Object.keys(body!).sort()).toEqual(
      [
        'challenge',
        'company',
        'heard_from',
        'loi_interest',
        'name',
        'plan_interest',
        'stage',
        'started_at',
        'website',
        'work_email',
      ].sort(),
    );
    // started_at is when the form was first shown, in milliseconds.
    expect(body!.started_at).toEqual(expect.any(Number));
    expect(body!.started_at as number).toBeGreaterThan(before - 60_000);
    expect(body!.started_at as number).toBeLessThanOrEqual(Date.now());
  });

  test('when the lead cannot be delivered, it says so kindly, offers email and keeps the answers', async ({
    page,
  }) => {
    await stubRoute(page, 502, { ok: false, error: 'unavailable' });
    await fillRequired(page);
    await page.getByRole('button', { name: 'Send' }).click();

    const problem = page.getByTestId('early-access-problem');
    await expect(problem).toContainText("We couldn't send this. Your answers are still here.");
    await expect(problem.getByRole('link')).toHaveAttribute('href', /^mailto:/);
    await expect(problem).toBeFocused();
    await expect(page.getByTestId('early-access-form').getByLabel('Your name')).toHaveValue('Ada Founder');
    await expect(page.getByTestId('early-access-form').getByLabel('Company')).toHaveValue('Example Co');
    await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled();
  });

  test('a network failure gets the same friendly message', async ({ page }) => {
    await page.route('**/api/early-access', (route) => route.abort());
    await fillRequired(page);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByTestId('early-access-problem')).toContainText("We couldn't send this.");
  });

  test('field errors from the app are shown under the field', async ({ page }) => {
    await stubRoute(page, 400, {
      ok: false,
      errors: { work_email: 'Use your work email, not a personal one.' },
    });
    await fillRequired(page);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Use your work email, not a personal one.')).toBeVisible();
    await expect(page.getByTestId('early-access-form').getByLabel('Work email')).toBeFocused();
  });

  test('too many tries gets its own message', async ({ page }) => {
    await stubRoute(page, 429, { ok: false, error: 'Too many requests' });
    await fillRequired(page);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByTestId('early-access-problem')).toContainText('Wait a minute, then try again.');
  });

  test('?plan= from the pricing page pre-selects the plan', async ({ page }) => {
    await page.goto(`${WEB}/pricing`);
    await page.getByRole('link', { name: 'Apply as a Design Partner' }).click();
    await expect(page).toHaveURL(/\/early-access\?plan=design-partner$/);
    await expect(page.getByTestId('early-access-form').getByLabel('Plan you are interested in')).toHaveValue(
      'design-partner',
    );
  });
});

test.describe("the website's own /api/early-access route", () => {
  const good = {
    name: 'Ada Founder',
    work_email: 'ada@example.com',
    company: 'Example Co',
    stage: 'seed',
    loi_interest: false,
    website: '',
    started_at: Date.now() - 10_000,
  };

  test('rejects a bad lead with field messages before anything is forwarded', async ({ request }) => {
    const response = await request.post(`${WEB}/api/early-access`, { data: { ...good, work_email: 'nope' } });
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.errors.work_email).toBeTruthy();
  });

  test('rejects a body that is not JSON', async ({ request }) => {
    const response = await request.post(`${WEB}/api/early-access`, {
      headers: { 'content-type': 'application/json' },
      data: 'not json',
    });
    expect(response.status()).toBe(400);
  });

  test('answers a filled honeypot with 201 and stores nothing', async ({ request }) => {
    const response = await request.post(`${WEB}/api/early-access`, {
      data: { ...good, website: 'https://spam.example' },
    });
    expect(response.status()).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
  });
});

test.describe('early access, end to end with the app', () => {
  // A real submit stores a lead and sends emails, so it runs only against CI's throwaway database.
  test.skip(!process.env.CI, 'Writes a lead to the database: runs in CI only.');

  /** True when the app already answers on POST /api/leads (built by the accounts lane, S3.3). */
  async function leadsApiIsThere(): Promise<boolean> {
    try {
      // An empty body can never be stored. A real endpoint answers 400 with field errors
      // (or 201 if it reads the missing started_at as a bot, or 429). No route answers 404 or 405.
      const response = await fetch(`${APP}/api/leads`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(5000),
      });
      return [400, 201, 429].includes(response.status);
    } catch {
      return false;
    }
  }

  test('submit → 201 → thank-you', async ({ page }) => {
    test.skip(
      !(await leadsApiIsThere()),
      `${APP}/api/leads is not there yet (accounts lane, S3.3). The form shows its "we couldn't send this" state until it is.`,
    );

    await page.goto(`${WEB}/early-access`);
    await fillRequired(page);
    await page
      .getByTestId('early-access-form')
      .getByLabel('Work email')
      .fill(`e2e+${Date.now()}@example.com`);
    await page
      .getByTestId('early-access-form')
      .getByLabel('How did you hear about us?')
      .fill('Playwright end-to-end test');

    // The app treats a submit faster than 2 seconds after the form appeared as a bot.
    await page.waitForTimeout(2200);

    const answer = page.waitForResponse((response) => response.url().endsWith('/api/early-access'));
    await page.getByRole('button', { name: 'Send' }).click();
    expect((await answer).status()).toBe(201);
    await expect(page.getByTestId('early-access-thanks')).toContainText('Thanks. We have your details.');
  });

  // W2.2.3: the whole path, website form → lead in the admin console → team email → auto-reply.
  test('a real submit reaches the admin console, alerts the team and thanks the founder', async ({
    page,
  }) => {
    test.skip(!(await leadsApiIsThere()), `${APP}/api/leads is not answering, so the path can't run.`);

    const email = uniqueEmail('web');
    const company = `Website E2E ${Date.now().toString(36)}`;
    const started = new Date(Date.now() - 2_000);

    await page.goto(`${WEB}/early-access`);
    await fillRequired(page);
    const form = page.getByTestId('early-access-form');
    await form.getByLabel('Work email').fill(email);
    await form.getByLabel('Company').fill(company);
    await page.waitForTimeout(2200); // a submit within 2 seconds is treated as a bot
    const answer = page.waitForResponse((response) => response.url().endsWith('/api/early-access'));
    await page.getByRole('button', { name: 'Send' }).click();
    expect((await answer).status()).toBe(201);

    const thanks = await waitForEmail(email, /Thanks for your interest in StratiqAI/, { after: started });
    expect(thanks.html).toContain('Thanks, Ada.');

    const teamInbox = localEnv().TEAM_INBOX || 'team@stratiqai.local';
    const alert = await waitForEmail(
      teamInbox,
      new RegExp(`New early-access request: Ada Founder at ${company}`),
      {
        after: started,
      },
    );
    expect(alert.link).toMatch(/\/admin\/leads\/[0-9a-f-]{36}$/);

    await signIn(page, STAFF_ADMIN, `${APP}/sign-in`);
    await expect(page).not.toHaveURL(/sign-in/);
    await page.goto(alert.link as string);
    await expect(page.getByRole('main')).toContainText(company);
    await expect(page.getByRole('main')).toContainText(email);
  });

  test('while the app has no /api/leads, a real submit shows the friendly fallback', async ({ page }) => {
    test.skip(await leadsApiIsThere(), `${APP}/api/leads exists, so the fallback is not expected.`);

    await page.goto(`${WEB}/early-access`);
    await fillRequired(page);
    const answer = page.waitForResponse((response) => response.url().endsWith('/api/early-access'));
    await page.getByRole('button', { name: 'Send' }).click();
    expect((await answer).status()).toBe(502);
    await expect(page.getByTestId('early-access-problem')).toContainText("We couldn't send this.");
    await expect(page.getByTestId('early-access-problem').getByRole('link')).toHaveAttribute(
      'href',
      /^mailto:/,
    );
  });
});
