import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { checkWalls, importsOf } from './walls.mjs';

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), 'walls-'));
  for (const [path, body] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, body);
  }
  return root;
}

describe('import walls', () => {
  it('finds every kind of import', () => {
    const code = `import a from 'x'; import type {B} from "y"; export * from 'z'; const c = await import('w'); require('v'); import 'side';`;
    expect(importsOf(code).sort()).toEqual(['side', 'v', 'w', 'x', 'y', 'z']);
  });

  it('passes a clean repo', () => {
    const root = repo({
      'packages/billing/src/index.ts': `export const k = process.env.STRIPE_BILLING_SECRET_KEY;`,
      'packages/connectors/src/stripe-data/index.ts': `export const k = process.env.STRIPE_DATA_SANDBOX_KEY;`,
      'packages/engine/src/index.ts': `import { a } from './a'; export const b = a;`,
      'packages/engine/src/a.ts': `export const a = 1;`,
    });
    expect(checkWalls(root)).toEqual([]);
  });

  it('fails when billing imports the Stripe data connector', () => {
    const root = repo({
      'packages/billing/src/index.ts': `import { x } from '@stratiq/connectors/stripe-data'; export { x };`,
    });
    expect(checkWalls(root).map((v) => v.rule)).toContain('two-stripes');
  });

  it('fails when the connectors import billing', () => {
    const root = repo({
      'packages/connectors/src/stripe-data/index.ts': `import { x } from '@stratiq/billing'; export { x };`,
    });
    expect(checkWalls(root).map((v) => v.rule)).toContain('two-stripes');
  });

  it('fails when one side names the other side’s key', () => {
    const root = repo({
      'packages/billing/src/index.ts': `export const k = process.env.STRIPE_DATA_SANDBOX_KEY;`,
      'packages/connectors/src/stripe-data/index.ts': `export const k = process.env.STRIPE_BILLING_SECRET_KEY;`,
    });
    expect(checkWalls(root)).toHaveLength(2);
  });

  it('fails when a package.json crosses the wall', () => {
    const root = repo({
      'packages/billing/package.json': JSON.stringify({
        dependencies: { '@stratiq/connectors': 'workspace:*' },
      }),
    });
    expect(checkWalls(root)).toHaveLength(1);
  });

  it('fails when the engine does any I/O', () => {
    const root = repo({
      'packages/engine/src/a.ts': `import { readFileSync } from 'node:fs'; export const a = readFileSync;`,
      'packages/engine/src/b.ts': `import { createClient } from '@supabase/supabase-js'; export const b = createClient;`,
      'packages/engine/src/c.ts': `export const c = () => fetch('https://example.com');`,
      'packages/engine/src/d.ts': `export const d = () => Date.now();`,
      'packages/engine/src/e.ts': `export const e = process.env.X;`,
    });
    const rules = checkWalls(root);
    expect(rules).toHaveLength(5);
    expect(rules.every((v) => v.rule === 'engine-pure')).toBe(true);
  });

  it('lets engine tests use vitest', () => {
    const root = repo({
      'packages/engine/src/a.test.ts': `import { it } from 'vitest'; import { a } from './a'; it('x', () => a);`,
      'packages/engine/src/a.ts': `export const a = 1;`,
    });
    expect(checkWalls(root)).toEqual([]);
  });

  it('fails when a screen calculates from a run, imports the engine, or reads the Nova snapshot', () => {
    const root = repo({
      'apps/app/src/app/(app)/home/a.tsx': `import { practiceRun } from '@stratiq/mock-run'; export const t = practiceRun.results.reduce((s, r) => s + (r.value ?? 0), 0);`,
      'apps/app/src/app/(app)/home/b.tsx': `import { findResult as f, practiceRun as p } from '@stratiq/mock-run'; export const m = f(p, 'mrr', '2026-10')!.value / 100;`,
      'packages/ui/src/nova/c.tsx': `import { core } from '@stratiq/engine'; export { core };`,
      'apps/app/src/lib/d.ts': `import { SNAP } from '../../../../reference/nova/src/engine/metrics'; export { SNAP };`,
    });
    const found = checkWalls(root);
    expect(found).toHaveLength(4);
    expect(found.every((v) => v.rule === 'screens-never-calculate')).toBe(true);
  });

  it('lets a screen look up and show a run value, and leaves code that reads no run alone', () => {
    const root = repo({
      'apps/app/src/app/(app)/home/a.tsx': `import { findResult, practiceRun } from '@stratiq/mock-run'; export const m = findResult(practiceRun, 'mrr', '2026-10')?.value;`,
      'apps/app/src/app/admin/leads/page.tsx': `export const total = [1, 2].reduce((s, n) => s + n, 0);`,
      'packages/mock-run/src/lookup.ts': `import type { SavedRun } from '@stratiq/mock-run'; export const n = (r: SavedRun) => r.results.length;`,
    });
    expect(checkWalls(root)).toEqual([]);
  });

  it('fails when the AI CFO imports the engine, the connectors, billing or other database code', () => {
    const root = repo({
      'packages/ai/src/a.ts': `import { computeCore } from '@stratiq/engine'; export { computeCore };`,
      'packages/ai/src/b.ts': `import { x } from '@stratiq/connectors/stripe-data'; export { x };`,
      'packages/ai/src/c.ts': `import { createServerDb } from '@stratiq/db/connectors'; export { createServerDb };`,
    });
    const found = checkWalls(root).filter((v) => v.rule === 'ai-reads-saved-runs');
    expect(found.map((v) => v.file).sort()).toEqual([
      'packages/ai/src/a.ts',
      'packages/ai/src/b.ts',
      'packages/ai/src/c.ts',
    ]);
  });

  it('lets the AI CFO read through the read API, and its tests build a run with the engine', () => {
    const root = repo({
      'packages/ai/src/run/engine-reader.ts': `import { drillDown } from '@stratiq/db/engine-runs'; export { drillDown };`,
      'packages/ai/src/testing/engine-source.ts': `import { computeCore } from '@stratiq/engine'; export { computeCore };`,
      'packages/ai/src/run/engine-reader.test.ts': `import { computeCore } from '@stratiq/engine'; export { computeCore };`,
    });
    expect(checkWalls(root)).toEqual([]);
  });

  it('fails when billing code gives someone access to a company', () => {
    const root = repo({
      'packages/billing/src/a.ts': `export const go = (db) => db.from('memberships').insert({ role: 'advisor' });`,
      'packages/billing/src/b.ts': `export const go = (db) => db.rpc('accept_invites_for', { p_user_id: 'x' });`,
      'apps/app/src/app/api/webhooks/billing/route.ts': `export const go = (db) => db\n  .from('invites')\n  .upsert({ role: 'owner' });`,
      'apps/app/src/lib/checkout.ts': `import { x } from '@stratiq/billing'; import { sendInvite } from '@/lib/invites/send'; export { x, sendInvite };`,
    });
    const found = checkWalls(root).filter((v) => v.rule === 'billing-never-grants-access');
    expect(found.map((v) => v.file).sort()).toEqual([
      'apps/app/src/app/api/webhooks/billing/route.ts',
      'apps/app/src/lib/checkout.ts',
      'packages/billing/src/a.ts',
      'packages/billing/src/b.ts',
    ]);
  });

  it('fails when the code that decides access looks at a plan or at billing', () => {
    const root = repo({
      'apps/app/src/lib/auth/session.ts': `export const allowed = (company) => company.plan_code !== null;`,
      'apps/app/src/lib/invites/accept.ts': `import { x } from '@stratiq/billing'; export { x };`,
    });
    const found = checkWalls(root).filter((v) => v.rule === 'billing-never-grants-access');
    expect(found.map((v) => v.file).sort()).toEqual([
      'apps/app/src/lib/auth/session.ts',
      'apps/app/src/lib/invites/accept.ts',
    ]);
  });

  it('lets billing count the people in a company, and lets staff screens show the plan', () => {
    const root = repo({
      'packages/billing/src/slots.ts': `export const used = (db) => db.from('memberships').select('id');`,
      'apps/app/src/app/admin/(console)/clients/page.tsx': `export const plan = (c) => c.plan_code;`,
      'apps/app/src/lib/invites/send.ts': `export const go = (db) => db.from('invites').insert({});`,
    });
    expect(checkWalls(root)).toEqual([]);
  });

  it('passes on this repo', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    expect(checkWalls(root)).toEqual([]);
  });
});
