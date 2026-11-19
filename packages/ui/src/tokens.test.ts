import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { allTokenNames, cssVar, chartSeries, staticColors, tokens } from './tokens';

const read = (name: string) => readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');
const tokensCss = read('./tokens.css');
const stylesCss = read('./styles.css');

describe('design tokens', () => {
  it('every name in the typed map is defined in tokens.css', () => {
    for (const name of allTokenNames()) expect(tokensCss, name).toContain(`${name}:`);
  });

  it('every variable used by the component styles is defined in tokens.css', () => {
    const used = new Set([...stylesCss.matchAll(/var\((--sq-[a-z0-9-]+)/g)].map((m) => m[1]));
    used.delete('--sq-grid-columns'); // set by the grid itself
    for (const name of used) expect(tokensCss, name).toContain(`${name}:`);
  });

  it('component styles hold no raw colours: colour lives in tokens only', () => {
    const withoutComments = stylesCss.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(withoutComments).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(withoutComments).not.toMatch(/\brgba?\(/);
  });

  it('the static colour map matches tokens.css exactly', () => {
    for (const [key, value] of Object.entries(staticColors)) {
      const name = tokens.color[key as keyof typeof tokens.color];
      expect(tokensCss, `${name} should be ${value}`).toContain(`${name}: ${value};`);
    }
  });

  it('keeps the v0 names the app shell already reads', () => {
    for (const name of [
      '--sq-color-bg',
      '--sq-color-surface',
      '--sq-color-text',
      '--sq-color-text-muted',
      '--sq-color-border',
      '--sq-color-accent',
      '--sq-font-sans',
      '--sq-radius',
    ])
      expect(tokensCss).toContain(`${name}:`);
  });

  it('helps charts refer to tokens by name', () => {
    expect(cssVar(tokens.color.accent)).toBe('var(--sq-color-accent)');
    expect(chartSeries).toHaveLength(5);
  });
});
