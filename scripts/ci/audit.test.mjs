// Security sprint SEC1.E: the dependency audit blocks high and critical advisories outside the allowed paths.
import { describe, it, expect } from 'vitest';
import { blockingFindings } from './audit.mjs';

const advisory = (id, severity, module, paths) => ({
  github_advisory_id: id,
  severity,
  module_name: module,
  patched_versions: '>=9.9.9',
  findings: [{ paths }],
});
const report = (...advisories) => ({ advisories: Object.fromEntries(advisories.map((a, i) => [i, a])) });
const allowed = [{ path: '.>inngest-cli>tar', until: '2027-01-31', why: 'test' }];

describe('dependency audit', () => {
  it('blocks a high or critical advisory', () => {
    const found = blockingFindings(
      report(advisory('GHSA-1', 'critical', 'x', ['.>x'])),
      '2026-12-16',
      allowed,
    );
    expect(found.map((f) => f.id)).toEqual(['GHSA-1']);
  });

  it('ignores moderate and low', () => {
    const r = report(advisory('GHSA-2', 'moderate', 'x', ['.>x']), advisory('GHSA-3', 'low', 'y', ['.>y']));
    expect(blockingFindings(r, '2026-12-16', allowed)).toEqual([]);
  });

  it('allows a listed path until its review date, and blocks it after', () => {
    const r = report(advisory('GHSA-4', 'high', 'tar', ['.>inngest-cli>tar']));
    expect(blockingFindings(r, '2027-01-31', allowed)).toEqual([]);
    expect(blockingFindings(r, '2027-02-01', allowed).map((f) => f.id)).toEqual(['GHSA-4']);
  });

  it('still blocks the same package reached through any other path', () => {
    const r = report(advisory('GHSA-5', 'high', 'tar', ['.>inngest-cli>tar', 'apps__app>something>tar']));
    expect(blockingFindings(r, '2026-12-16', allowed)[0].paths).toEqual(['apps__app>something>tar']);
  });
});
