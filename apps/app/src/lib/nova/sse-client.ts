/**
 * S11.4.1 · Reading Nova's answer stream in the browser (`POST /api/nova/ask`, server-sent events).
 * `fetch` rather than `EventSource`, because the question goes in a POST body.
 */
import type { ChatEvent, ChatRefusal } from './chat-types';

export type AskResult =
  { ok: true } | { ok: false; status: number; refusal: ChatRefusal; retryAfter?: number };

const FALLBACK: ChatRefusal = {
  ok: false,
  code: 'internal',
  message: 'Nova couldn’t be reached. Check your connection and try again.',
};

/** Split a buffer into complete SSE blocks; the rest waits for more bytes. */
export function splitEvents(buffer: string): { events: ChatEvent[]; rest: string } {
  const blocks = buffer.replace(/\r\n/g, '\n').split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: ChatEvent[] = [];
  for (const block of blocks) {
    const data = block
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trimStart())
      .join('\n');
    if (!data) continue;
    try {
      events.push(JSON.parse(data) as ChatEvent);
    } catch {
      // A broken block is skipped; the final `answer` or `error` still arrives.
    }
  }
  return { events, rest };
}

/** When the stream ends with neither an answer nor an error (a time limit, a dropped connection). */
const CUT_OFF: ChatRefusal = {
  ok: false,
  code: 'internal',
  message: 'Nova’s answer was cut off. Please ask again.',
};

/**
 * Ask, and call `onEvent` for each event as it arrives. Never throws. `ok` only when the stream ended with an
 * `answer` or an `error` event; a stream that just stops is reported as cut off.
 */
export async function askNova(
  body: {
    question: string;
    conversationId?: string | null;
    /** The practice tour only: the visit's earlier turns. */
    history?: { role: 'user' | 'assistant'; text: string }[];
    /** S11.4.3: the saved number an "Ask about this" question is about. */
    about?: { run_id: string; metric: string; period: string; scenario: string };
  },
  opts: { practice: boolean; signal?: AbortSignal; onEvent: (e: ChatEvent) => void },
): Promise<AskResult> {
  let res: Response;
  try {
    res = await fetch(`/api/nova/ask${opts.practice ? '?practice=1' : ''}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: body.question,
        ...(body.conversationId ? { conversationId: body.conversationId } : {}),
        ...(body.history && body.history.length > 0 ? { history: body.history } : {}),
        ...(body.about ? { about: body.about } : {}),
      }),
      ...(opts.signal ? { signal: opts.signal } : {}),
    });
  } catch {
    return { ok: false, status: 0, refusal: FALLBACK };
  }
  if (!res.ok || !res.body) {
    const refusal = ((await res.json().catch(() => null)) as ChatRefusal | null) ?? FALLBACK;
    const after = Number(res.headers.get('Retry-After'));
    return { ok: false, status: res.status, refusal, ...(after > 0 ? { retryAfter: after } : {}) };
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let ended = false;
  const deliver = (events: ChatEvent[]) => {
    for (const e of events) {
      if (e.type === 'answer' || e.type === 'error') ended = true;
      opts.onEvent(e);
    }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const { events, rest } = splitEvents(buffer);
      buffer = rest;
      deliver(events);
    }
    deliver(splitEvents(`${buffer}${decoder.decode()}\n\n`).events);
  } catch {
    return { ok: false, status: 0, refusal: FALLBACK };
  }
  return ended ? { ok: true } : { ok: false, status: 0, refusal: CUT_OFF };
}
