import { describe, expect, it } from 'vitest';
import type { ActionItemsStore, ItemContent } from '@stratiq/db/action-items';
import { ENGINE_RUN_FUNCTION, SYNC_FUNCTIONS } from '../checks/job';
import { actionItemStore, itemContent } from '../checks/store';
import { CHECKS_VERSION } from '../checks/rules';
import type { Finding } from '../checks/types';
import { inngest } from '../client';
import { actionRequiredChecks, CHECKS_TRIGGER_IF, FUNCTION_FINISHED_EVENT } from './checks';
import { engineRun } from './engine';
import { quickBooksSync } from './quickbooks';
import { stripeDataSync } from './stripe-data';

describe('the checks job (S13.1.4)', () => {
  it('follows exactly the engine run and the two syncs, by their own full IDs', () => {
    // Pinned to each function's own full ID (Inngest's `absoluteId`: the app's ID, then the function's), so
    // renaming one can't silently stop the checks.
    const full = (f: { id(prefix?: string): string }) => f.id(inngest.id);
    expect(ENGINE_RUN_FUNCTION).toBe(full(engineRun));
    expect([...SYNC_FUNCTIONS]).toEqual([full(stripeDataSync), full(quickBooksSync)]);
    expect(CHECKS_TRIGGER_IF).toBe(
      "event.data.function_id == 'stratiqai-engine-run' || event.data.function_id == 'stratiqai-stripe-data-sync' || event.data.function_id == 'stratiqai-quickbooks-sync'",
    );
  });

  it('is triggered by Inngest’s own "function finished" event, with that filter', () => {
    expect(actionRequiredChecks.id()).toBe('action-required-checks');
    const triggers = (actionRequiredChecks as unknown as { opts: { triggers: unknown[] } }).opts.triggers;
    expect(triggers).toEqual([{ event: FUNCTION_FINISHED_EVENT, if: CHECKS_TRIGGER_IF }]);
    expect(FUNCTION_FINISHED_EVENT).toBe('inngest/function.finished');
  });
});

describe('the list on the store (S13.2.1)', () => {
  const finding: Finding = {
    rule: 'setup_entry',
    ruleVersion: 1,
    priority: 'low',
    key: 'setup_entry:company',
    title: 'Your books start with a setup entry',
    message: 'Your books start with an opening-balance entry on November 1, 2024.',
    fix: 'Nothing to fix.',
    view: { kind: 'page', page: 'cash' },
    inEmail: false,
  };

  it('stores a finding with the catalogue’s version line', () => {
    expect(itemContent(finding)).toEqual({
      rule: 'setup_entry',
      ruleVersion: 1,
      checksVersion: CHECKS_VERSION,
      priority: 'low',
      key: 'setup_entry:company',
      title: finding.title,
      message: finding.message,
      fix: finding.fix,
      viewTarget: { kind: 'page', page: 'cash' },
      inEmail: false,
    });
  });

  it('applies resolves first, then refreshes, then new items', async () => {
    const calls: string[] = [];
    const seen: { open?: readonly ItemContent[] } = {};
    const items: ActionItemsStore = {
      live: async () => [],
      resolve: async (_c, ids) => void calls.push(`resolve ${ids.join(',')}`),
      refresh: async (_c, list) => void calls.push(`refresh ${list.map((r) => r.id).join(',')}`),
      open: async (_c, list) => {
        seen.open = list;
        calls.push(`open ${list.length}`);
      },
      unsent: async () => [],
      markEmailed: async () => undefined,
    };
    await actionItemStore(items).apply(
      'company-1',
      { open: [finding], refresh: [{ id: 'b', finding }], resolve: ['a'] },
      { runId: 'run-1', now: '2026-11-20T06:00:00Z' },
    );
    expect(calls).toEqual(['resolve a', 'refresh b', 'open 1']);
    expect(seen.open?.[0]?.checksVersion).toBe(CHECKS_VERSION);
  });
});
