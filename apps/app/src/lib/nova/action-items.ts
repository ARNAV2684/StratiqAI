/**
 * S13 for Nova · What `get_action_items` reads: the list the Alerts page shows, in the same words. Read only.
 *
 * - A signed-in company's: what the checks on its books saved, read as the person (RLS).
 * - The practice company's and the tour's: the tour's own made-up list. It holds no dates, so none is given.
 */
import type { EngineRunReaderOptions } from '@stratiq/ai';
import { readItems } from '@stratiq/db/action-items';
import type { Db } from '@stratiq/db';
import { practiceRun } from '@stratiq/mock-run';
import { advice } from '@/lib/alerts/alerts';

type ReadActionItems = NonNullable<EngineRunReaderOptions['actionItems']>;

export const memberActionItems =
  (userDb: Db): ReadActionItems =>
  async (companyId, { status }) =>
    (await readItems(userDb, companyId, status)).map((i) => ({
      id: i.id,
      companyId,
      priority: i.priority,
      check: i.rule,
      title: i.title,
      message: i.message,
      fix: advice(i.fix),
      status,
      createdAt: i.firstSeenAt,
    }));

export const practiceActionItems: ReadActionItems = async (companyId, { status }) =>
  status === 'dismissed'
    ? []
    : practiceRun.facts.actions.map((a) => ({
        id: a.id,
        companyId,
        priority: a.kind === 'good_news' ? 'good_news' : a.priority,
        check: 'practice',
        title: a.title,
        message: a.why,
        fix: a.next_step,
        status,
        createdAt: null,
      }));
