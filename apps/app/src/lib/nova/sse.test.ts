/**
 * S11.4.1 · The answer stream on the server side, and the checks on Nova's chat routes. A closed tab must
 * never stop the answer being saved; another site's page must never ask on a founder's behalf.
 */
import { describe, expect, it } from 'vitest';
import type { ChatEvent } from './chat-types';
import { crossSite, isJson } from './request-guard';
import { sse } from './sse';

async function* events(seen: string[]): AsyncGenerator<ChatEvent> {
  try {
    for (const text of ['One ', 'two ', 'three.']) {
      seen.push(text);
      yield { type: 'answer_delta', text };
    }
    seen.push('saved');
  } finally {
    seen.push('finished');
  }
}

describe('the answer stream', () => {
  it('writes each event as a server-sent event', async () => {
    const body = await new Response(sse(events([]), new AbortController().signal)).text();
    expect(body).toBe(
      ['One ', 'two ', 'three.']
        .map((text) => `event: answer_delta\ndata: ${JSON.stringify({ type: 'answer_delta', text })}\n\n`)
        .join(''),
    );
  });

  it('keeps reading to the end when the reader goes away part-way', async () => {
    const seen: string[] = [];
    const stream = sse(events(seen), new AbortController().signal);
    const reader = stream.getReader();
    await reader.read();
    await reader.cancel();
    await new Promise((r) => setTimeout(r, 0));
    expect(seen).toEqual(['One ', 'two ', 'three.', 'saved', 'finished']);
  });

  it('keeps reading to the end when the request is aborted', async () => {
    const seen: string[] = [];
    const ctl = new AbortController();
    ctl.abort();
    const reader = sse(events(seen), ctl.signal).getReader();
    await new Promise((r) => setTimeout(r, 0));
    expect(seen).toEqual(['One ', 'two ', 'three.', 'saved', 'finished']);
    reader.releaseLock();
  });
});

const req = (headers: Record<string, string>) =>
  new Request('https://app.stratiq.ai/api/nova/ask', { method: 'POST', headers });

describe('requests from the app’s own pages only', () => {
  it('lets the app’s own pages through, and requests no browser sent', () => {
    expect(crossSite(req({ 'Sec-Fetch-Site': 'same-origin' }))).toBe(false);
    expect(crossSite(req({ 'Sec-Fetch-Site': 'none' }))).toBe(false);
    expect(crossSite(req({ Origin: 'https://app.stratiq.ai' }))).toBe(false);
    expect(crossSite(req({}))).toBe(false);
  });

  it('refuses another site’s page', () => {
    expect(crossSite(req({ 'Sec-Fetch-Site': 'cross-site' }))).toBe(true);
    expect(crossSite(req({ 'Sec-Fetch-Site': 'same-site' }))).toBe(true);
    expect(crossSite(req({ Origin: 'https://evil.example' }))).toBe(true);
  });

  it('takes the question as JSON only', () => {
    expect(isJson(req({ 'Content-Type': 'application/json' }))).toBe(true);
    expect(isJson(req({ 'Content-Type': 'application/json; charset=utf-8' }))).toBe(true);
    expect(isJson(req({ 'Content-Type': 'text/plain' }))).toBe(false);
    expect(isJson(req({ 'Content-Type': 'application/x-www-form-urlencoded' }))).toBe(false);
    expect(isJson(req({}))).toBe(false);
  });
});
