// S12.2.3, S12.2.5 · Answering memory commands without a model: what each command writes (always as the
// person), the one question before forgetting, the newer statement winning, a cost of zero, and that every
// reply passes the number checker without widening it.
import { DbError } from '@stratiq/db';
import type { Memory } from '@stratiq/db/memories';
import { describe, expect, it, vi } from 'vitest';
import { createDefaultChecker } from '../checker/check';
import type { Answer } from '../pipeline/answer';
import type { MemoryCommand } from './commands';
import { REPLACE_AT_LEAST, SAY, runMemoryCommand, type MemoryCommandDeps } from './run-command';

const CO = 'c0000000-0000-4000-8000-00000000000a';
const ME = 'a0000000-0000-4000-8000-000000000003';
const CHAT = 'd0000000-0000-4000-8000-000000000001';
const Q = 'e0000000-0000-4000-8000-000000000001';
const OLD = '10000000-0000-4000-8000-000000000001';
const NEW = '10000000-0000-4000-8000-000000000002';
const NOW = new Date('2026-12-03T12:00:00Z');

const mem = (over: Partial<Memory> = {}): Memory => ({
  id: OLD,
  kind: 'plan',
  status: 'confirmed',
  body: 'We plan to hire two engineers in March',
  topic: null,
  stated: null,
  source: { kind: 'memory_page', conversationId: null, messageId: null, quote: null, eventId: null },
  author: { kind: 'member', userId: ME },
  chatUserId: null,
  confidence: null,
  validFrom: null,
  validTo: null,
  replacedById: null,
  hasFingerprint: false,
  createdAt: '2026-12-01T10:00:00Z',
  confirmedAt: '2026-12-01T10:00:00Z',
  editedAt: null,
  forgottenAt: null,
  ...over,
});

function deps(kept: Memory[] = [], byIds: Memory[] = kept) {
  const writes = {
    remember: vi.fn(async () => NEW),
    forget: vi.fn(async () => true),
    end: vi.fn(async () => true),
    replace: vi.fn(async () => true),
  };
  const reads = {
    list: vi.fn(async (input: { kinds?: string[] }) =>
      input.kinds ? kept.filter((m) => input.kinds!.includes(m.kind)) : kept,
    ),
    byIds: vi.fn(async (input: { ids: string[] }) => byIds.filter((m) => input.ids.includes(m.id))),
  };
  const memory = { companyId: CO, userId: ME, reads, writes } as unknown as MemoryCommandDeps;
  return { memory, writes, reads };
}

async function run(command: MemoryCommand, memory: MemoryCommandDeps, question = 'a question') {
  const events = [];
  const gen = runMemoryCommand(command, {
    memory,
    question,
    conversationId: CHAT,
    questionId: Q,
    now: () => NOW,
  });
  for (;;) {
    const next = await gen.next();
    if (next.done) return { answer: next.value as Answer, events };
    events.push(next.value);
  }
}

describe('remember that…', () => {
  it('saves it as the person, from this chat and its sentence, and says what it saved', async () => {
    const { memory, writes } = deps();
    const question = 'Remember that we sell annual plans at $1,200 a year.';
    const { answer, events } = await run(
      { kind: 'remember', text: 'we sell annual plans at $1,200 a year' },
      memory,
      question,
    );

    expect(writes.remember).toHaveBeenCalledExactlyOnceWith({
      companyId: CO,
      userId: ME,
      memory: { kind: 'context', body: 'we sell annual plans at $1,200 a year' },
      from: { kind: 'chat', conversationId: CHAT, messageId: Q, quote: question },
    });
    expect(answer.text).toBe(
      'Got it. I’ll remember: we sell annual plans at $1,200 a year. You can change it on the Memory page.',
    );
    expect(answer.memory).toEqual({ action: 'remembered', memoryId: NEW });
    expect(events.map((e) => e.type)).toEqual(['answer_delta', 'answer']);
  });

  it('costs nothing: no model, no tokens', async () => {
    const { answer } = await run({ kind: 'remember', text: 'we sell annual plans only' }, deps().memory);
    expect(answer.meta.costMicroUsd).toBe(0);
    expect(answer.meta.usage).toEqual({
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    });
    expect(answer.meta.toolCalls).toEqual([]);
  });

  it('something it already remembers is not saved twice', async () => {
    const { memory, writes } = deps([mem({ kind: 'context', body: 'We sell annual plans only' })]);
    const { answer } = await run({ kind: 'remember', text: 'we sell annual plans only' }, memory);
    expect(writes.remember).not.toHaveBeenCalled();
    expect(answer.text).toBe('I already remember that: We sell annual plans only.');
  });

  it('S12.2.5: a new one close to a kept one of the same kind is saved, then Nova asks once', async () => {
    const { memory, writes } = deps([mem()]);
    const { answer } = await run(
      { kind: 'remember', text: 'we plan to hire three engineers in March' },
      memory,
    );
    expect(writes.remember).toHaveBeenCalledOnce();
    expect(answer.kind).toBe('clarify');
    expect(answer.memory).toEqual({ action: 'confirm_replace', memoryId: OLD, replacedById: NEW });
    expect(answer.clarify?.options).toEqual(['Yes, keep the new one', 'No, keep the old one']);
    expect(answer.text).toContain('We plan to hire two engineers in March');
    expect(REPLACE_AT_LEAST).toBe(0.6);
  });

  it('a viewer is told plainly; the database refused the write', async () => {
    const { memory, writes } = deps();
    writes.remember.mockRejectedValueOnce(new DbError('rememberMemory', '42501', 'the database refused it'));
    const { answer } = await run({ kind: 'remember', text: 'we sell annual plans only' }, memory);
    expect(answer.text).toBe(SAY.noRight);
  });

  it('S12.4.2: while memory is paused, a fixed sentence, never the raw error', async () => {
    const { memory, writes } = deps();
    writes.remember.mockRejectedValueOnce(new DbError('rememberMemory', 'memory_paused', 'memory is paused'));
    const { answer } = await run({ kind: 'remember', text: 'we sell annual plans only' }, memory);
    expect(answer.text).toBe(SAY.paused);
    expect(answer.text).toBe(
      'Memory is paused, so I didn’t save that. You can turn it back on from the Memory page.',
    );
    expect(answer.text).not.toMatch(/\d|memory_paused|refused/);
    expect(answer.memory).toBeUndefined();
  });

  it('nothing to remember, or too long, saves nothing', async () => {
    const { memory, writes } = deps();
    expect((await run({ kind: 'remember', text: '' }, memory)).answer.text).toBe(SAY.whatToRemember);
    expect((await run({ kind: 'remember', text: 'x'.repeat(1001) }, memory)).answer.text).toBe(SAY.tooLong);
    expect(writes.remember).not.toHaveBeenCalled();
  });
});

describe('forget that… / … is no longer true', () => {
  it('shows the memory it found and asks once; nothing is changed yet', async () => {
    const { memory, writes } = deps([mem()]);
    const { answer } = await run({ kind: 'forget', text: 'hiring engineers in March' }, memory);
    expect(answer.kind).toBe('clarify');
    expect(answer.text).toBe('Forget this one? “We plan to hire two engineers in March”');
    expect(answer.clarify).toEqual({ question: answer.text, options: ['Yes, forget it', 'No, keep it'] });
    expect(answer.memory).toEqual({ action: 'confirm_forget', memoryId: OLD });
    expect(Object.values(writes).every((w) => w.mock.calls.length === 0)).toBe(true);

    const ended = await run({ kind: 'no_longer_true', text: 'hiring engineers in March' }, memory);
    expect(ended.answer.memory).toEqual({ action: 'confirm_no_longer_true', memoryId: OLD });
  });

  it('only kept, current memories are found', async () => {
    const { memory } = deps([mem({ validTo: '2026-11-30' }), mem({ id: NEW, replacedById: OLD })]);
    expect((await run({ kind: 'forget', text: 'hiring engineers in March' }, memory)).answer.text).toBe(
      SAY.notFound,
    );
  });
});

describe('the yes or no to Nova’s one question', () => {
  it('yes forgets the memory the question carried, read again first', async () => {
    const { memory, writes, reads } = deps([mem()]);
    const { answer } = await run(
      { kind: 'confirm', answer: 'yes', asked: { action: 'confirm_forget', memoryId: OLD } },
      memory,
    );
    expect(reads.byIds).toHaveBeenCalledWith({ companyId: CO, ids: [OLD] });
    expect(writes.forget).toHaveBeenCalledExactlyOnceWith({ companyId: CO, memoryId: OLD });
    expect(answer.text).toBe(SAY.forgotten);
  });

  it('yes to "no longer true" ends it today and keeps it in the history', async () => {
    const { memory, writes } = deps([mem()]);
    await run(
      { kind: 'confirm', answer: 'yes', asked: { action: 'confirm_no_longer_true', memoryId: OLD } },
      memory,
    );
    expect(writes.end).toHaveBeenCalledExactlyOnceWith({
      companyId: CO,
      memoryId: OLD,
      validTo: '2026-12-03',
    });
    expect(writes.forget).not.toHaveBeenCalled();
  });

  it('no leaves it as it is', async () => {
    const { memory, writes } = deps([mem()]);
    const { answer } = await run(
      { kind: 'confirm', answer: 'no', asked: { action: 'confirm_forget', memoryId: OLD } },
      memory,
    );
    expect(answer.text).toBe(SAY.leftAsIs);
    expect(Object.values(writes).every((w) => w.mock.calls.length === 0)).toBe(true);
  });

  it('a memory that changed meanwhile (gone, forgotten, ended) is left alone', async () => {
    for (const now of [[], [mem({ status: 'forgotten', body: null })], [mem({ validTo: '2026-12-02' })]]) {
      const { memory, writes } = deps([], now);
      const { answer } = await run(
        { kind: 'confirm', answer: 'yes', asked: { action: 'confirm_forget', memoryId: OLD } },
        memory,
      );
      expect(answer.text).toBe(SAY.changed);
      expect(writes.forget).not.toHaveBeenCalled();
    }
  });

  it('S12.2.5: yes replaces the old one with the new; no forgets the new one', async () => {
    const both = [mem(), mem({ id: NEW, body: 'We plan to hire three engineers in March' })];
    const asked = { action: 'confirm_replace', memoryId: OLD, replacedById: NEW } as const;

    const yes = deps(both);
    await run({ kind: 'confirm', answer: 'yes', asked }, yes.memory);
    expect(yes.writes.replace).toHaveBeenCalledExactlyOnceWith({
      companyId: CO,
      memoryId: OLD,
      replacedById: NEW,
      validTo: '2026-12-03',
    });

    const no = deps(both);
    const kept = await run({ kind: 'confirm', answer: 'no', asked }, no.memory);
    expect(no.writes.forget).toHaveBeenCalledExactlyOnceWith({ companyId: CO, memoryId: NEW });
    expect(kept.answer.text).toBe(SAY.keptOld);
  });

  it('someone who may not change memories is told so', async () => {
    const { memory, writes } = deps([mem()]);
    writes.forget.mockRejectedValueOnce(new DbError('forgetMemory', '42501', 'the database refused it'));
    const { answer } = await run(
      { kind: 'confirm', answer: 'yes', asked: { action: 'confirm_forget', memoryId: OLD } },
      memory,
    );
    expect(answer.text).toBe(SAY.noRight);
  });
});

describe('the number checker is not widened', () => {
  it('every fixed sentence holds no number', () => {
    const fixed = Object.values(SAY).flatMap((s) => (typeof s === 'string' ? [s] : [...s]));
    expect(fixed.filter((s) => /\d/.test(s))).toEqual([]);
  });

  it('memories never supply numbers to an ordinary answer', () => {
    // What askCfo gives the checker today: the packs and what the founder typed, no memories. A number found
    // only in a kept memory ("hire two engineers at $10,000 a month") fails.
    const result = createDefaultChecker().check({
      text: 'You plan to hire at $10,000 a month.',
      packs: [],
      founderMessages: ['What does my hiring plan cost?'],
    });
    expect(result.ok).toBe(false);
  });
});

describe('the coordinator’s write conditions (3 Dec 2026)', () => {
  it('an id from another company matches nothing: read again as the person, for this company only', async () => {
    const elsewhere = mem({ id: '10000000-0000-4000-8000-00000000000b' });
    const { memory, writes, reads } = deps([], []);
    const { answer } = await run(
      { kind: 'confirm', answer: 'yes', asked: { action: 'confirm_forget', memoryId: elsewhere.id } },
      memory,
    );
    expect(reads.byIds).toHaveBeenCalledWith({ companyId: CO, ids: [elsewhere.id] });
    expect(answer.text).toBe(SAY.changed);
    expect(Object.values(writes).every((w) => w.mock.calls.length === 0)).toBe(true);
  });

  it('S12.2.5: a replace that fails says so and claims nothing', async () => {
    const both = [mem(), mem({ id: NEW, body: 'We plan to hire three engineers in March' })];
    const asked = { action: 'confirm_replace', memoryId: OLD, replacedById: NEW } as const;
    for (const fail of ['refused', 'threw'] as const) {
      const { memory, writes } = deps(both);
      if (fail === 'refused') writes.replace.mockResolvedValueOnce(false);
      else writes.replace.mockRejectedValueOnce(new Error('network'));
      const { answer } = await run({ kind: 'confirm', answer: 'yes', asked }, memory);
      expect(answer.text).toBe(SAY.replaceFailed);
      expect(answer.memory).toBeUndefined();
      expect(writes.forget).not.toHaveBeenCalled();
    }
  });
});
