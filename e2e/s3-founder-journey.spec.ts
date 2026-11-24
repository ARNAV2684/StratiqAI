import { expect, test } from '@playwright/test';
import {
  STAFF_ADMIN,
  followLinkAndChoosePassword,
  localEnv,
  signIn,
  uniqueEmail,
  waitForEmail,
} from './app-helpers';

/**
 * S3.6.2 · The founder's whole road, as one test (S3's demo):
 *   website form → lead in the admin console (team alerted, founder thanked)
 *   → staff convert it to a client → the invite email arrives → the founder sets a password
 *   → the welcome email arrives → they land on the onboarding welcome page.
 *
 * It creates a lead, a company and a login, so it runs only in CI, against GitHub's throwaway
 * Supabase stack and its mail catcher (never the cloud project).
 */
const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:3001';
const APP = process.env.E2E_APP_URL ?? 'http://localhost:3000';

test.describe("the founder's road, end to end", () => {
  test.skip(!process.env.CI, 'Creates a lead, a company and a login: runs in CI only.');

  test('form → lead → convert → invite → set password → welcome → onboarding', async ({ page, browser }) => {
    // Two browsers, five emails and a server-side conversion: well past the default 60 seconds.
    test.setTimeout(180_000);
    const founder = uniqueEmail('founder');
    const company = `Journey E2E ${Date.now().toString(36)}`;
    const started = new Date(Date.now() - 2_000);

    // 1. The founder sends the website's early-access form.
    await page.goto(`${WEB}/early-access`);
    const form = page.getByTestId('early-access-form');
    await form.getByLabel('Your name').fill('Ada Founder');
    await form.getByLabel('Work email').fill(founder);
    await form.getByLabel('Company').fill(company);
    await form.getByLabel('Stage').selectOption('seed');
    await page.waitForTimeout(2200); // a submit within 2 seconds is treated as a bot
    const answer = page.waitForResponse((response) => response.url().endsWith('/api/early-access'));
    await page.getByRole('button', { name: 'Send' }).click();
    expect((await answer).status()).toBe(201);

    // 2. The founder is thanked and the team is alerted, with a link to the lead.
    const thanks = await waitForEmail(founder, /Thanks for your interest in StratiqAI/, { after: started });
    expect(thanks.text).toContain('The StratiqAI team');
    const teamInbox = localEnv().TEAM_INBOX || 'team@stratiqai.local';
    const alert = await waitForEmail(
      teamInbox,
      new RegExp(`New early-access request: Ada Founder at ${company}`),
      {
        after: started,
      },
    );
    expect(alert.link).toMatch(/\/admin\/leads\/[0-9a-f-]{36}$/);

    // 3. Staff open the lead in the admin console and convert it to a client.
    await signIn(page, STAFF_ADMIN, `${APP}/sign-in`);
    await expect(page).not.toHaveURL(/sign-in/);
    await page.goto(new URL(new URL(alert.link as string).pathname, APP).toString());
    await expect(page.getByRole('main')).toContainText(company);
    await page.getByLabel('Plan').selectOption('design-partner');
    await page.getByRole('button', { name: 'Convert and send invite' }).click();
    await expect(page).toHaveURL(/\/admin\/clients\/[0-9a-f-]{36}\?invited=1$/, { timeout: 30_000 });
    await expect(page.getByRole('main')).toContainText(company);

    // 4. The founder's invite arrives, in its own browser, and they choose a password.
    const invite = await waitForEmail(founder, /invited to StratiqAI/i, { after: started });
    expect(invite.link).toContain('/auth/confirm?token_hash=');
    expect(invite.text).toContain('The StratiqAI team');

    const theirs = await browser.newContext();
    const their = await theirs.newPage();
    await followLinkAndChoosePassword(their, invite.link!, 'founder-pass-2026', /Save password and continue/);

    // 5. A new company hasn't finished onboarding, so the founder lands on its first step, Welcome (S4).
    await expect(their).toHaveURL(/\/onboarding\/welcome$/, { timeout: 30_000 });
    await expect(their.getByRole('heading', { name: 'Welcome to StratiqAI' })).toBeVisible();
    await expect(their.getByRole('main')).toContainText(company);

    // 6. The welcome email follows, with the owner's "what happens next".
    const welcome = await waitForEmail(founder, new RegExp(`You're in: ${company} on StratiqAI`), {
      after: started,
    });
    expect(welcome.text).toContain('Connect QuickBooks and Stripe');
    expect(welcome.text).toContain('The StratiqAI team');
    expect(welcome.link).not.toBeNull();

    await theirs.close();
  });
});
