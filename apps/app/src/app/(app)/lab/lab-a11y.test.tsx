// S10.6.1 · Two accessibility fixes on the Decision Lab, kept true here (found by `e2e/s2-checks.spec.ts` on
// `main`, 3 Dec 2026). The browser checks left CI on 30 Nov, so these read the rendered HTML instead.
//   1. `listitem`: a `<ul role="alert">` is no longer a list, so its items fail. The live region is a box
//      around the list (always on the page, so a screen reader announces the list when it appears), and the
//      list stays a plain `<ul>`.
//   2. `color-contrast`: when saving is off, the save box is greyed (Arnav, 2 Dec 2026: "The box, greyed, with a
//      note"). Greying the already-muted note too took it under 4.5:1, so only the controls are greyed.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Problems } from './problems';
import { CANT_SAVE, PRACTICE_OFF, SaveBox } from './save-box';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
}));
vi.mock('@stratiq/ui/nova', async (real) => ({
  ...(await real<typeof import('@stratiq/ui/nova')>()),
  useNova: () => ({ toast: () => {} }),
}));

const source = (file: string) => readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8');

describe('the problems list is a list a screen reader announces', () => {
  it('puts the live role on a box around a plain list', () => {
    const html = renderToString(
      <Problems problems={['Hires must start in a forecast month.', 'Too many']} />,
    );
    expect(html).toMatch(/^<div role="alert"><ul class="[^"]*"><li>/);
    expect(html.match(/<li>/g)).toHaveLength(2);
    expect(html).not.toMatch(/<ul[^>]*role=/);
  });

  it('keeps the live region on the page when there is nothing to say', () => {
    expect(renderToString(<Problems problems={[]} />)).toBe('<div role="alert"></div>');
  });

  it('is what both Lab lists use: no list carries a role of its own', () => {
    for (const file of ['./decision-lab.tsx', './save-box.tsx']) {
      expect(source(file), file).not.toMatch(/<ul[^>]*\srole=/);
      expect(source(file), file).toMatch(/<Problems problems=\{/);
    }
  });
});

/** The HTML of every element that carries `opacity-60` (and so greys all it holds), joined. */
function dimmed(html: string): string {
  const parts: string[] = [];
  for (const open of html.matchAll(/<([a-z]+)[^>]*class="[^"]*\bopacity-60\b[^"]*"[^>]*>/g)) {
    const [, tag] = open;
    const from = open.index!;
    let depth = 0;
    for (const m of html.slice(from).matchAll(new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g'))) {
      depth += m[1] ? -1 : 1;
      if (depth === 0) {
        parts.push(html.slice(from, from + m.index! + m[0].length));
        break;
      }
    }
  }
  return parts.join('\n');
}

describe('the save box greys its controls, never its note', () => {
  const input = {
    revenueGrowthPpm: null,
    costGrowthPpm: null,
    capFirstYearPpm: null,
    capSecondYearPpm: null,
    hires: [],
  };
  const box = (practice: boolean, canSave: boolean | null) =>
    renderToString(
      <SaveBox input={input} practice={practice} canSave={canSave} blocked={false} onSaved={() => {}} />,
    );

  it.each([
    ['the practice tour', true, null, PRACTICE_OFF],
    ['someone who can’t save', false, false, CANT_SAVE],
    ['while who may save is still being read', false, null, 'A new version.'],
  ] as const)('%s: the controls are greyed, the note is not', (_, practice, canSave, note) => {
    const html = box(practice, canSave);
    expect(html).toContain(note);
    const grey = dimmed(html);
    expect(grey).toContain('<textarea');
    expect(grey).toContain('Save this what-if');
    expect(grey).not.toContain(note);
    expect(grey).not.toContain('text-muted');
    // On the button itself the grey would replace a disabled button's own fade instead of adding to it.
    expect(html).not.toMatch(/<button[^>]*\bopacity-60\b/);
  });

  it('greys nothing when saving is on', () => {
    expect(box(false, true)).not.toContain('opacity-60');
  });
});
