// Import walls (S1.1.5, S4.4.3). Three rules the build must never break:
//
// 1. The two Stripes never mix. `packages/billing` can't import `@stratiq/connectors`, and
//    `packages/connectors` can't import `@stratiq/billing`. Each side may only name its own
//    environment variables (`STRIPE_BILLING_*` vs `STRIPE_DATA_*` / `STRIPE_CONNECT_*`).
// 2. The engine is pure. `packages/engine` imports nothing but its own files: no Node built-ins,
//    no network, no database, no environment, no clock.
// 3. Nothing in `packages/` imports from `apps/`.
// 4. Screens never calculate (S2.2.6): no import of the Nova snapshot, no engine in screens, and no
//    sums on the values of a saved run.
// 5. The AI CFO reads saved runs only (S11.1, ADR-0090). Outside its tests, `packages/ai` reads numbers
//    through the engine's read API (`@stratiq/db/engine-runs`) and imports neither the engine's maths,
//    nor the connectors or billing, nor any other part of `@stratiq/db`.
// 6. Billing never grants access (security sprint SEC2.F). Billing code can't create or change a
//    membership, invite, staff row or break-glass access, and the code that decides access
//    (`lib/auth`, `lib/invites`) never looks at a plan or at billing. Only an accepted invite lets someone in.
// 7. The server's own key has a list (security sprint SEC4.B). It skips row-level security, so only the files in
//    `server-key-files.mjs` may use it, and those that work for a signed-in person only through
//    `companyAdminClient`, which checks their company and role first.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { SERVER_KEY_FILES } from './server-key-files.mjs';

export { SERVER_KEY_FILES };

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

const SECRET = /\b(?:SUPABASE_SECRET_KEY|SERVICE_ROLE_KEY|SUPABASE_SERVICE_ROLE_KEY)\b/;
const PLAIN_KEY = /\b(?:createAdminClient|createServerDb|serverDbFromEnv)\b/;

/** How a file gets at the server's own key: `plain`, `guarded` and the `secret` itself. Comments don't count. */
export function serverKeyUse(rel, code) {
  const bare = code.replace(/(^|\s)\/\*[\s\S]*?\*\//g, '$1').replace(/(^|\s)\/\/.*$/gm, '$1');
  const importsAdmin = importsOf(bare).some(
    (s) => /(^|\/)supabase\/admin$/.test(s) || (s === './admin' && /\/lib\/supabase\/[^/]+$/.test(rel)),
  );
  return {
    plain: importsAdmin || PLAIN_KEY.test(bare),
    guarded: /\bcompanyAdminClient\b/.test(bare),
    secret: SECRET.test(bare),
  };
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

  // Rule 4: screens never calculate (S2.2.6, rule 6, lesson E18). Numbers come only from a saved run.
  //  a. Nothing imports the read-only Nova snapshot (`reference/nova/`): its maths is never ported.
  //  b. No screen file (`.tsx` in apps/ or packages/ui) imports the engine.
  //  c. A file that reads a run (`@stratiq/mock-run`) does no sums on its values: no `.reduce(`,
  //     no arithmetic on a `.value`.
  const codeFiles = [
    ...walk(join(root, 'apps')),
    ...walk(join(root, 'packages')),
    ...walk(join(root, 'scripts')),
  ];
  for (const file of codeFiles) {
    if (isTest(file)) continue;
    const code = readFileSync(file, 'utf8');
    const specs = importsOf(code);
    for (const spec of specs) {
      if (/(^|[\\/])reference[\\/]nova([\\/]|$)/.test(spec))
        add(file, 'screens-never-calculate', `imports the Nova snapshot "${spec}"`);
    }
    const rel = relative(root, file).split(sep).join('/');
    const isScreen = file.endsWith('.tsx') && (rel.startsWith('apps/') || rel.startsWith('packages/ui/'));
    if (isScreen && specs.some((s) => s === '@stratiq/engine' || s.startsWith('@stratiq/engine/')))
      add(file, 'screens-never-calculate', 'a screen imports the engine; read a saved run instead');
    const readsRun = specs.some((s) => s === '@stratiq/mock-run' || s.startsWith('@stratiq/mock-run/'));
    if (readsRun && !rel.startsWith('packages/mock-run/')) {
      if (/\.reduce\s*\(/.test(code)) add(file, 'screens-never-calculate', 'sums run data with .reduce()');
      if (/\.value\s*[-+*/%]|[-+*/%]\s*[\w$.?!\]]*\.value\b/.test(code))
        add(file, 'screens-never-calculate', 'does arithmetic on a run value');
    }
  }

  // Rule 5: the AI CFO reads saved runs only.
  for (const file of walk(join(root, 'packages', 'ai', 'src'))) {
    if (isTest(file) || /[\\/]testing[\\/]/.test(file)) continue;
    for (const spec of importsOf(readFileSync(file, 'utf8'))) {
      if (spec === '@stratiq/engine' || spec.startsWith('@stratiq/engine/'))
        add(file, 'ai-reads-saved-runs', `the AI imports the engine "${spec}"; read a saved run instead`);
      if (/^@stratiq\/(connectors|billing)(\/|$)/.test(spec))
        add(file, 'ai-reads-saved-runs', `the AI imports "${spec}"`);
      if (spec.startsWith('@stratiq/db') && spec !== '@stratiq/db/engine-runs')
        add(file, 'ai-reads-saved-runs', `the AI imports "${spec}"; only @stratiq/db/engine-runs is allowed`);
    }
  }

  // Rule 6: billing never grants access. A webhook runs with the server's own key, past row-level security,
  // so this is checked in the code as well as in the database (pgTAP 0031).
  const WRITES_ACCESS =
    /\.from\(\s*['"](?:memberships|invites|staff|break_glass_access)['"]\s*\)\s*\.(?:insert|upsert|update|delete)\s*\(|accept_invites_for|open_break_glass/;
  for (const file of [
    ...walk(join(root, 'packages', 'billing', 'src')),
    ...walk(join(root, 'apps', 'app', 'src')),
  ]) {
    if (isTest(file)) continue;
    const code = readFileSync(file, 'utf8');
    const specs = importsOf(code);
    const rel = relative(root, file).split(sep).join('/');
    const usesBilling = specs.some((s) => /^@stratiq\/billing(\/|$)/.test(s));
    if (usesBilling || /(^|\/)billing\//.test(rel)) {
      if (WRITES_ACCESS.test(code))
        add(file, 'billing-never-grants-access', 'billing code creates or changes access');
      if (specs.some((s) => /(^|\/)lib\/invites(\/|$)/.test(s)))
        add(file, 'billing-never-grants-access', 'billing code imports the invites code');
    }
    if (
      /^apps\/app\/src\/lib\/(auth|invites)\//.test(rel) &&
      (usesBilling || /\bplan_code\b|\bbilling_/.test(code))
    )
      add(file, 'billing-never-grants-access', 'the code that decides access looks at a plan or at billing');
  }

  // Rule 7: the server's own key has a list.
  for (const file of codeFiles) {
    if (isTest(file)) continue;
    const rel = relative(root, file).split(sep).join('/');
    // The walls name every way in, so they would find themselves.
    if (/^packages\/config\/src\/(walls|server-key-files)\.mjs$/.test(rel)) continue;
    const use = serverKeyUse(rel, readFileSync(file, 'utf8'));
    const listed = Object.hasOwn(SERVER_KEY_FILES, rel) ? SERVER_KEY_FILES[rel] : null;
    if (!listed) {
      if (use.plain || use.guarded || use.secret)
        add(
          file,
          'server-key',
          "uses the server's own database key and isn't on the list (packages/config/src/server-key-files.mjs); use the person's own client, or have the new use reviewed and listed",
        );
    } else if (!use.plain && !use.guarded && !use.secret) {
      add(file, 'server-key', "no longer uses the server's key: take it off the list");
    } else if (listed.key === 'guarded' && (use.plain || (use.secret && !listed.namesSecret))) {
      add(file, 'server-key', 'works for a signed-in person: get the key from companyAdminClient only');
    }
  }

  // Rule 3: packages never import apps.
  for (const file of walk(join(root, 'packages'))) {
    for (const spec of importsOf(readFileSync(file, 'utf8'))) {
      if (/(^|[\\/])apps[\\/](app|web)[\\/]/.test(spec))
        add(file, 'no-app-imports', `package imports "${spec}"`);
    }
  }
  return violations;
}
