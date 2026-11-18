import { describe, it, expect } from 'vitest';
import { isValidMessage } from './commit-msg.mjs';

describe('commit message check', () => {
  it('accepts block IDs, sprint IDs and conventional types', () => {
    for (const m of [
      'S1.2.3: add RLS check script',
      'W2.1: build pages',
      'S4: sprint log',
      'fix: handle an empty ledger month',
      'docs(plan): fix a link',
      'Merge pull request #12 from ARNAV2684/s1-2-supabase-local',
      'Revert "S1.2.3: add RLS check script"',
    ])
      expect(isValidMessage(m), m).toBe(true);
  });

  it('refuses everything else', () => {
    for (const m of [
      'update stuff',
      'S1.2.3 add RLS check',
      'wip',
      'S1.2.3: x',
      'Fix: capital type',
      `S1.1.1: ${'x'.repeat(120)}`,
    ])
      expect(isValidMessage(m), m).toBe(false);
  });
});
