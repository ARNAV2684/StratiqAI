// The review of 23 Dec 2026, item 07: printed pages are always plain white, so no colour made for a dark card or the
// dark look may reach paper, and nothing may be drawn in fixed white.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const SRC = join(__dirname, '..');
const SHEETS = [join(__dirname, 'pages.css'), join(SRC, '../../../packages/ui/src/nova/styles/glass.css')];

/** Every rule in a style sheet, with the rules around it. */
function rules(css: string) {
  const found: { path: string[]; body: string }[] = [];
  const path: string[] = [];
  let text = '';
  for (const ch of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (ch === '{') {
      path.push(text.trim());
      text = '';
    } else if (ch === '}') {
      if (text.trim()) found.push({ path: [...path], body: text });
      path.pop();
      text = '';
    } else text += ch;
  }
  return found;
}

it('keeps the dark look and dark cards off paper', () => {
  const leaks = SHEETS.flatMap((file) => rules(readFileSync(file, 'utf8')))
    .filter(({ path }) => /(?<!:not\()\[data-mode='dark'\]|\.panel\.deep$/.test(path.at(-1)!))
    .filter(({ path }) => !path.some((p) => p.startsWith('@media screen')))
    .filter(({ body }) => /(^|;)\s*(--color-|--ground|--deep|fill:|stroke:)/.test(body))
    .map(({ path }) => path.at(-1));
  expect(leaks).toEqual([]);
});

it('prints the bars drawn in white in a colour that shows on paper', () => {
  const print = rules(readFileSync(SHEETS[0]!, 'utf8')).filter(({ path }) => path[0] === '@media print');
  expect(print.some(({ body }) => /--chart-white:\s*var\(--color-muted\)/.test(body))).toBe(true);
  // Browsers leave out coloured bars unless the page asks for them.
  expect(print.some(({ body }) => /print-color-adjust:\s*exact/.test(body))).toBe(true);
});

it('draws no chart part in fixed white, except the shine on a coloured bubble', () => {
  const files = ['components/charts', 'app/(app)'].flatMap((dir) =>
    readdirSync(join(SRC, dir), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx'))
      .map((f) => join(dir, f)),
  );
  const white = files.filter((f) => /#fff(fff)?\b/i.test(readFileSync(join(SRC, f), 'utf8')));
  expect(white.map((f) => f.replaceAll('\\', '/'))).toEqual(['components/charts/bubbles.tsx']);
});
