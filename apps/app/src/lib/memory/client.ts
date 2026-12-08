/**
 * S12.4 · The memory screens' calls to `/api/memory`: browser-only, types only from the server side.
 */
import { FAILED, type MemoryAction, type MemoryListAnswer, type MemoryView, type PauseAnswer } from './view';

export type LoadResult = MemoryListAnswer | { ok: false };

/** The kept memories, the person's suggestions, or some memories by id. */
export async function loadMemories(input: {
  show?: 'kept' | 'suggestions';
  ids?: readonly string[];
  practice?: boolean;
}): Promise<LoadResult> {
  const q = new URLSearchParams({ show: input.show ?? 'kept' });
  if (input.ids) q.set('ids', input.ids.join(','));
  if (input.practice) q.set('practice', '1');
  try {
    const res = await fetch(`/api/memory?${q}`);
    const answer = (await res.json()) as LoadResult;
    return answer && answer.ok ? answer : { ok: false };
  } catch {
    return { ok: false };
  }
}

export type ActResult = { ok: true; memory: MemoryView | null } | { ok: false; message: string };

/** One act on one memory: keep, edit, forget or turn down. */
export async function actOnMemory(id: string, action: MemoryAction, body?: string): Promise<ActResult> {
  try {
    const res = await fetch(`/api/memory/${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body === undefined ? { action } : { action, body }),
    });
    const answer = (await res.json()) as ActResult;
    if (answer && answer.ok) return answer;
    return { ok: false, message: (answer && !answer.ok && answer.message) || FAILED };
  } catch {
    return { ok: false, message: FAILED };
  }
}

export type AddResult =
  { ok: true; memory: MemoryView | null; alreadyKept: boolean } | { ok: false; message: string };

/** "Save to memory" (8 Dec 2026): the person's own words, kept at once; from a chat when one is open. */
export async function addMemory(body: string, conversationId: string | null): Promise<AddResult> {
  try {
    const res = await fetch('/api/memory', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(conversationId ? { body, conversationId } : { body }),
    });
    const answer = (await res.json()) as AddResult;
    if (answer && answer.ok) return answer;
    return { ok: false, message: (answer && !answer.ok && answer.message) || FAILED };
  } catch {
    return { ok: false, message: FAILED };
  }
}

/** S12.4.2 · Pause memory for the whole company, or turn it back on. */
export async function setMemoryPause(paused: boolean): Promise<PauseAnswer> {
  try {
    const res = await fetch('/api/memory/pause', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ paused }),
    });
    const answer = (await res.json()) as PauseAnswer;
    if (answer && answer.ok) return answer;
    return { ok: false, message: (answer && !answer.ok && answer.message) || FAILED };
  } catch {
    return { ok: false, message: FAILED };
  }
}
