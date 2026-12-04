// S12.4.1, S12.8.1 · A stored memory as the screens show it: where it came from (the three labels of S2.6.17),
// its own dates, and never a forgotten memory's anything.
import { describe, expect, it } from 'vitest';
import type { Memory } from '@stratiq/db/memories';
import { chipName, memoryView, originOf } from './view';

function memory(over: Partial<Memory> = {}): Memory {
  return {
    id: 'm-1',
    kind: 'plan',
    status: 'confirmed',
    body: 'Raise a seed round in March',
    topic: 'seed round',
    stated: null,
    source: {
      kind: 'chat',
      conversationId: 'c-1',
      messageId: 'q-1',
      quote: 'We raise in March',
      eventId: null,
    },
    author: { kind: 'member', userId: 'u-1' },
    chatUserId: null,
    confidence: null,
    validFrom: null,
    validTo: null,
    replacedById: null,
    hasFingerprint: false,
    createdAt: '2026-11-10T09:00:00Z',
    confirmedAt: '2026-11-12T09:00:00Z',
    editedAt: null,
    forgottenAt: null,
    ...over,
  };
}

const extra = { today: '2026-12-04', freshness: 'current' as const };

describe('where a memory came from (S12.8.1)', () => {
  it('"You told me": the founder said it, typed it on the page, or gave it as a decision’s reason', () => {
    expect(originOf(memory())).toBe('you_told_me');
    expect(originOf(memory({ source: { ...memory().source, kind: 'memory_page' } }))).toBe('you_told_me');
    expect(
      originOf(
        memory({
          author: { kind: 'system', userId: null },
          source: { ...memory().source, kind: 'decision' },
        }),
      ),
    ).toBe('you_told_me');
  });

  it('"Nova found": a suggestion, or a chat summary Nova wrote', () => {
    expect(originOf(memory({ status: 'proposed', author: { kind: 'nova', userId: null } }))).toBe(
      'nova_found',
    );
    expect(
      originOf(
        memory({
          kind: 'summary',
          author: { kind: 'system', userId: null },
          source: { ...memory().source, kind: 'chat_summary' },
        }),
      ),
    ).toBe('nova_found');
  });

  it('"You confirmed": a suggestion of Nova’s the founder kept', () => {
    expect(originOf(memory({ author: { kind: 'nova', userId: null } }))).toBe('you_confirmed');
    expect(originOf(memory({ status: 'edited', author: { kind: 'nova', userId: null } }))).toBe(
      'you_confirmed',
    );
  });
});

describe('memoryView', () => {
  it('a kept memory: its words, its sentence, the day it was kept', () => {
    expect(memoryView(memory(), extra)).toMatchObject({
      body: 'Raise a seed round in March',
      quote: 'We raise in March',
      on: '2026-11-12',
      editedOn: null,
      endedOn: null,
      replaced: false,
      decision: null,
    });
  });

  it('a suggestion is dated the day Nova found it', () => {
    expect(memoryView(memory({ status: 'proposed', confirmedAt: null }), extra)?.on).toBe('2026-11-10');
  });

  it('a forgotten memory is never shown: nothing of it reaches the screen', () => {
    expect(
      memoryView(
        memory({ status: 'forgotten', body: null, topic: null, source: { ...memory().source, quote: null } }),
        extra,
      ),
    ).toBeNull();
  });

  it('"no longer true" from a day that has come; a later end date is not yet an end', () => {
    expect(memoryView(memory({ validTo: '2026-12-04' }), extra)?.endedOn).toBe('2026-12-04');
    expect(memoryView(memory({ validTo: '2027-01-01' }), extra)?.endedOn).toBeNull();
  });

  it('a decision carries its own record, or an empty one', () => {
    const d = memory({ kind: 'decision', source: { ...memory().source, kind: 'decision', eventId: 'e-1' } });
    expect(memoryView(d, extra)?.decision).toEqual({ changed: null, prediction: null });
    expect(memoryView(d, { ...extra, decision: { changed: 'hires', prediction: null } })?.decision).toEqual({
      changed: 'hires',
      prediction: null,
    });
  });

  it('passes the freshness it is given (Nova’s own rule, worked out on the server)', () => {
    expect(memoryView(memory(), { ...extra, freshness: 'outdated' })?.freshness).toBe('outdated');
  });
});

describe('chipName', () => {
  it('the topic when there is one, else the words, cut at a word', () => {
    expect(chipName({ topic: 'hiring plan', body: 'whatever' })).toBe('hiring plan');
    expect(chipName({ topic: null, body: 'We sell annual plans only.' })).toBe('We sell annual plans only');
    expect(
      chipName({ topic: null, body: 'We sell annual plans to universities across the whole of Europe' }),
    ).toBe('We sell annual plans to…');
  });
});
