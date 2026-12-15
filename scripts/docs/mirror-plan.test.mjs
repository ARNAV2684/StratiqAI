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
  it('lists top-level Markdown, then the sprints, archive and research folders; skips a missing folder', () => {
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

  it('never copies security or private pages, because the repo is public (ADR-0104)', () => {
    write('master-plan/SECURITY-REPORT.md', '# Gaps\n');
    write('master-plan/SECURITY-MASTER-PLAN.md', '# Plan\n');
    write('master-plan/PRIVATE-notes.md', '# Notes\n');
    write('master-plan/sprints/security-sec0.md', '# Not a plan page name we skip\n');
    const files = planFiles(join(root, 'master-plan'));
    expect(files).not.toContain('SECURITY-REPORT.md');
    expect(files).not.toContain('SECURITY-MASTER-PLAN.md');
    expect(files).not.toContain('PRIVATE-notes.md');
    mirrorPlan({ source: join(root, 'master-plan'), out: join(root, 'docs', 'plan'), log: () => {} });
    expect(existsSync(join(root, 'docs', 'plan', 'SECURITY-REPORT.md'))).toBe(false);
    expect(existsSync(join(root, 'docs', 'plan', 'SECURITY-MASTER-PLAN.md'))).toBe(false);
    expect(existsSync(join(root, 'docs', 'plan', 'PRIVATE-notes.md'))).toBe(false);
  });

  it('copies only the written research pages, each with the screenshots note; retired briefings are not copied', () => {
    write('master-plan/research/README.md', '# Study\n![shot](01-x/01.png)\n');
    write('master-plan/research/01-x/01.png', 'not markdown');
    write('master-plan/briefings/S0.md', '# Retired notebook\n');
    const files = planFiles(join(root, 'master-plan'));
    expect(files).toContain('research/README.md');
    expect(files).not.toContain('research/01-x/01.png');
    expect(files).not.toContain('briefings/S0.md');
    mirrorPlan({ source: join(root, 'master-plan'), out: join(root, 'docs', 'plan'), log: () => {} });
    expect(read('docs/plan/research/README.md')).toContain('Screenshots are not in the repo');
    expect(read('docs/plan/sprints/S00-home-base.md')).not.toContain('Screenshots are not in the repo');
    expect(existsSync(join(root, 'docs', 'plan', 'research', '01-x'))).toBe(false);
  });
});
