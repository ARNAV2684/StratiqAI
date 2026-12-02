/** S11.4.1 · Reading Nova's answer stream in the browser. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatEvent } from './chat-types';
import { askNova, splitEvents } from './sse-client';

const block = (e: ChatEvent) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`;
const delta = (text: string): ChatEvent => ({ type: 'answer_delta', text });

describe('splitting the stream into events', () => {
  it('keeps a half-arrived event for the next read', () => {
    const whole = block(delta('One ')) + block(delta('two'));
    const cut = whole.length - 10;
    const first = splitEvents(whole.slice(0, cut));
    expect(first.events).toEqual([delta('One ')]);
    const second = splitEvents(first.rest + whole.slice(cut));
    expect(second.events).toEqual([delta('two')]);
    expect(second.rest).toBe('');
  });

  it('reads Windows line endings, and skips a broken block', () => {
    const text =
      block(delta('a')).replace(/\n/g, '\r\n') + 'event: x\ndata: {not json\n\n' + block(delta('b'));
    expect(splitEvents(text).events).toEqual([delta('a'), delta('b')]);
  });
});

function streamOf(text: string): Response {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new TextEncoder().encode(text));
        c.close();
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
}

describe('asking', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is done when the answer arrives, even without a last blank line', async () => {
    const answer = block({ type: 'error', code: 'internal', message: 'x', conversationId: null });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => streamOf(block(delta('Hi')) + answer.trimEnd())),
    );
    const seen: ChatEvent[] = [];
    const r = await askNova({ question: 'Hi' }, { practice: true, onEvent: (e) => seen.push(e) });
    expect(r).toEqual({ ok: true });
    expect(seen.map((e) => e.type)).toEqual(['answer_delta', 'error']);
  });

  it('says the answer was cut off when the stream just stops', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => streamOf(block(delta('Your runway')))),
    );
    const r = await askNova({ question: 'Hi' }, { practice: true, onEvent: () => {} });
    expect(r).toMatchObject({
      ok: false,
      refusal: { message: 'Nova’s answer was cut off. Please ask again.' },
    });
  });

  it('passes on a refusal and how long to wait', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          { ok: false, code: 'still_answering', message: 'Nova is still answering your last question.' },
          { status: 429, headers: { 'Retry-After': '5' } },
        ),
      ),
    );
    const r = await askNova({ question: 'Hi' }, { practice: false, onEvent: () => {} });
    expect(r).toMatchObject({ ok: false, status: 429, retryAfter: 5, refusal: { code: 'still_answering' } });
  });

  it('sends the practice tour’s earlier turns, and nothing extra otherwise', async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => streamOf(''));
    vi.stubGlobal('fetch', fetch);
    const history = [{ role: 'user' as const, text: 'Can we afford to hire?' }];
    await askNova({ question: 'A single engineer', history }, { practice: true, onEvent: () => {} });
    await askNova(
      { question: 'Hi', conversationId: null, history: [] },
      { practice: false, onEvent: () => {} },
    );
    expect(fetch.mock.calls[0]![0]).toBe('/api/nova/ask?practice=1');
    expect(JSON.parse(fetch.mock.calls[0]![1].body as string)).toEqual({
      question: 'A single engineer',
      history,
    });
    expect(JSON.parse(fetch.mock.calls[1]![1].body as string)).toEqual({ question: 'Hi' });
  });
});
