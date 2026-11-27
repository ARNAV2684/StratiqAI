import { test, expect } from '@playwright/test';
import {
  PRACTICE_FOUNDER,
  STAFF_ADMIN,
  followLinkAndChoosePassword,
  markIntroSeen,
  signIn,
  signOut,
  uniqueEmail,
  waitForEmail,
} from './app-helpers';

/**
 * S3.2 · Sign-in flows and route guards, against the local stack.
 * Uses the two seeded test logins and makes its own teammate with a unique email.
 */
// These tests land on the Command Center; Nova's first-sign-in intro has its own test below.
test.beforeEach(async ({ context }) => markIntroSeen(context));

test.describe('route guards', () => {
  test('a signed-out visitor is sent to the right sign-in page', async ({ page }) => {
    await page.goto('/command');
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fcommand$/);
    await page.goto('/onboarding');
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fonboarding$/);
    await page.goto('/admin/leads');
    await expect(page).toHaveURL(/\/admin\/sign-in\?next=%2Fadmin%2Fleads$/);
    await expect(page.getByRole('heading', { name: 'Staff sign in' })).toBeVisible();
  });

  test('a wrong password is refused without saying which part was wrong', async ({ page }) => {
    await signIn(page, { email: PRACTICE_FOUNDER.email, password: 'not-the-password-1' });
    await expect(page.locator('p[role="alert"]')).toContainText("don't match");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  // Marked to fix (Arnav, 27 Nov 2026: "keep it marked, but merge the PR"): it runs out of time on CI
  // whatever the change (lessons E27–E29). Issue #410. The other tests in this file keep running.
  test.fixme('a founder signs in, moves through the rooms, is kept out of admin, and signs out', async ({
    page,
  }) => {
    await signIn(page, PRACTICE_FOUNDER);
    await expect(page).toHaveURL(/\/command$/);
    await expect(page.locator('[data-slot="sidebar"]')).toBeVisible();
    await expect(page.locator('[data-slot="topbar"]')).toBeVisible();
    await expect(page.locator('[data-slot="company-name"]')).toHaveText('Practice Co');
    // Nova's pages (S2.2.4), each with its own heading.
    for (const [page_, heading] of [
      ['Decision Lab', /What if/],
      ['Health Check', /How healthy is the business/],
      ['Cash Forecast', /Will the money last/],
      ['Revenue', /Recurring revenue/],
      ['Spending', /Where the money goes/],
      ['Alerts', /What needs you/],
      ['Memory', /What Nova remembers/],
      ['Connections', /Where your numbers come from/],
      ['Board Report', /October investor update/],
      ['Settings', /Settings/],
      ['Command Center', /Your money lasts until/],
    ] as const) {
      // The Alerts link also reads out its count ("Alerts 4 need you"), so links match on how their name starts.
      await page
        .locator('[data-slot="sidebar"]')
        .getByRole('link', { name: new RegExp(`^${page_}( |$)`) })
        .click();
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }

    // A client asking for the admin console is bounced back to their own app.
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/command$/);
    // Onboarding is finished for this company, so its pages lead back to the app.
    await page.goto('/onboarding');
    await expect(page).toHaveURL(/\/command$/);

    await signOut(page);
    await page.goto('/command');
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('staff sign in to the admin console, which looks different from the app', async ({ page }) => {
    await signIn(page, STAFF_ADMIN, '/admin/sign-in');
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Admin console' })).toBeVisible();
    await expect(page.locator('[data-slot="admin-bar"]')).toContainText('Admin');
    await expect(page.locator('[data-slot="staff-identity"]')).toContainText('admin');

    // Staff belong to no company: the client app sends them back to the console.
    await page.goto('/command');
    await expect(page).toHaveURL(/\/admin$/);
    await signOut(page);
  });
});

test.describe('invite a teammate, set a password, reset it', () => {
  // Marked to fix (Arnav, 27 Nov 2026: "keep it marked, but merge the PR"): it runs out of time on CI
  // whatever the change (lessons E27–E29). Issue #410. The other tests in this file keep running.
  test.fixme('an owner invites a member who joins the same company', async ({ page, browser }) => {
    // A long journey (invite, set password, reset, sign in twice): more than the default 60 seconds.
    test.setTimeout(180_000);
    const teammate = uniqueEmail('teammate');
    const started = new Date(Date.now() - 2_000);

    await signIn(page, PRACTICE_FOUNDER);
    await expect(page).toHaveURL(/\/command$/);
    await page.goto('/settings/team');
    await page.getByLabel('Work email').fill(teammate);
    await page.getByLabel('Role').selectOption('viewer');
    await page.getByRole('button', { name: 'Send invite' }).click();
    await expect(page.getByRole('status')).toContainText(`Invite sent to ${teammate}`);
    await expect(page.locator(`[data-invite="${teammate}"]`)).toBeVisible();

    // The invite email is in the local mail catcher. The teammate opens it in their own browser.
    const invite = await waitForEmail(teammate, /invited to StratiqAI/i, { after: started });
    expect(invite.link).toContain('/auth/confirm?token_hash=');

    const theirs = await browser.newContext();
    await markIntroSeen(theirs);
    const their = await theirs.newPage();
    await their.goto(invite.link!.replace(/^http:\/\/[^/]+/, ''));
    await their.getByRole('button', { name: 'Continue' }).click();
    await expect(their.getByRole('heading', { name: 'Set your password' })).toBeVisible();

    // The rules are enforced: a weak password is refused, with the reason.
    await their.getByLabel('New password').fill('short1');
    await their.getByLabel('Type it again').fill('short1');
    await expect(their.locator('li[data-met="false"]')).toContainText('At least 10 characters');
    await their.getByLabel('New password').fill('teammate-pass-2026');
    await their.getByLabel('Type it again').fill('teammate-pass-2026');
    await their.getByRole('button', { name: 'Save password and continue' }).click();

    // Practice Co has finished onboarding, so the new viewer lands in the app, in the same company.
    await expect(their).toHaveURL(/\/command$/);
    await expect(their.locator('[data-slot="company-name"]')).toHaveText('Practice Co');
    await their.goto('/settings/team');
    await expect(their.locator(`[data-member="${teammate}"]`)).toContainText('Viewer');
    await expect(their.getByText('Only an owner or admin can invite teammates.')).toBeVisible();

    // The owner now sees them as a member, and the invite is no longer open.
    await page.reload();
    await expect(page.locator(`[data-member="${teammate}"]`)).toBeVisible();
    await expect(page.locator(`[data-invite="${teammate}"]`)).toHaveCount(0);

    // The used link can't be used again: it shows the expired state with "ask for a new link".
    const again = await browser.newContext();
    const stranger = await again.newPage();
    await stranger.goto(invite.link!.replace(/^http:\/\/[^/]+/, ''));
    await stranger.getByRole('button', { name: 'Continue' }).click();
    await expect(stranger.getByRole('heading', { name: 'This invite link has run out' })).toBeVisible();
    await expect(stranger.getByRole('button', { name: 'Ask for a new link' })).toBeVisible();
    await again.close();

    // Forgot password, end to end, for the new teammate.
    await signOut(their);
    await their.goto('/forgot-password');
    const resetStarted = new Date(Date.now() - 2_000);
    await their.getByLabel('Email').fill(teammate);
    await their.getByRole('button', { name: 'Email me a reset link' }).click();
    await expect(their.getByRole('status')).toContainText('a reset link is on its way');
    const reset = await waitForEmail(teammate, /Reset your StratiqAI password/i, { after: resetStarted });
    await followLinkAndChoosePassword(their, reset.link!, 'teammate-new-pass-2027', /Save new password/);
    // The app's first page carries the saved run, so allow it time to arrive.
    await expect(their).toHaveURL(/\/command$/, { timeout: 30_000 });

    await signOut(their);
    await signIn(their, { email: teammate, password: 'teammate-pass-2026' });
    await expect(their.locator('p[role="alert"]')).toContainText("don't match");
    await signIn(their, { email: teammate, password: 'teammate-new-pass-2027' });
    await expect(their).toHaveURL(/\/command$/, { timeout: 30_000 });
    await theirs.close();
  });
});

test.describe("Nova's intro", () => {
  test('a first sign-in shows Wake once, then the app', async ({ browser }) => {
    const fresh = await browser.newContext();
    const page = await fresh.newPage();
    await signIn(page, PRACTICE_FOUNDER);
    await expect(page).toHaveURL(/\/welcome$/, { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Your CFO messages you first.' })).toBeVisible();
    await page.getByRole('link', { name: 'Skip' }).click();
    await expect(page).toHaveURL(/\/command$/, { timeout: 30_000 });
    await signOut(page);
    await signIn(page, PRACTICE_FOUNDER);
    await expect(page).toHaveURL(/\/command$/, { timeout: 30_000 });
    await fresh.close();
  });
});
