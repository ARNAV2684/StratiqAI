import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, type BrowserContext } from '@playwright/test';

/**
 * Shared helpers for the app's end-to-end tests. They talk only to the local stack: the app,
 * local Supabase and the local mail catcher. Every test makes its own data with a unique email,
 * so nothing depends on what an earlier run left behind.
 */

/** Values from the root `.env.local` (written by `pnpm setup:env`), with the process env on top. */
export function localEnv(): Record<string, string> {
  const file = join(process.cwd(), '.env.local');
  const fromFile = existsSync(file)
    ? Object.fromEntries(
        readFileSync(file, 'utf8')
          .split(/\r?\n/)
          .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
          .filter((m): m is RegExpMatchArray => Boolean(m))
          .map((m) => [m[1] as string, m[2] as string]),
      )
    : {};
  const fromProcess = Object.fromEntries(
    Object.entries(process.env).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== ''),
  );
  return { ...fromFile, ...fromProcess };
}

export const MAILPIT = () => localEnv().MAILPIT_URL || 'http://127.0.0.1:54324';

/** The local test logins from `supabase/seed.sql` (see docs/runbooks/local-logins.md). */
export const STAFF_ADMIN = { email: 'admin@stratiqai.local', password: 'LocalAdmin2026' };
export const PRACTICE_FOUNDER = { email: 'founder@practice.stratiqai.local', password: 'LocalFounder2026' };

/** A fresh address for each test run. */
export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@e2e.stratiqai.local`;
}

export async function signIn(page: Page, who: { email: string; password: string }, path = '/sign-in') {
  await page.goto(path);
  await page.getByLabel('Email').fill(who.email);
  await page.getByLabel('Password').fill(who.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/**
 * Marks Nova's intro (Wake and Boot) as seen in a browser context, so a sign-in lands on the Command Center
 * instead of the first-sign-in intro (S2.2.5, `apps/app/src/lib/intro.ts`).
 */
export async function markIntroSeen(context: BrowserContext) {
  await context.addCookies([
    { name: 'stratiq-intro', value: 'seen', url: process.env.E2E_APP_URL ?? 'http://localhost:3000' },
  ]);
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
}

interface MailSummary {
  ID: string;
  Subject: string;
  Created: string;
}

/**
 * Waits for an email to `to` whose subject matches, through Mailpit's HTTP API, and returns its
 * HTML and the first link in it that points at the app.
 */
export async function waitForEmail(
  to: string,
  subject: RegExp,
  options: { timeoutMs?: number; after?: Date } = {},
): Promise<{ id: string; subject: string; html: string; text: string; link: string | null }> {
  const deadline = Date.now() + (options.timeoutMs ?? 20_000);
  const base = MAILPIT().replace(/\/$/, '');
  let last = 'no messages';
  while (Date.now() < deadline) {
    const res = await fetch(`${base}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}&limit=20`);
    if (res.ok) {
      const body = (await res.json()) as { messages?: MailSummary[] };
      const found = (body.messages ?? []).find(
        (m) => subject.test(m.Subject) && (!options.after || new Date(m.Created) >= options.after),
      );
      if (found) {
        const full = (await (await fetch(`${base}/api/v1/message/${found.ID}`)).json()) as {
          HTML?: string;
          Text?: string;
        };
        const html = full.HTML ?? '';
        const href = html.match(/href="(http:\/\/(?:localhost|127\.0\.0\.1):\d+\/[^"]*)"/)?.[1] ?? null;
        return {
          id: found.ID,
          subject: found.Subject,
          html,
          text: full.Text ?? '',
          link: href ? href.replace(/&amp;/g, '&') : null,
        };
      }
      last = `${body.messages?.length ?? 0} message(s) for that address, none matching ${subject}`;
    } else {
      last = `mail catcher answered ${res.status}`;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email matching ${subject} arrived for ${to}: ${last}`);
}

/**
 * Email links are built from Supabase's site URL (port 3000). When the tests run the app on
 * another port, point the link at the app under test.
 */
export function onAppUnderTest(link: string): string {
  const appUrl = process.env.E2E_APP_URL ?? 'http://localhost:3000';
  const url = new URL(link);
  return `${appUrl}${url.pathname}${url.search}`;
}

/** Opens an invite or reset link, presses Continue, and fills the two password boxes. */
export async function followLinkAndChoosePassword(
  page: Page,
  link: string,
  password: string,
  button: RegExp,
) {
  await page.goto(onAppUnderTest(link));
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('New password').fill(password);
  await page.getByLabel('Type it again').fill(password);
  await page.getByRole('button', { name: button }).click();
}
