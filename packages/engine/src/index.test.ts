import { describe, it, expect } from 'vitest';
import * as engine from './index';
import { loadFixtures } from './test/load-fixtures';

describe('@stratiq/engine', () => {
  it('exports its name', () => {
    expect(engine.ENGINE_PACKAGE).toBe('@stratiq/engine');
  });

  it('runs the core and lists its result rows from the front door (S8.1.1)', () => {
    const inputs = loadFixtures('practice-company');
    const run = engine.computeCore(inputs, { asOf: inputs.company.data_as_of });
    expect(run.rulesVersion).toBe(engine.RULES_VERSION);
    expect(engine.RULES_VERSION).toBe(engine.METRIC_MAP_RULES_VERSION);
    expect(engine.coreResultRows(run).length).toBeGreaterThan(0);
  });
});
