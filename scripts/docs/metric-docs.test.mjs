// S5.3 · The generated guard table and metric pages match docs/data/metric-map.yaml.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generate, loadMap, PAGES_DIR } from './generate-metric-docs.mjs';

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

describe('metric map', () => {
  it('is in step with the generated files (run pnpm docs:metrics)', () => {
    const files = generate();
    for (const [path, text] of files) {
      expect(existsSync(path), `${path} is missing: run pnpm docs:metrics`).toBe(true);
      expect(read(path), `${path} is out of date: run pnpm docs:metrics`).toBe(text);
    }
    const pages = readdirSync(PAGES_DIR).map((name) => join(PAGES_DIR, name));
    expect(pages.sort()).toEqual([...files.keys()].filter((p) => p.startsWith(PAGES_DIR)).sort());
  });

  it('has one complete entry per metric', () => {
    const { metrics, rulesVersion } = loadMap();
    expect(rulesVersion).toMatch(/^\d{4}\.\d{2}\.\d{2}-\d+$/);
    expect(metrics.length).toBeGreaterThanOrEqual(25);
    for (const m of metrics) {
      expect(m.edge_cases.length, m.id).toBeGreaterThan(0);
      expect(Object.keys(m.inputs).length + m.derived_from.length, m.id).toBeGreaterThan(0);
    }
  });

  it('rejects a broken map', () => {
    expect(() => loadMap('rules_version: 1\nmetrics:\n  - id: x\n    name: X\n')).toThrow(/missing/);
    expect(() =>
      loadMap(
        'rules_version: 1\nmetrics:\n  - {id: x, name: X, technical_name: X, rule: 1, edge_cases: [a], golden_test: t, same_inputs_as: nope}\n',
      ),
    ).toThrow(/same_inputs_as/);
  });
});
