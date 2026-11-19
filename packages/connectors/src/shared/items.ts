import type { Source } from './types';

/**
 * A description of an "Action required" item (owner's Q6). The connectors never write to the list
 * themselves: they return descriptors, and the sprint that owns the list (S13) turns them into rows.
 * Severity follows the owner's fixed rules, never the AI.
 *
 * | Severity | Codes |
 * |---|---|
 * | High | `connection-broken`, `sync-failed`, `data-check-failed` |
 * | Medium | `possible-duplicate`, `bank-account-to-confirm`, `non-usd-records`, `connection-expiring`, `settings-mismatch` |
 * | Low | `test-mode-records-ignored`, `uncategorised-spending`, `opening-balance-entry` |
 */
export type ActionItemSeverity = 'High' | 'Medium' | 'Low';

export type ActionItemCode =
  | 'connection-broken'
  | 'sync-failed'
  | 'data-check-failed'
  | 'possible-duplicate'
  | 'bank-account-to-confirm'
  | 'non-usd-records'
  | 'connection-expiring'
  | 'settings-mismatch'
  | 'test-mode-records-ignored'
  | 'uncategorised-spending'
  | 'opening-balance-entry';

export const ACTION_ITEM_SEVERITY: Record<ActionItemCode, ActionItemSeverity> = {
  'connection-broken': 'High',
  'sync-failed': 'High',
  'data-check-failed': 'High',
  'possible-duplicate': 'Medium',
  'bank-account-to-confirm': 'Medium',
  'non-usd-records': 'Medium',
  'connection-expiring': 'Medium',
  'settings-mismatch': 'Medium',
  'test-mode-records-ignored': 'Low',
  'uncategorised-spending': 'Low',
  'opening-balance-entry': 'Low',
};

export interface ActionItemDescriptor {
  severity: ActionItemSeverity;
  code: ActionItemCode;
  companyId: string;
  source: Source | null;
  /** Plain English, one line. */
  title: string;
  /** Plain English: what happened and what to do. Never holds a secret. */
  message: string;
  /**
   * The same problem reported twice has the same key, so the list shows it once and the daily email
   * never repeats it.
   */
  dedupeKey: string;
  /** Facts for the screen and the links to the records involved. */
  details: Record<string, string | number | boolean | null>;
}

export function actionItem(
  input: Omit<ActionItemDescriptor, 'severity' | 'dedupeKey'> & { dedupeKey?: string },
): ActionItemDescriptor {
  return {
    ...input,
    severity: ACTION_ITEM_SEVERITY[input.code],
    dedupeKey: input.dedupeKey ?? [input.companyId, input.source ?? 'all', input.code].join(':'),
  };
}
