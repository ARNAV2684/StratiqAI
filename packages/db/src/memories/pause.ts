/**
 * S12.4.2 · "Pause memory" (migration `memory_pause`, docs/ai/memory-model.md). Arnav, 4 Dec 2026 (multiple
 * choice): pause stops "Both" (Nova keeps no new memory and uses none in answers; nothing is deleted) for
 * "The whole company"; anyone who can edit memories (everyone except viewers) flips it.
 *
 * Reads take the signed-in person's client (the table's policy: the company's people, staff on
 * break-glass). The switch is flipped only by the server's client naming the person (`x-sq-actor`): the
 * database refuses a write with no named person, a viewer and another company's person, and writes who and
 * when itself. While paused, the database refuses every new memory with the hint `memory_paused`; the store
 * turns that into `DbError` code `memory_paused` (`isMemoryPaused`), which callers answer with a fixed
 * sentence, never the raw error.
 */
import { DbError } from '../queries/accounts';
import type { Db } from '../types';

/** The hint the database's refusal carries while memory is paused. */
export const MEMORY_PAUSED = 'memory_paused';

export interface MemoryPauseState {
  paused: boolean;
  /** When it was last switched, and by whom; null when it never was. */
  changedAt: string | null;
  changedBy: string | null;
}

export const NEVER_PAUSED: MemoryPauseState = { paused: false, changedAt: null, changedBy: null };

/** True for the store's refusal of a new memory while memory is paused. */
export function isMemoryPaused(error: unknown): boolean {
  return error instanceof DbError && error.code === MEMORY_PAUSED;
}

type Row = { paused: boolean; changed_at: string; changed_by: string | null };
const toState = (r: Row): MemoryPauseState => ({
  paused: r.paused === true,
  changedAt: r.changed_at,
  changedBy: r.changed_by,
});

export function memoryPause(db: Db) {
  return {
    /** The company's switch; never switched means on (not paused). */
    async read(companyId: string): Promise<MemoryPauseState> {
      const { data, error } = await db
        .from('memory_settings')
        .select('paused, changed_at, changed_by, company_id')
        .eq('company_id', companyId)
        .limit(1);
      if (error) throw new DbError('readMemoryPause', error.code, 'the database refused it');
      const row = (data ?? []).find((r) => r.company_id === companyId);
      return row ? toState(row) : NEVER_PAUSED;
    },

    /**
     * Pause or resume, by the server's client acting for the person (`x-sq-actor`). Who and when are
     * written by the database, never sent from here.
     */
    async set(input: { companyId: string; paused: boolean }): Promise<MemoryPauseState> {
      const { data, error } = await db
        .from('memory_settings')
        .upsert({ company_id: input.companyId, paused: input.paused }, { onConflict: 'company_id' })
        .select('paused, changed_at, changed_by')
        .single();
      if (error || !data) throw new DbError('setMemoryPause', error?.code, 'the database refused it');
      return toState(data);
    },
  };
}
