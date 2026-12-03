import { describe, expect, it } from 'vitest';
import { computeCore, coreResultRows } from '@stratiq/engine';
import { practiceInputs } from '../engine/practice.testing';
import { NO_DETAILS, practiceInput } from './answer-key.testing';
import { runChecks } from './index';

/**
 * Planted case 7 (docs/data/practice-company.md): every Stripe record of the practice company is test
 * mode. Run as a live company, they are all left out and "test-mode records ignored" (Low) appears.
 * Expected count: 12 subscriptions + 208 invoices + 209 invoice lines = 429, counted by hand from the raw
 * files in fixtures/practice-company/stripe/ (every record has `livemode: false`).
 */
describe('the practice company run as a live company', () => {
  it(
    'raises the Low test-mode item with the count the engine saved',
    () => {
      const inputs = practiceInputs();
      const live = { ...inputs, company: { ...inputs.company, is_test_company: false } };
      const rows = coreResultRows(computeCore(live, { asOf: inputs.company.data_as_of })).map((r) => ({
        metric: r.metric,
        period: r.period,
        scenario: r.scenario,
        value: r.value,
        unit: r.unit,
        label: r.label,
      }));
      const findings = runChecks(practiceInput({ rows, isTestCompany: false, details: NO_DETAILS }));
      const item = findings.find((f) => f.rule === 'test_mode_ignored');
      expect(item).toMatchObject({ priority: 'low', inEmail: false, key: 'test_mode_ignored:company' });
      expect(item!.message).toBe('429 Stripe test-mode records are left out of your numbers.');
    },
    // One whole engine run: about ten times its local time, with CI's slower runner in mind (E39, E62).
    60_000,
  );
});
