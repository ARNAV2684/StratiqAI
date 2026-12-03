/**
 * S13.2.2 · One problem, one item: compare what the checks found today with the company's list.
 *
 * - A finding with no live item (open or dismissed) under its "same problem" key opens a new item.
 * - A finding whose item is still live refreshes it (message, priority, rule version, last seen); its
 *   status stays as it is, so a dismissed item stays dismissed while the problem lasts.
 * - A live item the checks no longer find closes itself as resolved, dismissed ones included. If the same
 *   problem comes back later, it opens a new item (Arnav, 3 Dec 2026: "Close it, then a new one").
 *
 * Only the rules that actually ran can close items: after a failed engine run only `engine_run_failed`
 * runs, so the rest of the list stays as it was. A rule that never closes itself (`runway_moved`,
 * Wave 5) is never resolved here.
 *
 * Pure: no database, no clock. The job (functions/checks.ts) applies the result through the store.
 */
import type { Finding } from './types';

export type ItemStatus = 'open' | 'dismissed' | 'resolved';

/** An item as the list holds it: only what comparing needs. */
export interface ListedItem {
  id: string;
  rule: string;
  key: string;
  status: ItemStatus;
}

export interface ItemChanges {
  /** New items, one per finding with no live item. */
  open: Finding[];
  /** Live items found again: their ID and today's finding. */
  refresh: { id: string; finding: Finding }[];
  /** Live items no longer found: their IDs, to close as resolved. */
  resolve: string[];
}

/** Rules whose items stay until dismissed or replaced (checks.md, "Closes itself: No"). */
export const NEVER_CLOSES_ITSELF: ReadonlySet<string> = new Set(['runway_moved']);

/**
 * The changes that bring the list in line with today's findings.
 *
 * `ran` names the rules that ran this time. A finding of a rule outside it is a mistake by the caller
 * and throws, so a partial run can never open or close another rule's items by accident.
 */
export function reconcile(
  items: readonly ListedItem[],
  findings: readonly Finding[],
  ran: ReadonlySet<string>,
): ItemChanges {
  for (const f of findings)
    if (!ran.has(f.rule)) throw new Error(`reconcile: finding of rule ${f.rule}, which did not run`);

  const live = new Map<string, ListedItem>();
  for (const item of items) {
    if (item.status === 'resolved') continue;
    // Two live items under one key can't exist (the database refuses it); keep the first if it ever did.
    if (!live.has(item.key)) live.set(item.key, item);
  }

  const changes: ItemChanges = { open: [], refresh: [], resolve: [] };
  const found = new Set<string>();
  for (const f of findings) {
    if (found.has(f.key)) continue; // one item per problem, even if a rule repeated itself
    found.add(f.key);
    const item = live.get(f.key);
    if (item) changes.refresh.push({ id: item.id, finding: f });
    else changes.open.push(f);
  }
  for (const item of live.values()) {
    if (found.has(item.key) || !ran.has(item.rule) || NEVER_CLOSES_ITSELF.has(item.rule)) continue;
    changes.resolve.push(item.id);
  }
  return changes;
}
