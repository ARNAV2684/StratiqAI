// Import walls (S1.1.5, S4.4.3). Three rules the build must never break:
//
// 1. The two Stripes never mix. `packages/billing` can't import `@stratiq/connectors`, and
//    `packages/connectors` can't import `@stratiq/billing`. Each side may only name its own
//    environment variables (`STRIPE_BILLING_*` vs `STRIPE_DATA_*` / `STRIPE_CONNECT_*`).
// 2. The engine is pure. `packages/engine` imports nothing but its own files: no Node built-ins,
//    no network, no database, no environment, no clock.
// 3. Nothing in `packages/` imports from `apps/`.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SOURCE = /\.(ts|tsx|mts|mjs|js|jsx)$/;
const SKIP_DIRS = new Set(['node_modules', '.next', 'dist', '.turbo', 'coverage']);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (SOURCE.test(name)) out.push(full);
  }
  return out;
}

/** Every module specifier a file imports, re-exports or requires. */
export function importsOf(code) {
  const found = [];
  const patterns = [
    /\bimport\s+(?:type\s+)?(?:[^'"()]*?\s+from\s+)?['"]([^'"]+)['"]/g,
    /\bexport\s+(?:type\s+)?[^'"]*?\s+from\s+['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const re of patterns) for (const m of code.matchAll(re)) found.push(m[1]);
  return found;
}

const isTest = (file) => /(\.test\.|\.spec\.|__tests__|[\\/]test[\\/]|[\\/]eval[\\/])/.test(file);

/**
 * Check the walls under `root` (the repo root). Returns a list of violations; empty means clean.
 * @param {string} root
 * @returns {{file: string, rule: string, detail: string}[]}
 */
export function checkWalls(root) {
  const violations = [];
  const add = (file, rule, detail) =>
    violations.push({ file: relative(root, file).split(sep).join('/'), rule, detail });

  // Rule 1: the two Stripes.
  for (const file of walk(join(root, 'packages', 'billing'))) {
    const code = readFileSync(file, 'utf8');
    for (const spec of importsOf(code)) {
      if (spec.startsWith('@stratiq/connectors') || /connectors[\\/]/.test(spec))
        add(file, 'two-stripes', `billing imports "${spec}"`);
    }
    const bad = code.match(/STRIPE_(DATA|CONNECT|PLATFORM)_[A-Z_]+/);
    if (bad && !isTest(file)) add(file, 'two-stripes', `billing names the data-side variable ${bad[0]}`);
  }
  for (const file of walk(join(root, 'packages', 'connectors'))) {
    const code = readFileSync(file, 'utf8');
    for (const spec of importsOf(code)) {
      if (spec.startsWith('@stratiq/billing') || /(^|[\\/])billing([\\/]|$)/.test(spec))
        add(file, 'two-stripes', `connectors imports "${spec}"`);
    }
    const bad = code.match(/STRIPE_BILLING_[A-Z_]+/);
    if (bad && !isTest(file)) add(file, 'two-stripes', `connectors names the billing variable ${bad[0]}`);
  }
  const depsOf = (pkg) => {
    const p = join(root, 'packages', pkg, 'package.json');
    if (!existsSync(p)) return {};
    const j = JSON.parse(readFileSync(p, 'utf8'));
    return { ...j.dependencies, ...j.devDependencies, ...j.peerDependencies };
  };
  if ('@stratiq/connectors' in depsOf('billing'))
    add(join(root, 'packages/billing/package.json'), 'two-stripes', 'billing depends on @stratiq/connectors');
  if ('@stratiq/billing' in depsOf('connectors'))
    add(
      join(root, 'packages/connectors/package.json'),
      'two-stripes',
      'connectors depends on @stratiq/billing',
    );

  // Rule 2: the engine is pure.
  for (const file of walk(join(root, 'packages', 'engine', 'src'))) {
    const code = readFileSync(file, 'utf8');
    const test = isTest(file);
    for (const spec of importsOf(code)) {
      const relativeImport = spec.startsWith('./') || spec.startsWith('../');
      const allowedInTests = test && (spec === 'vitest' || spec === 'fast-check' || spec.startsWith('node:'));
      if (!relativeImport && !allowedInTests) add(file, 'engine-pure', `engine imports "${spec}"`);
      if (relativeImport && /\.\.[\\/]\.\.[\\/]\.\.[\\/]/.test(spec) && !test)
        add(file, 'engine-pure', `engine reaches outside its package: "${spec}"`);
    }
    if (!test) {
      for (const [re, what] of [
        [/\bprocess\.env\b/, 'process.env'],
        [/\bfetch\s*\(/, 'fetch()'],
        [/\bDate\.now\s*\(/, 'Date.now()'],
        [/\bnew Date\s*\(\s*\)/, 'new Date() with no argument'],
        [/\bMath\.random\s*\(/, 'Math.random()'],
      ]) {
        if (re.test(code)) add(file, 'engine-pure', `engine uses ${what}`);
      }
    }
  }
  const engineDeps = Object.keys(depsOf('engine')).filter(
    (d) => d.startsWith('@stratiq/') && d !== '@stratiq/config',
  );
  if (engineDeps.length)
    add(
      join(root, 'packages/engine/package.json'),
      'engine-pure',
      `engine depends on ${engineDeps.join(', ')}`,
    );

  // Rule 3: packages never import apps.
  for (const file of walk(join(root, 'packages'))) {
    for (const spec of importsOf(readFileSync(file, 'utf8'))) {
      if (/(^|[\\/])apps[\\/](app|web)[\\/]/.test(spec))
        add(file, 'no-app-imports', `package imports "${spec}"`);
    }
  }
  return violations;
}
