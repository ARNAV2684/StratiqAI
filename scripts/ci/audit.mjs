#!/usr/bin/env node
// Security sprint SEC1.E: fail on any high or critical advisory, except one reached ONLY through a path listed
// in ALLOWED below (each with a reason and a review date). A listed path past its review date fails too.
// Usage: pnpm audit:deps   (reads `pnpm audit --json`; exits 1 when something must be fixed)
import { execFileSync } from 'node:child_process';

/** Exact dependency paths (as `pnpm audit` prints them) allowed to carry a high advisory, until `until`. */
export const ALLOWED = [
  {
    path: '.>inngest-cli>tar',
    until: '2027-01-31',
    why:
      "inngest-cli's installer (a dev tool, never shipped) unpacks Inngest's own release with tar 7; " +
      'tar 8 breaks that installer on Linux. Look again when inngest-cli moves to tar 8.',
  },
];

const BLOCKING = new Set(['high', 'critical']);

/** The findings that must be fixed, from `pnpm audit --json` output, on the given day (YYYY-MM-DD). */
export function blockingFindings(report, today, allowed = ALLOWED) {
  const out = [];
  for (const advisory of Object.values(report.advisories ?? {})) {
    if (!BLOCKING.has(advisory.severity)) continue;
    const paths = advisory.findings.flatMap((f) => f.paths);
    const open = paths.filter((p) => !allowed.some((a) => a.path === p && today <= a.until));
    if (open.length > 0) {
      out.push({
        id: advisory.github_advisory_id,
        severity: advisory.severity,
        module: advisory.module_name,
        patched: advisory.patched_versions,
        paths: open,
      });
    }
  }
  return out;
}

if (process.argv[1]?.endsWith('audit.mjs')) {
  let raw;
  try {
    raw = execFileSync('pnpm', ['audit', '--json'], {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
  } catch (error) {
    raw = error.stdout; // pnpm audit exits non-zero when it finds anything; the report is still on stdout
  }
  const report = JSON.parse(raw);
  const today = new Date().toISOString().slice(0, 10);
  const blocking = blockingFindings(report, today);
  for (const a of ALLOWED) console.log(`allowed until ${a.until}: ${a.path} (${a.why})`);
  if (blocking.length === 0) {
    console.log('Dependency audit: no high or critical advisory outside the allowed paths.');
  } else {
    for (const b of blocking)
      console.error(`${b.severity} ${b.id} ${b.module} (fixed in ${b.patched}) via ${b.paths.join(', ')}`);
    console.error(
      `Dependency audit: ${blocking.length} high or critical advisories to fix (docs/security/dependencies.md).`,
    );
    process.exit(1);
  }
}
