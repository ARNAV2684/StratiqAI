// Security sprint SEC1.B: the production migration workflow keeps its guards.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const flow = parse(readFileSync(join(root, '.github', 'workflows', 'production-migrations.yml'), 'utf8'));
const text = (value) => JSON.stringify(value);

describe('production migrations workflow', () => {
  it('runs only after CI on main, or by hand', () => {
    expect(Object.keys(flow.on).sort()).toEqual(['workflow_dispatch', 'workflow_run']);
    expect(flow.on.workflow_run).toEqual({ workflows: ['CI'], types: ['completed'], branches: ['main'] });
    const gate = flow.jobs.ready.if;
    expect(gate).toContain("github.event.workflow_run.conclusion == 'success'");
    expect(gate).toContain("github.event.workflow_run.event == 'push'");
    expect(gate).toContain("github.event.workflow_run.head_branch == 'main'");
    expect(gate).toContain("github.ref == 'refs/heads/main'");
  });

  it('never runs on a pull request', () => {
    expect(flow.on.pull_request).toBeUndefined();
    expect(flow.on.pull_request_target).toBeUndefined();
  });

  it('applies only behind the approved production environment, one run at a time', () => {
    expect(flow.jobs.migrate.environment).toBe('production');
    expect(flow.jobs.migrate.needs).toBe('ready');
    expect(flow.jobs.migrate.if).toBe("needs.ready.outputs.ready == 'true'");
    expect(flow.concurrency).toEqual({ group: 'production-migrations', 'cancel-in-progress': false });
    expect(flow.permissions).toEqual({ contents: 'read' });
  });

  it('keeps secrets out of the job that runs without approval', () => {
    expect(text(flow.jobs.ready)).not.toContain('secrets.');
    expect(text(flow.jobs.migrate)).toContain('secrets.SUPABASE_ACCESS_TOKEN');
  });

  it('applies the commit CI tested, after a dry run', () => {
    const steps = flow.jobs.migrate.steps;
    const checkout = steps.find((s) => String(s.uses).startsWith('actions/checkout@'));
    expect(checkout.with.ref).toBe('${{ github.event.workflow_run.head_sha || github.sha }}');
    const names = steps.map((s) => s.name).filter(Boolean);
    expect(names.indexOf('What will change (dry run)')).toBeLessThan(names.indexOf('Apply'));
    expect(text(steps)).not.toContain('--include-all');
    expect(text(steps)).not.toContain('db reset');
  });

  it('pins every action to a full commit', () => {
    const uses = Object.values(flow.jobs).flatMap((job) => job.steps.map((s) => s.uses).filter(Boolean));
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
  });
});
