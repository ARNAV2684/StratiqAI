// Redesign, step 1 (8 Dec 2026) · Opens every page in a hidden browser and writes down what it shows: every figure,
// heading, button, link and switch, with pictures. Run it on the old dashboard, then on the new one; compare.mjs
// puts the two side by side.
//
//   node scripts/redesign/record.mjs --base http://localhost:3015 --out ../redesign-baseline/old [--only tour/command]
//
// Nothing is spent or changed: Nova's chat and voice, every request that isn't a plain read (except a what-if's
// trial, which saves nothing) and every other website are refused.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { STATES } from './pages.mjs';

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? null : process.argv[i + 1];
};
const base = arg('base') ?? 'http://localhost:3015';
const out = arg('out');
const only = arg('only');
if (!out) throw new Error('--out is missing');
const shots = join(out, 'pictures');
mkdirSync(shots, { recursive: true });

/** What a page shows, read in the browser. */
function readPage() {
  const shown = (el) => el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true });
  const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
  // The words a sighted person reads: without the parts only a screen reader hears.
  const words = (el) => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll('.sr-only, .visually-hidden, .vh').forEach((n) => n.remove());
    return clean(copy.textContent);
  };
  const name = (el) =>
    clean(
      el.getAttribute('aria-label') ||
        (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) ||
        el.closest('label')?.textContent ||
        el.textContent ||
        el.getAttribute('title') ||
        el.getAttribute('placeholder'),
    );
  const all = (q) =>
    [...document.querySelectorAll(q)].filter((el) => shown(el) && !el.closest('nextjs-portal'));
  const unique = (a) => [...new Set(a)].sort();
  return {
    title: clean(document.querySelector('h1')?.textContent),
    headings: all('h1, h2, h3').map(words),
    figures: all('[data-drill]').map((el) => ({ key: el.getAttribute('data-drill'), text: words(el) })),
    numbers: all('.num, .tabular, .figure, td, dd')
      .map(words)
      .filter((t) => /\d/.test(t)),
    words: clean(document.querySelector('main')?.innerText),
    controls: unique(
      all('button, input, select, textarea, summary, [role=switch], [role=radio]')
        .filter((el) => !el.hasAttribute('data-drill'))
        .map((el) => `${el.getAttribute('role') ?? el.tagName.toLowerCase()}: ${name(el)}`),
    ),
    links: unique(all('a[href]').map((el) => `${name(el)} -> ${el.getAttribute('href').split('?')[0]}`)),
    charts: unique(all('[role=img]').map((el) => clean(el.getAttribute('aria-label')))),
    marks: unique(all('[data-slot]').map((el) => el.getAttribute('data-slot'))),
  };
}

const browser = await chromium.launch();
const problems = [];
const refused = new Set();

async function open(size, mode) {
  const context = await browser.newContext({
    viewport: size,
    reducedMotion: 'reduce',
    baseURL: base,
    locale: 'en-US',
    timezoneId: 'Asia/Kolkata',
  });
  await context.addCookies([{ name: 'stratiq-mode', value: mode, url: base }]);
  await context.addInitScript(() => {
    localStorage.setItem('stratiq-voice', 'off');
    localStorage.setItem('stratiq-nova', 'off');
  });
  await context.route('**/*', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const local = url.origin === new URL(base).origin || ['data:', 'blob:'].includes(url.protocol);
    const reads = ['GET', 'HEAD'].includes(req.method()) || url.pathname === '/api/what-if/trial';
    if (local && reads && !/^\/api\/nova\/(voice|ask)/.test(url.pathname)) return route.continue();
    refused.add(`${req.method()} ${local ? url.pathname : url.host}`);
    return route.abort();
  });
  return context;
}

async function visit(page, state) {
  const errors = [];
  const onError = (e) => errors.push(e.message.split('\n')[0]);
  page.on('pageerror', onError);
  const res = await page.goto(state.path, { waitUntil: 'load', timeout: 120_000 });
  if (!res || res.status() !== 200) problems.push(`${state.id}: opened with ${res?.status()}`);
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
  if (state.scenario) {
    const pick = page
      .getByRole('radio', { name: new RegExp(state.scenario) })
      .or(page.getByRole('button', { name: new RegExp(`\\b${state.scenario}\\b`) }))
      .first();
    await pick
      .click({ timeout: 10_000 })
      .catch(() => problems.push(`${state.id}: no ${state.scenario} choice`));
  }
  // Open what is folded away, so its numbers are recorded too.
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  // One at a time: a pressed button changes its words, so it drops off the list.
  const folded = page.getByRole('button', { name: /^(Show the math|Show all)/ });
  for (let i = 0; i < 12 && (await folded.count()); i++)
    await folded
      .first()
      .click({ timeout: 3_000 })
      .catch(() => {});
  // Pressing a button scrolls to it, and the picture would show the menu half way down.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  page.off('pageerror', onError);
  return errors;
}

const desktop = await open({ width: 1440, height: 900 }, 'light');
const page = await desktop.newPage();
const record = {};
for (const state of STATES.filter((s) => !only || s.id.startsWith(only))) {
  const errors = await visit(page, state);
  record[state.id] = { ...(await page.evaluate(readPage)), errors };
  process.stdout.write(`${state.id}: ${record[state.id].figures.length} figures\n`);
  // The unchecked record is kept as it grows, so a crash part way loses nothing.
  writeFileSync(join(out, 'record.json'), JSON.stringify(record, null, 1));
}
await desktop.close();

const file = (id) => id.replace(/[^a-z0-9-]+/gi, '_');
for (const [label, size, mode] of [
  ['light', { width: 1440, height: 900 }, 'light'],
  ['dark', { width: 1440, height: 900 }, 'dark'],
  ['phone', { width: 390, height: 844 }, 'light'],
]) {
  const context = await open(size, mode);
  const p = await context.newPage();
  for (const state of STATES.filter((s) => s.shot && (!only || s.id.startsWith(only)))) {
    await visit(p, { ...state, scenario: null });
    await p.screenshot({
      path: join(shots, `${file(state.id)}.${label}.jpg`),
      type: 'jpeg',
      quality: 70,
      fullPage: true,
    });
  }
  await context.close();
}
await browser.close();

const total = Object.values(record).reduce((t, r) => t + r.figures.length, 0);
process.stdout.write(`\n${Object.keys(record).length} page states, ${total} clickable figures\n`);
process.stdout.write(`refused requests: ${[...refused].join(', ') || 'none'}\n`);
for (const [id, r] of Object.entries(record)) for (const e of r.errors) problems.push(`${id}: ${e}`);
for (const p of problems) process.stdout.write(`PROBLEM ${p}\n`);
process.exitCode = problems.length ? 1 : 0;
