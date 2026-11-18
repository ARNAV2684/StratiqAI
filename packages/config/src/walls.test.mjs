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

  it('passes on this repo', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    expect(checkWalls(root)).toEqual([]);
  });
});
