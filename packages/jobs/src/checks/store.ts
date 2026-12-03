/**
 * S13 chunk D · The checks job's list, on `@stratiq/db/action-items`: findings become stored items with
 * the catalogue's version line, and the comparison's changes are applied resolve-first.
 */
import type { Db, Json } from '@stratiq/db';
import { supabaseActionItems, type ActionItemsStore, type ItemContent } from '@stratiq/db/action-items';
import { supabaseEngineReadSource } from '@stratiq/db/engine-runs';
import type { ActionItemStore, ChecksJobDeps } from './job';
import { CHECKS_VERSION } from './rules';
import { supabaseCheckFacts } from './supabase';
import type { Finding } from './types';

/** A finding as a stored item's content. */
export function itemContent(f: Finding): ItemContent {
  return {
    rule: f.rule,
    ruleVersion: f.ruleVersion,
    checksVersion: CHECKS_VERSION,
    priority: f.priority,
    key: f.key,
    title: f.title,
    message: f.message,
    fix: f.fix,
    viewTarget: f.view as unknown as Json,
    inEmail: f.inEmail,
  };
}

export function actionItemStore(items: ActionItemsStore): ActionItemStore {
  return {
    liveItems: (companyId) => items.live(companyId),
    async apply(companyId, changes, at) {
      // Resolve first: a problem that was resolved and found again in one pass can't happen (it would be
      // refreshed), but closing first keeps the one-live-item rule safe whatever the order of a retry.
      await items.resolve(companyId, changes.resolve, at);
      await items.refresh(
        companyId,
        changes.refresh.map((r) => ({ id: r.id, content: itemContent(r.finding) })),
        at,
      );
      await items.open(companyId, changes.open.map(itemContent), at);
    },
  };
}

/** The job's database side, with the server's own key. */
export function checksJobDeps(db: Db): ChecksJobDeps {
  return {
    facts: supabaseCheckFacts(db),
    engine: supabaseEngineReadSource(db),
    store: actionItemStore(supabaseActionItems(db)),
  };
}
