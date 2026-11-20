#!/usr/bin/env node
/**
 * Records the website's product clips (S2.4, Arnav 21 Nov 2026: "short, short snippets of our demo app" on
 * the Product page). Each clip is one short action in the practice tour (/design/app/*), so it shows only
 * the practice company and only what V1 does. Re-run it after a screen changes, so no clip goes stale.
 *
 *   1. Start the app (`pnpm dev`, port 3000).
 *   2. node scripts/web-clips/record.mjs            (all clips)
 *      node scripts/web-clips/record.mjs runway ask (some clips)
 *
 * Writes apps/web/public/clips/<id>.mp4, <id>.webm and <id>.jpg (the still shown first, and alone under
 * reduced motion). Needs ffmpeg on the PATH. Silent, about 5–7 seconds, cropped to the app's main area.
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'apps', 'web', 'public', 'clips');
const APP = process.env.CLIPS_APP_URL ?? 'http://localhost:3000';
const W = 1280;
/** Default height; a clip can ask for a taller view (`h`) so its moving part fits. */
const H_DEFAULT = 800;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** One clip: where it starts, and the short action it shows. Names match the Product page's rooms. */
const CLIPS = [
  {
    id: 'runway',
    path: '/design/app/forecast',
    h: 1180,
    act: async (page) => {
      for (const c of ['Worst', 'Best', 'Base']) {
        await page.getByRole('radio', { name: c }).first().click();
        await pause(1700);
      }
    },
  },
  {
    id: 'revenue',
    path: '/design/app/revenue',
    act: async (page) => {
      await pause(900);
      await page
        .getByRole('button', { name: /^Stripe · \d+ rows/ })
        .first()
        .click();
      await pause(3200);
      await page.keyboard.press('Escape');
      await pause(900);
    },
  },
  {
    id: 'spending',
    path: '/design/app/spending',
    h: 900,
    scrollTo: (page) => page.getByRole('heading', { name: 'Profit and loss' }).first(),
    act: async (page) => {
      await pause(700);
      await page.getByRole('button', { name: 'Expenses' }).first().click();
      await pause(1800);
      await page.getByRole('radio', { name: '12 months' }).first().click();
      await pause(2200);
    },
  },
  {
    id: 'scenarios',
    path: '/design/app/lab',
    h: 1120,
    act: async (page) => {
      await pause(700);
      await page.getByRole('radio', { name: '2', exact: true }).first().click();
      await pause(1600);
      await page.getByRole('radio', { name: 'March 2027' }).first().click();
      await pause(1600);
      await page.getByRole('radio', { name: '3', exact: true }).first().click();
      await pause(1900);
    },
  },
  {
    id: 'ask',
    path: '/design/app/command',
    act: async (page) => {
      const box = page.getByRole('textbox', { name: 'Ask Nova' }).first();
      await box.click();
      await box.pressSequentially('Can we afford two more engineers?', { delay: 45 });
      await pause(300);
      await box.press('Enter');
      await pause(4200);
    },
  },
  {
    id: 'action-required',
    path: '/design/app/alerts',
    h: 1000,
    act: async (page) => {
      await pause(1400);
      await page.getByRole('button', { name: 'Mark reviewed' }).first().click();
      await pause(2600);
    },
  },
  {
    id: 'connections',
    path: '/design/app/connections',
    act: async (page) => {
      await pause(1500);
      await page.mouse.wheel(0, 260);
      await pause(1800);
      await page.mouse.wheel(0, -260);
      await pause(1200);
    },
  },
];

function ffmpeg(args) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
}

async function record(browser, clip) {
  const H = clip.h ?? H_DEFAULT;
  const dir = mkdtempSync(join(tmpdir(), 'clip-'));
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    recordVideo: { dir, size: { width: W, height: H } },
    reducedMotion: 'no-preference',
  });
  // Nova stays quiet and its guided tour stays closed while recording.
  await context.addInitScript(() => {
    try {
      localStorage.setItem('stratiq-voice', 'off');
    } catch {}
  });
  const page = await context.newPage();
  const born = Date.now();
  await page.goto(`${APP}${clip.path}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  for (const name of ['Skip', 'Got it', 'Close']) {
    const b = page.getByRole('button', { name, exact: true }).first();
    if (await b.isVisible().catch(() => false)) await b.click().catch(() => {});
  }
  // Nova's guided tour scrolls to what it explains; start each clip from the top, or from its own place.
  await page.evaluate(() => window.scrollTo(0, 0));
  if (clip.scrollTo) {
    await clip.scrollTo(page).evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -88));
  }
  await pause(1200);
  const main = await page.locator('main').first().boundingBox();
  const start = (Date.now() - born) / 1000;
  await clip.act(page);
  const end = (Date.now() - born) / 1000;
  const video = page.video();
  await context.close();
  const raw = await video.path();

  // Crop to the app's main area (no sidebar), even sizes for the encoders.
  const x = Math.max(0, Math.round(main?.x ?? 0));
  const cw = Math.min(W - x, Math.round(main?.width ?? W)) & ~1;
  const ch = H & ~1;
  const vf = `crop=${cw}:${ch}:${x}:0,scale=1040:-2,fps=30`;
  const base = join(OUT, clip.id);
  const cut = ['-ss', start.toFixed(2), '-to', end.toFixed(2), '-i', raw];
  ffmpeg([
    ...cut,
    '-vf',
    vf,
    '-an',
    '-c:v',
    'libx264',
    '-crf',
    '28',
    '-preset',
    'slow',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    `${base}.mp4`,
  ]);
  ffmpeg([
    ...cut,
    '-vf',
    vf,
    '-an',
    '-c:v',
    'libvpx-vp9',
    '-crf',
    '40',
    '-b:v',
    '0',
    '-row-mt',
    '1',
    `${base}.webm`,
  ]);
  ffmpeg([
    '-ss',
    (start + 0.2).toFixed(2),
    '-i',
    raw,
    '-vf',
    vf,
    '-frames:v',
    '1',
    '-q:v',
    '4',
    `${base}.jpg`,
  ]);
  rmSync(dir, { recursive: true, force: true });
  const kb = (f) => Math.round(statSync(f).size / 1024);
  console.log(
    `${clip.id}: ${(end - start).toFixed(1)}s, mp4 ${kb(`${base}.mp4`)} KB, webm ${kb(`${base}.webm`)} KB`,
  );
}

mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const browser = await chromium.launch();
try {
  for (const clip of CLIPS.filter((c) => only.length === 0 || only.includes(c.id)))
    await record(browser, clip);
} finally {
  await browser.close();
}
