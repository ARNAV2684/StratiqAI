/**
 * S13.2.1 · The "Action required" list on Postgres (`action_items`).
 *
 * Writes go through the server's own key (the checks job); the database refuses everyone else, keeps one
 * live item per problem, and lets a status move forward only (supabase/migrations/…_action_items.sql).
 * Errors carry the operation and the database's code, never a value or a message's words.
 *
 * What raises, refreshes and resolves items is decided in `@stratiq/jobs` (checks/reconcile.ts); this
 * module only stores the result.
 */
import { onlyCompanyRows } from '../company-scope';
import { DbError } from '../queries/accounts';
import type { Json } from '../database.types';
import type { Db } from '../types';

export const ITEM_STATUSES = ['open', 'dismissed', 'resolved'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export type ItemPriority = 'high' | 'medium' | 'low' | 'good_news';

/** A live item (open or dismissed), as comparing needs it. */
export interface LiveItem {
  id: string;
  rule: string;
  key: string;
  status: ItemStatus;
}

/** One item's content: what a check found, in words. */
export interface ItemContent {
  rule: string;
  ruleVersion: number;
  checksVersion: string;
  priority: ItemPriority;
  /** The "same problem" key: `<rule>:<key>`. */
  key: string;
  title: string;
  message: string;
  fix: string;
  /** What "View records" opens. */
  viewTarget: Json;
  inEmail: boolean;
}

/** When and from which run (null after a sync's connection check). */
export interface Sighting {
  runId: string | null;
  now: string;
}

/** An open item waiting for its first morning email (S13.3.1): High or Medium, marked for the email. */
export interface UnsentItem {
  id: string;
  priority: 'high' | 'medium';
  title: string;
  message: string;
  fix: string;
  viewTarget: Json;
}

/** An open item as the screens show it (the redesign, step 7). */
export interface OpenItem {
  id: string;
  rule: string;
  priority: ItemPriority;
  title: string;
  message: string;
  fix: string;
  viewTarget: Json;
}

/** A saved item with when it was first found, as Nova reads it. */
export interface SavedItem extends OpenItem {
  firstSeenAt: string;
}

/** The most items a screen reads: far past what a list of "what needs you" can use. */
const OPEN_LIMIT = 200;
const PRIORITIES: readonly ItemPriority[] = ['high', 'medium', 'low', 'good_news'];

/** The company's open items, as the screens show them. */
export async function readOpenItems(db: Db, companyId: string): Promise<OpenItem[]> {
  return (await readItems(db, companyId, 'open')).map(({ firstSeenAt: _, ...item }) => item);
}

/**
 * The company's items with one status, most urgent first, then oldest first. Read with the signed-in
 * person's own client: the database lets a member read their own company's items only.
 */
export async function readItems(
  db: Db,
  companyId: string,
  status: 'open' | 'dismissed',
): Promise<SavedItem[]> {
  const { data, error } = await db
    .from('action_items')
    .select('id, company_id, rule, priority, title, message, fix, view_target, first_seen_at')
    .eq('company_id', companyId)
    .eq('status', status)
    .order('first_seen_at')
    .order('id')
    .limit(OPEN_LIMIT);
  if (error) throw new DbError('actionItems.readOpen', error.code, 'the action list could not be read');
  const items = onlyCompanyRows('actionItems.readOpen', companyId, data ?? []).map((r) => {
    const priority = PRIORITIES.find((p) => p === r.priority);
    if (!priority)
      throw new DbError('actionItems.readOpen', undefined, 'the action list holds an unknown priority');
    return {
      id: r.id,
      rule: r.rule,
      priority,
      title: r.title,
      message: r.message,
      fix: r.fix,
      viewTarget: r.view_target,
      firstSeenAt: r.first_seen_at,
    };
  });
  return PRIORITIES.flatMap((p) => items.filter((i) => i.priority === p));
}

export interface ActionItemsStore {
  /** The company's open and dismissed items. */
  live(companyId: string): Promise<LiveItem[]>;
  /** Raises new items. */
  open(companyId: string, items: readonly ItemContent[], at: Sighting): Promise<void>;
  /** Live items seen again: new words, last seen. Their status stays. */
  refresh(
    companyId: string,
    items: readonly { id: string; content: ItemContent }[],
    at: Sighting,
  ): Promise<void>;
  /** Live items no longer found: resolved. */
  resolve(companyId: string, ids: readonly string[], at: Sighting): Promise<void>;
  /** Open High and Medium items marked for the email and never emailed, oldest first. */
  unsent(companyId: string): Promise<UnsentItem[]>;
  /** Stamps items as emailed, once: an item already stamped, or no longer open, is left as it is. */
  markEmailed(companyId: string, ids: readonly string[], now: string): Promise<void>;
}

/** The columns an item's content fills; every row of one insert names all of them (lesson E84). */
function contentColumns(c: ItemContent) {
  return {
    rule: c.rule,
    rule_version: c.ruleVersion,
    checks_version: c.checksVersion,
    priority: c.priority,
    problem_key: c.key,
    title: c.title,
    message: c.message,
    fix: c.fix,
    view_target: c.viewTarget,
    in_email: c.inEmail,
  };
}

export function supabaseActionItems(db: Db): ActionItemsStore {
  const fail = (operation: string, code: string | undefined): never => {
    throw new DbError(operation, code, 'the action list could not be changed');
  };

  return {
    async live(companyId) {
      const { data, error } = await db
        .from('action_items')
        .select('id, rule, problem_key, status')
        .eq('company_id', companyId)
        .in('status', ['open', 'dismissed'])
        .order('first_seen_at')
        .order('id');
      if (error) fail('actionItems.live', error.code);
      return (data ?? []).map((r) => {
        const status = ITEM_STATUSES.find((s) => s === r.status);
        if (!status) return fail('actionItems.live', undefined);
        return { id: r.id, rule: r.rule, key: r.problem_key, status };
      });
    },

    async open(companyId, items, at) {
      if (items.length === 0) return;
      const { error } = await db.from('action_items').insert(
        items.map((c) => ({
          company_id: companyId,
          ...contentColumns(c),
          status: 'open',
          first_seen_at: at.now,
          first_seen_run_id: at.runId,
          last_seen_at: at.now,
          last_seen_run_id: at.runId,
        })),
      );
      if (error) fail('actionItems.open', error.code);
    },

    async refresh(companyId, items, at) {
      for (const { id, content } of items) {
        const { error } = await db
          .from('action_items')
          .update({ ...contentColumns(content), last_seen_at: at.now, last_seen_run_id: at.runId })
          .eq('company_id', companyId)
          .eq('id', id)
          .in('status', ['open', 'dismissed']);
        if (error) fail('actionItems.refresh', error.code);
      }
    },

    async resolve(companyId, ids, at) {
      if (ids.length === 0) return;
      const { error } = await db
        .from('action_items')
        .update({ status: 'resolved', resolved_at: at.now })
        .eq('company_id', companyId)
        .in('id', [...ids])
        .in('status', ['open', 'dismissed']);
      if (error) fail('actionItems.resolve', error.code);
    },

    async unsent(companyId) {
      const { data, error } = await db
        .from('action_items')
        .select('id, priority, title, message, fix, view_target')
        .eq('company_id', companyId)
        .eq('status', 'open')
        .eq('in_email', true)
        .in('priority', ['high', 'medium'])
        .is('emailed_at', null)
        .order('first_seen_at')
        .order('id');
      if (error) fail('actionItems.unsent', error.code);
      return (data ?? []).map((r) => {
        if (r.priority !== 'high' && r.priority !== 'medium') return fail('actionItems.unsent', undefined);
        return {
          id: r.id,
          priority: r.priority,
          title: r.title,
          message: r.message,
          fix: r.fix,
          viewTarget: r.view_target,
        };
      });
    },

    async markEmailed(companyId, ids, now) {
      if (ids.length === 0) return;
      const { error } = await db
        .from('action_items')
        .update({ emailed_at: now })
        .eq('company_id', companyId)
        .in('id', [...ids])
        .eq('status', 'open')
        .is('emailed_at', null);
      if (error) fail('actionItems.markEmailed', error.code);
    },
  };
}
