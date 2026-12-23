import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderEmail, renderSample, templateNames } from './index';
import { emailColors, TRUST_LINE } from './layout';

/** The app's light look: the first `:root` block of glass.css, where its colours are set. */
const glass = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../../../ui/src/nova/styles/glass.css'),
  'utf8',
);
const light = glass.slice(glass.indexOf(':root {'), glass.indexOf("[data-mode='dark'] {"));
const token = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(light)?.[1];

describe("the emails wear the app's look", () => {
  it.each([
    ['page', 'color-paper'],
    ['sheet', 'color-paper-2'],
    ['ink', 'color-ink'],
    ['accent', 'royal'],
    ['ok', 'color-ok'],
    ['bad', 'color-bad'],
    ['novaInk', 'nova-text'],
  ] as const)("%s is the app's --%s, so a new look for the app shows up here", (name, css) => {
    expect(token(css)).toMatch(/^#/);
    expect(emailColors[name]).toBe(token(css));
  });

  it.each(templateNames)('%s has the sign-in line under its card, and loads no picture', async (name) => {
    const email = await renderSample(name);
    expect(email.text).toContain(TRUST_LINE);
    // Inboxes block pictures until the reader allows them, so the look must not depend on one.
    expect(email.html).not.toMatch(/<img|url\(/i);
  });

  it('gives the button the pill shape and blue of the app', async () => {
    const { html } = await renderEmail('invite', { setPasswordUrl: 'https://app.example/confirm' });
    const button = /<a [^>]*href="https:\/\/app\.example\/confirm"[^>]*>/.exec(html)?.[0] ?? '';
    expect(button).toContain('border-radius:999px');
    expect(button).toContain(`background-color:${emailColors.accent}`);
  });
});
