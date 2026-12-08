// S9.5.2 · Usable at phone width (Arnav's phone choice, 1 Dec 2026: "One column, tables slide"). At 375px a
// table wider than the screen must slide inside its own box, never push the whole page sideways or get cut
// off. Three things make that work, and all are checked here on every room of the practice tour:
//   1. the table sits inside a box that scrolls sideways (`overflow-x-auto`);
//   2. that box, or a box inside it around the table, is positioned (`relative`, or `.panel`, which is);
//   3. inside a `.panels` grid, the grid cell holding the table may shrink to the screen (`min-w-0`, or the
//      cell is the sliding box itself): a grid cell is otherwise as wide as its widest content;
//   4. the sliding box can be reached and scrolled by keyboard and has a name (`tabIndex={0}`, `aria-label`, and
//      `role="region"` unless it is a `<section>`, which a name already makes a region). A box that scrolls with nothing focusable inside fails the accessibility check
//      (`scrollable-region-focusable`): the Decision Lab's cases box did, on `main` 1d9548b (3 Dec 2026), found
//      by running the tour's browser spec, which left CI on 30 Nov.
// Without (2) the hidden screen-reader labels in the number buttons (`sr-only`, absolutely positioned) take
// a box further up as their frame, escape the scroll box, and widen the page: Revenue's "How MRR moved" did
// that, 462px wide at 375px (found on `main` fe00864, 3 Dec 2026). Without (1) or (3), a table in a `.panels`
// grid (`overflow: hidden`) is cut off: the Decision Lab's cases table (498px) lost its last columns.
// The test reads the rendered HTML (no browser here), so it checks the classes that give those three rules.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { practiceRun } from '@stratiq/mock-run';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';

vi.mock('next/navigation', () => ({
  usePathname: () => '/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);
const POSITIONED = ['relative', 'absolute', 'fixed', 'sticky', 'panel'];

/**
 * Each table's problem at phone width, if any: no scroll box, a scroll box hidden labels can escape, or a
 * `.panels` grid cell that can't shrink to the screen.
 */
function tableProblems(html: string): string[] {
  const open: string[][] = []; // the class lists of the elements around the current point
  const openAttrs: string[] = []; // and their attributes, in the same order
  const problems: string[] = [];
  let n = 0;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, closing, tag, attrs, selfClosing] = m;
    const name = tag!.toLowerCase();
    if (closing) {
      open.pop();
      openAttrs.pop();
      continue;
    }
    const classes = (attrs!.match(/\sclass="([^"]*)"/)?.[1] ?? '').split(/\s+/).filter(Boolean);
    if (name === 'table') {
      n += 1;
      const box = open.findLastIndex((c) => c.includes('overflow-x-auto'));
      if (box < 0) problems.push(`table ${n}: not inside a box that slides sideways`);
      else {
        if (!open.slice(box).some((c) => c.some((k) => POSITIONED.includes(k))))
          problems.push(`table ${n}: its sliding box isn't positioned, so its hidden labels widen the page`);
        const a = openAttrs[box]!;
        // A named <section> is a region already; any other box says so with role="region".
        if (
          !/\stabindex="0"/.test(a) ||
          !/^section\s|\srole="region"/.test(a) ||
          !/\saria-label="[^"]+"/.test(a)
        )
          problems.push(
            `table ${n}: its sliding box can't be reached and scrolled by keyboard, or has no name`,
          );
      }
      const grid = open.findLastIndex((c) => c.includes('panels'));
      const cell = grid >= 0 ? open[grid + 1] : undefined;
      if (cell && !cell.includes('min-w-0') && !cell.includes('overflow-x-auto'))
        problems.push(`table ${n}: its grid cell can't shrink, so the table is cut off`);
    }
    if (!selfClosing && !VOID.has(name)) {
      open.push(classes);
      openAttrs.push(`${name}${attrs!}`);
    }
  }
  return problems;
}

const render = (node: ReactNode) => renderToString(<RunProvider run={practiceRun}>{node}</RunProvider>);

const rooms: [string, () => ReactNode][] = [];
beforeAll(async () => {
  const [c, f, h, r, s, a, l, m, b, v, n] = await Promise.all([
    import('./command/command-center'),
    import('./forecast/cash-forecast'),
    import('./health-check/health-check'),
    import('./revenue/revenue'),
    import('./spending/spending'),
    import('./alerts/alerts'),
    import('./lab/decision-lab'),
    import('./memory/memory'),
    import('./report/board-report'),
    import('./visuals/visual-lab'),
    import('./connections/connections'),
  ]);
  rooms.push(
    ['Command Center', () => <c.CommandCenter />],
    ['Cash Forecast', () => <f.CashForecast />],
    ['Health Check', () => <h.HealthCheck />],
    ['Revenue', () => <r.Revenue />],
    ['Spending', () => <s.Spending />],
    ['Alerts', () => <a.Alerts />],
    ['Decision Lab', () => <l.DecisionLab />],
    ['Memory', () => <m.Memory />],
    ['Board Report', () => <b.BoardReport />],
    ['Visual Lab', () => <v.VisualLab />],
    ['Connections', () => <n.Connections />],
  );
}, 60_000);

/** What a sliding box needs to be reached and scrolled by keyboard, with a name (rule 4). */
const KEYS = ' tabindex="0" role="region" aria-label="Cases"';

describe('the checker itself', () => {
  it('passes a table sliding in a positioned box, and in a panel', () => {
    expect(
      tableProblems(
        `<div class="relative overflow-x-auto p-lg"${KEYS}><table><tr><td>1</td></tr></table></div>`,
      ),
    ).toEqual([]);
    expect(
      tableProblems(`<section class="panel overflow-x-auto"${KEYS}><h2>x</h2><table></table></section>`),
    ).toEqual([]);
    expect(
      tableProblems(`<div class="overflow-x-auto"${KEYS}><div class="relative"><table></table></div></div>`),
    ).toEqual([]);
  });

  it('catches a sliding box the keyboard cannot reach, or with no name', () => {
    const box = (keys: string) =>
      tableProblems(`<div class="relative overflow-x-auto"${keys}><table></table></div>`);
    const problem = "table 1: its sliding box can't be reached and scrolled by keyboard, or has no name";
    expect(box('')).toEqual([problem]);
    expect(box(' role="region" aria-label="Cases"')).toEqual([problem]);
    expect(box(' tabindex="0" role="region"')).toEqual([problem]);
    expect(box(' tabindex="0" aria-label="Cases"')).toEqual([problem]);
    // A named <section> is a region without saying so.
    expect(
      tableProblems(
        '<section class="relative overflow-x-auto" tabindex="0" aria-label="x"><table></table></section>',
      ),
    ).toEqual([]);
  });

  it('catches a sliding box that is not positioned, and a table with no sliding box', () => {
    expect(
      tableProblems(
        `<div class="relative"><section class="overflow-x-auto"${KEYS}><table></table></section></div>`,
      ),
    ).toEqual(["table 1: its sliding box isn't positioned, so its hidden labels widen the page"]);
    expect(
      tableProblems(
        '<div class="panels"><section class="p-lg"><br><img src="x"/><table></table></section></div>',
      ),
    ).toEqual([
      'table 1: not inside a box that slides sideways',
      "table 1: its grid cell can't shrink, so the table is cut off",
    ]);
  });

  it('catches a grid cell that cannot shrink, and passes one that can', () => {
    const lab = (cell: string) =>
      `<div class="panels"><section class="${cell}"><div class="relative overflow-x-auto"${KEYS}><table></table></div></section></div>`;
    expect(tableProblems(lab('p-lg'))).toEqual([
      "table 1: its grid cell can't shrink, so the table is cut off",
    ]);
    expect(tableProblems(lab('min-w-0 p-lg'))).toEqual([]);
  });
});

describe('at phone width every table slides inside its own box, reachable by keyboard (S9.5.2, S9.5.3)', () => {
  it('on every room of the practice tour', () => {
    const found = rooms.map(([name, room]) => [name, tableProblems(render(room()))] as const);
    expect(found.filter(([, p]) => p.length > 0)).toEqual([]);
    // The rooms with tables are really checked (a guard against the checker finding none).
    expect(found.find(([name]) => name === 'Revenue')![1]).toEqual([]);
    expect(render(rooms.find(([name]) => name === 'Revenue')![1]()).match(/<table/g)?.length).toBe(2);
  });

  // The rooms above don't cover every sliding box (the full rows table needs a number picked), so the source is
  // read too: every element that slides sideways, in the app and in Nova's shared pieces, has rule 4's attributes.
  it('in the source: every sliding box can be reached by keyboard and is named', () => {
    const roots = ['../..', '../../../../../packages/ui/src/nova'].map((p) =>
      fileURLToPath(new URL(p, import.meta.url)),
    );
    const files = roots.flatMap((root) =>
      readdirSync(root, { recursive: true, encoding: 'utf8' })
        .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx') && !f.includes('legacy'))
        .map((f) => join(root, f)),
    );
    const boxes: { file: string; tag: string }[] = [];
    for (const file of files)
      for (const m of readFileSync(file, 'utf8').matchAll(/<(\w+)\s[^<>]*?overflow-x-auto[^<>]*?>/g))
        boxes.push({ file: relative(roots[0]!, file), tag: m[0] });
    const missing = boxes.filter(
      ({ tag }) =>
        !tag.includes('tabIndex={0}') ||
        !/aria-label=/.test(tag) ||
        !(tag.startsWith('<section') || tag.includes('role="region"')),
    );
    expect(missing).toEqual([]);
    // A guard against the search finding nothing: the eight sliding boxes known on 3 Dec 2026.
    expect(boxes.length).toBeGreaterThanOrEqual(8);
  });
});
