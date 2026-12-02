import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createServerDb } from '../packages/db/src/server-client';
import type { Db } from '../packages/db/src/types';
import { engineRunDeps } from '../packages/jobs/src/engine/deps';
import { runEngineForCompany } from '../packages/jobs/src/engine/run';
import { localEnv, markIntroSeen, signIn, uniqueEmail } from './app-helpers';

/**
 * S10.5.2 and the rest of S10.6.6 · S10's road, end to end, once with a hire and once without:
 *   try a what-if (a trial run, nothing saved) → save it with a reason → Saved versions and Memory's
 *   "Your decisions" show it → a new saved run exists → Base, Best, Worst and the Command Center's
 *   headline are the same as before; only the what-if's own line (`custom`) is new.
 *
 * A save is permanent, so this runs only in CI, against GitHub's throwaway Supabase stack, never the cloud
 * project (Arnav, 2 Dec 2026: "Ready for CI, off for now (Recommended)"). The browser tests left CI on
 * 30 Nov 2026, so it stays off until they come back; Arnav's hand list covers the same road on Sandbox Co
 * (docs/plan/sprints/w3-s10-screens-chunk-g-test-it-yourself.md).
 *
 * It makes its own test company each time: an owner login, the practice company's books loaded into it
 * (`pnpm fixtures:load --company`), and one engine run, as the nightly job would make it. Nothing depends on
 * what an earlier run left behind.
 */
const PASSWORD = 'JourneyOwner2026';

interface Company {
  id: string;
  owner: { email: string; password: string };
  db: Db;
}

/** The company's runs, newest first. */
async function runsOf(db: Db, companyId: string) {
  const { data, error } = await db
    .from('engine_runs')
    .select('id, trigger, status, created_at')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(`engine_runs could not be read (${error.code})`);
  return data;
}

/** Every saved figure of a run except the what-if's own line, in a fixed order, 1,000 rows at a time. */
async function figuresWithoutCustom(db: Db, runId: string): Promise<string[]> {
  const rows: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('engine_results')
      .select('metric, scenario, period, value')
      .eq('run_id', runId)
      .neq('scenario', 'custom')
      .order('metric')
      .order('scenario')
      .order('period')
      .range(from, from + 999);
    if (error) throw new Error(`engine_results could not be read (${error.code})`);
    rows.push(...data.map((r) => `${r.metric}|${r.scenario}|${r.period}|${r.value}`));
    if (data.length < 1000) return rows;
  }
}

/** The hosts of CI's local Supabase stack: the only database this test may write to. */
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * The database address, only if it is CI's local Supabase stack. Anything else (the cloud project
 * StratiqAI above all, even with its keys in someone's env) is refused before a single write, because a
 * save is permanent (coordinator's condition, 2 Dec 2026).
 */
function localStackOnly(url: string | undefined): string {
  let host = '';
  try {
    host = new URL(url ?? '').hostname;
  } catch {
    // Not an address at all: refused below.
  }
  if (!LOCAL_HOSTS.has(host))
    throw new Error(
      `This test saves for good, so it runs only against CI’s local Supabase stack, not "${host || 'no address'}".`,
    );
  return url!;
}

/** A test company with the practice books, an owner, and its first saved run. */
async function makeCompany(): Promise<Company> {
  // From the root `.env.local` that CI writes for its local stack (`pnpm setup:env`), with the process env
  // on top; never from `..\.secrets`. Checked before anything is written.
  const env = localEnv();
  const url = localStackOnly(env.NEXT_PUBLIC_SUPABASE_URL);
  const key = env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error('SUPABASE_SECRET_KEY must be set for the local stack (.env.local).');
  const db = createServerDb(url, key);
  const id = randomUUID();
  const owner = { email: uniqueEmail('whatif-owner'), password: PASSWORD };

  const { data: login, error: loginError } = await db.auth.admin.createUser({
    email: owner.email,
    password: owner.password,
    email_confirm: true,
    user_metadata: { full_name: 'Journey Owner' },
  });
  if (loginError || !login.user)
    throw new Error(`the owner's login could not be made: ${loginError?.message}`);

  const { error: companyError } = await db.from('companies').insert({
    id,
    name: `What-if E2E ${Date.now().toString(36)}`,
    legal_name: 'What-if E2E, Inc.',
    stage: 'seed',
    team_size: 12,
    plan_code: 'design-partner',
    is_test: true,
    status: 'active',
    onboarding_completed_at: new Date().toISOString(),
  });
  if (companyError) throw new Error(`the test company could not be made (${companyError.code})`);
  const { error: memberError } = await db
    .from('memberships')
    .insert({ user_id: login.user.id, company_id: id, role: 'owner' });
  if (memberError) throw new Error(`the owner could not join the company (${memberError.code})`);

  // The practice company's books, into this test company only (the loader refuses any other kind).
  // The loader is handed the same checked address and key, which win over anything in `.env.local`.
  execFileSync('node', ['scripts/fixtures/load-practice-company.mjs', '--company', id], {
    stdio: 'pipe',
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key },
  });

  // Its first saved run, as the nightly job makes it: the numbers the Decision Lab tries a what-if on.
  const first = await runEngineForCompany(engineRunDeps(db), { companyId: id, trigger: 'manual' });
  if (first.status !== 'succeeded') throw new Error(`the first engine run did not succeed: ${first.status}`);

  return { id, owner, db };
}

/** The Command Center's headline and the line under it: Base's and Worst's month. */
async function headline(page: Page): Promise<string> {
  await page.goto('/command');
  const title = page.getByRole('heading', { name: /Your money lasts until/ });
  await expect(title).toBeVisible();
  const sub = await title.locator('xpath=following-sibling::*[1]').innerText();
  return `${await title.innerText()} | ${sub}`;
}

/**
 * Moves a slider (`<input type="range">`) to a value as a person dragging it would: Playwright can't `fill`
 * a range, so the value is set through the input's own setter and React is told with an `input` event.
 */
async function moveSlider(slider: Locator, value: string) {
  await slider.evaluate((el, v) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  await expect(slider).toHaveValue(value);
}

/** Waits for the latest trial run to come back: the card stops being busy and Nova's read shows. */
async function trialAnswered(page: Page) {
  await expect(page.locator('[data-nova="lab-card"]')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('[data-nova="lab-verdict"]')).toContainText('Right now');
}

/** Types the reason, saves, and waits for "Saved as version N." */
async function saveWithReason(page: Page, reason: string, version: number) {
  await page.getByLabel('Why are you considering this?').fill(reason);
  await page.getByRole('button', { name: 'Save this what-if' }).click();
  await expect(page.locator('[data-nova="lab-save"] [role="status"]')).toContainText(
    `Saved as version ${version}.`,
    { timeout: 30_000 },
  );
}

// Runs everywhere, with no browser and no database: the guard itself.
test('the setup writes only to CI’s local stack, never the cloud project', () => {
  for (const url of ['http://127.0.0.1:54321', 'http://localhost:54321', 'http://[::1]:54321'])
    expect(localStackOnly(url)).toBe(url);
  for (const url of [
    'https://ozwccwjbsytxbxsdtzmx.supabase.co',
    'https://example.supabase.co',
    'http://127.0.0.1.example.com:54321',
    'http://localhost.example.com',
    'not an address',
    '',
    undefined,
  ])
    expect(() => localStackOnly(url), String(url)).toThrow(/only against CI’s local Supabase stack/);
});

test.describe.serial("S10's road: try → save with a reason → history → a new run", () => {
  test.skip(
    !process.env.CI,
    'Saves for good and makes a company: runs in CI only, never on the cloud project.',
  );

  let company: Company;
  let before: string;

  test.beforeAll(async () => {
    test.setTimeout(180_000);
    company = await makeCompany();
  });

  test.beforeEach(async ({ context }) => markIntroSeen(context));

  test('with a hire: try it, save it, see it in the history and in a new run', async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, company.owner);
    await expect(page).toHaveURL(/\/command$/);
    before = await headline(page);
    const [firstRun] = await runsOf(company.db, company.id);

    // 1. Try a hire: nothing is saved yet.
    await page.goto('/lab');
    await expect(page.getByRole('heading', { name: 'Saved versions' })).toBeVisible();
    await expect(page.getByText('No saved versions yet.')).toBeVisible();
    await page.getByRole('spinbutton', { name: 'How many people' }).fill('3');
    await page.getByRole('spinbutton', { name: 'Monthly cost each, in dollars' }).fill('15000');
    await trialAnswered(page);
    await expect(page.locator('[data-nova="lab-waterfall"]')).toContainText('Hires');
    expect(await runsOf(company.db, company.id)).toHaveLength(1);

    // 2. Save it with a reason.
    await saveWithReason(page, 'Hiring three engineers if the seed closes', 1);

    // 3. Saved versions shows it, in use.
    const versions = page.locator('[data-nova="lab-versions"]');
    await expect(versions.getByText('Version 1')).toBeVisible();
    await expect(versions.getByText('In use')).toBeVisible();
    await expect(versions).toContainText('Hiring three engineers if the seed closes');

    // 4. A new saved run exists, made by the save; everything but the what-if's own line is unchanged.
    const runs = await runsOf(company.db, company.id);
    expect(runs).toHaveLength(2);
    expect(runs[0]).toMatchObject({ trigger: 'custom_saved', status: 'succeeded' });
    expect(await figuresWithoutCustom(company.db, runs[0]!.id)).toEqual(
      await figuresWithoutCustom(company.db, firstRun!.id),
    );

    // 5. Memory's "Your decisions" shows it, with the reason.
    await page.goto('/memory');
    const decisions = page.locator('[data-nova="decisions"]');
    await expect(decisions.getByText('Saved what-if version 1')).toBeVisible();
    await expect(decisions).toContainText('Hiring three engineers if the seed closes');

    // 6. The Command Center reads the new run and says the same: a hire never moves Base or Worst.
    expect(await headline(page)).toBe(before);
  });

  test('without a hire: change growth, save it, see both versions and a third run', async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, company.owner);
    await expect(page).toHaveURL(/\/command$/);

    // 1. The editor opens on version 1, the one in use; take the hire out and change revenue growth.
    await page.goto('/lab');
    await expect(page.getByRole('spinbutton', { name: 'How many people' })).toHaveValue('3');
    await page.getByRole('button', { name: 'Remove hire 1' }).click();
    await expect(page.getByRole('spinbutton', { name: 'How many people' })).toHaveCount(0);
    await moveSlider(page.getByRole('slider', { name: 'Revenue growth, a month' }), '5');
    await trialAnswered(page);
    expect(await runsOf(company.db, company.id)).toHaveLength(2);

    // 2. Save it with a reason.
    await saveWithReason(page, 'No hires; push revenue growth instead', 2);

    // 3. Both versions, the newest in use; ticked, they sit side by side.
    const versions = page.locator('[data-nova="lab-versions"]');
    await expect(versions.getByText('Version 2')).toBeVisible();
    await expect(versions.getByText('Version 1')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Compare version 1' }).check();
    await page.getByRole('checkbox', { name: 'Compare version 2' }).check();
    await expect(page.locator('[data-nova="lab-compare"]')).toContainText('side by side');

    // 4. A third saved run, from this save; Base, Best and Worst still match the first run.
    const runs = await runsOf(company.db, company.id);
    expect(runs).toHaveLength(3);
    expect(runs[0]).toMatchObject({ trigger: 'custom_saved', status: 'succeeded' });
    expect(await figuresWithoutCustom(company.db, runs[0]!.id)).toEqual(
      await figuresWithoutCustom(company.db, runs.at(-1)!.id),
    );

    // 5. Memory: both saves, newest first, with what changed; the filter keeps them, alerts have none.
    await page.goto('/memory');
    const decisions = page.locator('[data-nova="decisions"]');
    const entries = decisions.locator('li');
    await expect(entries.first()).toContainText('Saved what-if version 2');
    await expect(entries.first()).toContainText('No hires; push revenue growth instead');
    await expect(entries.first()).toContainText('revenue growth');
    await expect(entries.first()).toContainText('hires');
    await expect(entries.nth(1)).toContainText('Saved what-if version 1');
    await decisions.getByRole('radio', { name: 'What-ifs saved' }).click();
    await expect(entries).toHaveCount(2);
    await decisions.getByRole('radio', { name: 'Alerts dismissed' }).click();
    await expect(decisions.getByText('No alerts dismissed yet.')).toBeVisible();

    // 6. The Command Center still says the same.
    expect(await headline(page)).toBe(before);
  });
});
