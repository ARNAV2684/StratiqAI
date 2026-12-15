// Security sprint SEC1.D: CODEOWNERS covers the security-sensitive paths, and every path it names exists.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rules = readFileSync(join(root, '.github', 'CODEOWNERS'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => {
    const [path, ...owners] = line.split(/\s+/);
    return { path, owners };
  });

/** The owners of a repo path: the last matching rule wins (directory rules end in '/'). */
const ownersOf = (file) => {
  let found = [];
  for (const { path, owners } of rules) {
    const p = path.replace(/^\//, '');
    if (p.endsWith('/') ? file.startsWith(p) : file === p) found = owners;
  }
  return found;
};

describe('CODEOWNERS', () => {
  it('names only paths that exist, each with at least one owner', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const { path, owners } of rules) {
      expect(existsSync(join(root, path.replace(/^\//, ''))), path).toBe(true);
      expect(owners.length, path).toBeGreaterThan(0);
      for (const o of owners) expect(o).toMatch(/^@[A-Za-z0-9-]+(\/[A-Za-z0-9-]+)?$/);
    }
  });

  it('covers the migrations, auth, the master key, the API, connectors, Nova tools, CI and itself', () => {
    for (const file of [
      'supabase/migrations/20261119014343_profiles_and_memberships.sql',
      'supabase/config.toml',
      'apps/app/src/lib/auth/session.ts',
      'apps/app/src/lib/supabase/admin.ts',
      'apps/app/src/app/api/nova/ask/route.ts',
      'apps/app/src/proxy.ts',
      'apps/app/src/env.ts',
      'packages/connectors/src/shared/secret-store.ts',
      'packages/ai/src/tools/toolset.ts',
      '.github/workflows/ci.yml',
      '.github/workflows/production-migrations.yml',
      '.github/CODEOWNERS',
    ]) {
      expect(ownersOf(file), file).not.toEqual([]);
    }
  });
});
