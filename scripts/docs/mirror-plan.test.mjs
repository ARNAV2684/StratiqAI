import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mirrorPlan, planFiles } from './mirror-plan.mjs';

let root;
const write = (path, text) => {
  const file = join(root, ...path.split('/'));
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
};
const read = (path) => readFileSync(join(root, ...path.split('/')), 'utf8');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'mirror-plan-'));
  write('master-plan/README.md', '# Plan\r\nSee [S0](sprints/S00-home-base.md).\r\n');
  write('master-plan/08-how-we-work.md', '# How we work\n');
  write('master-plan/notes.txt', 'not markdown');
  write('master-plan/sprints/S00-home-base.md', '# S0\nBack to [the plan](../README.md).\n');
  write('master-plan/archive/phase-files/01-foundations.md', '# Old S0\n');
  write('master-plan/scratch/idea.md', '# Not a mirrored folder\n');
  write('STABILIZATION-PLAN.md', '# Stabilization\n');
  write('docs/plan/only-in-repo.md', 'kept\n');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('mirror-plan', () => {
  it('lists top-level Markdown, then the sprints, briefings and archive folders; skips a missing folder', () => {
    expect(planFiles(join(root, 'master-plan'))).toEqual([
      '08-how-we-work.md',
      'README.md',
      'sprints/S00-home-base.md',
      'archive/phase-files/01-foundations.md',
    ]);
  });

  it('copies with the same layout, a banner and Unix line endings, and leaves repo-only files alone', () => {
    const count = mirrorPlan({
      source: join(root, 'master-plan'),
      out: join(root, 'docs', 'plan'),
      stabilization: join(root, 'STABILIZATION-PLAN.md'),
      log: () => {},
    });
    expect(count).toBe(5);
    expect(read('docs/plan/README.md')).toBe(
      "> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/README.md`. " +
        'Change the source first, then run `pnpm docs:mirror-plan`.\n\n# Plan\nSee [S0](sprints/S00-home-base.md).\n',
    );
    expect(read('docs/plan/sprints/S00-home-base.md')).toContain('`master-plan/sprints/S00-home-base.md`');
    expect(read('docs/plan/sprints/S00-home-base.md')).toContain('[the plan](../README.md)');
    expect(read('docs/plan/archive/phase-files/01-foundations.md')).toContain('# Old S0');
    expect(read('docs/plan/stabilization.md')).toContain('`STABILIZATION-PLAN.md`');
    expect(read('docs/plan/only-in-repo.md')).toBe('kept\n');
    expect(existsSync(join(root, 'docs', 'plan', 'scratch'))).toBe(false);
    expect(existsSync(join(root, 'docs', 'plan', 'notes.txt'))).toBe(false);
  });

  it('picks up briefings once the folder exists', () => {
    write('master-plan/briefings/S0.md', '# S0 briefing\n');
    expect(planFiles(join(root, 'master-plan'))).toContain('briefings/S0.md');
  });
});
