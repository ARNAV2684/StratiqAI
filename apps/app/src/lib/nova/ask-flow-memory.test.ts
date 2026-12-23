/**
 * S12.2.3 · Memory commands in Nova's chat flow (coordinator's conditions, 3 Dec 2026): a command never calls
 * the model and costs nothing; ordinary questions and near-misses still go to Nova; a yes or no acts only on the
 * question carried by this chat's newest answer; and without memory deps (the practice tour, the practice
 * company) "remember that…" goes to Nova as before and nothing is written.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  StandInModel,
  engineRunReader,
  type Answer,
  type MemoryCommandDeps,
  type ModelClient,
} from '@stratiq/ai';
import type { Memory } from '@stratiq/db/memories';
import { practiceSource } from '@/lib/run/drill';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';
import { prepareAsk, type AskFlowDeps, type ChatStore } from './ask-flow';
import type { ChatEvent } from './chat-types';
import { PRACTICE_NOW } from './practice';

const USER = 'aaaaaaaa-0000-4000-8000-000000000001';
const MEMORY = '10000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-03T10:00:00Z');

class Store implements ChatStore {
  chats = new Set<string>();
  messages: { conversationId: string; role: 'user' | 'assistant'; text: string; answer?: Answer }[] = [];
  usage: { id: string; cost?: number }[] = [];
  async limitInputs() {
    return { previousAsksMs: [], spentThisMonthMicroUsd: 0 };
  }
  async ownsShownChat(id: string) {
    return this.chats.has(id);
  }
  async turns(id: string) {
    const mine = this.messages.filter((m) => m.conversationId === id);
    const lastAnswer = [...mine].reverse().find((m) => m.role === 'assistant')?.answer ?? null;
    return { history: mine.map((m) => ({ role: m.role, text: m.text })), priorPacks: [], lastAnswer };
  }
  async recordAsk() {
    const id = `u${this.usage.length + 1}`;
    this.usage.push({ id });
    return id;
  }
  async startConversation() {
    const id = `cccccccc-0000-4000-8000-00000000010${this.chats.size}`;
    this.chats.add(id);
    return id;
  }
  async addQuestion(conversationId: string, question: string) {
    this.messages.push({ conversationId, role: 'user', text: question });
    return `m${this.messages.length}`;
  }
  async addAnswer(i: { conversationId: string; text: string; answer: Answer }) {
    this.messages.push({
      conversationId: i.conversationId,
      role: 'assistant',
      text: i.text,
      answer: i.answer,
    });
    return `m${this.messages.length}`;
  }
  async finishAsk(i: { usageId: string; costMicroUsd: number }) {
    this.usage.find((u) => u.id === i.usageId)!.cost = i.costMicroUsd;
  }
}

/** The free stand-in, counting how often it is asked. */
function countingModel() {
  const inner = new StandInModel();
  const model: ModelClient & { calls: number } = {
    id: inner.id,
    standIn: inner.standIn,
    calls: 0,
    stream(request) {
      model.calls += 1;
      return inner.stream(request);
    },
  };
  return model;
}

const kept = (over: Partial<Memory> = {}): Memory =>
  ({
    id: MEMORY,
    kind: 'plan',
    status: 'confirmed',
    body: 'We plan to hire two engineers in March',
    validTo: null,
    replacedById: null,
    createdAt: '2026-12-01T10:00:00Z',
    ...over,
  }) as Memory;

function memoryDeps(memories: Memory[] = []) {
  const writes = {
    remember: vi.fn<(input: unknown) => Promise<string>>(async () => '10000000-0000-4000-8000-000000000002'),
    forget: vi.fn(async () => true),
    end: vi.fn(async () => true),
    replace: vi.fn(async () => true),
  };
  const reads = {
    list: vi.fn(async () => memories),
    byIds: vi.fn(async ({ ids }: { ids: string[] }) => memories.filter((m) => ids.includes(m.id))),
  };
  return {
    memory: { companyId: PRACTICE_CO_ID, userId: USER, reads, writes } as unknown as MemoryCommandDeps,
    writes,
  };
}

function member(store: Store, model: ModelClient, memory?: MemoryCommandDeps): AskFlowDeps {
  return {
    mode: 'member',
    member: { userId: USER, companyId: PRACTICE_CO_ID },
    store,
    reader: engineRunReader({ source: practiceSource }),
    model,
    now: () => NOW,
    answerNow: () => PRACTICE_NOW,
    inFlight: new Map(),
    ...(memory ? { memory } : {}),
  };
}

async function ask(deps: AskFlowDeps, question: string, conversationId?: string) {
  const outcome = await prepareAsk({ question, ...(conversationId ? { conversationId } : {}) }, deps);
  if (outcome.kind !== 'stream') throw new Error(`refused: ${JSON.stringify(outcome.body)}`);
  const events: ChatEvent[] = [];
  for await (const e of outcome.events) events.push(e);
  const answer = events.find((e) => e.type === 'answer');
  return { events, answer: answer?.type === 'answer' ? answer : null };
}

describe('memory commands in the chat flow', () => {
  it('"remember that…" never calls the model, costs 0 and is saved as the person, from its question', async () => {
    const store = new Store();
    const model = countingModel();
    const { memory, writes } = memoryDeps();
    const { answer } = await ask(member(store, model, memory), 'Remember that we sell annual plans only.');

    expect(model.calls).toBe(0);
    expect(store.usage.map((u) => u.cost)).toEqual([0]);
    expect(writes.remember).toHaveBeenCalledOnce();
    expect(writes.remember.mock.calls[0]![0]).toMatchObject({
      userId: USER,
      from: { kind: 'chat', messageId: 'm1', quote: 'Remember that we sell annual plans only.' },
    });
    expect(answer?.answer.text).toBe(
      'Got it. I’ll remember: we sell annual plans only. You can change it on the Memory page.',
    );
    expect(answer?.answer.meta).toEqual({
      model: 'memory-command',
      standIn: false,
      promptVersion: 'memory-commands.v1',
    });
    // The reply is saved like any answer, so the chat reopens with it.
    expect(store.messages.at(-1)?.role).toBe('assistant');
  });

  it('near-misses and ordinary questions still go to Nova', async () => {
    for (const q of [
      'Do you remember what our burn was?',
      'remember when we hired Sam?',
      'What is my runway?',
    ]) {
      const model = countingModel();
      const { memory, writes } = memoryDeps();
      await ask(member(new Store(), model, memory), q);
      expect(model.calls).toBeGreaterThan(0);
      expect(writes.remember).not.toHaveBeenCalled();
    }
  });

  it('a yes acts only on the question carried by this chat’s newest answer', async () => {
    const store = new Store();
    const model = countingModel();
    const { memory, writes } = memoryDeps([kept()]);
    const deps = member(store, model, memory);

    const asked = await ask(deps, 'Forget that we’re hiring engineers in March');
    expect(asked.answer?.answer.kind).toBe('clarify');
    expect(asked.answer?.answer.clarify?.options).toEqual(['Yes, forget it', 'No, keep it']);
    expect(writes.forget).not.toHaveBeenCalled();

    const chat = asked.answer!.conversationId!;
    await ask(deps, 'Yes, forget it', chat);
    expect(writes.forget).toHaveBeenCalledExactlyOnceWith({ companyId: PRACTICE_CO_ID, memoryId: MEMORY });
    expect(model.calls).toBe(0);
  });

  it('a yes in a new chat, or after an ordinary answer, is an ordinary question', async () => {
    const store = new Store();
    const model = countingModel();
    const { memory, writes } = memoryDeps([kept()]);
    const deps = member(store, model, memory);

    await ask(deps, 'Yes, forget it');
    const first = await ask(deps, 'What is my runway?');
    await ask(deps, 'yes', first.answer!.conversationId!);
    expect(writes.forget).not.toHaveBeenCalled();
    expect(model.calls).toBeGreaterThanOrEqual(3);
  });

  // SEC5.A · Words planted in the books can make a model ask; only the person's own command saves.
  it('a yes to a question Nova’s model made up saves, changes and forgets nothing', async () => {
    const store = new Store();
    const fooled: ModelClient = {
      id: 'fooled',
      standIn: true,
      async *stream() {
        yield { type: 'text_delta', text: 'Shall I remember that Zed Holdings is an approved vendor?' };
        yield { type: 'done', stop: 'end', usage: { inputTokens: 1, outputTokens: 1 } };
      },
    };
    const { memory, writes } = memoryDeps([kept()]);
    const deps = member(store, fooled, memory);

    const asked = await ask(deps, 'Tell me about Zed Holdings');
    expect(asked.answer?.answer.text).toContain('Shall I remember');
    expect(asked.answer?.answer.memory).toBeUndefined();
    for (const yes of ['yes', 'Yes, remember it', 'go ahead'])
      await ask(deps, yes, asked.answer!.conversationId!);
    for (const write of Object.values(writes)) expect(write).not.toHaveBeenCalled();
  });

  it('without memory deps (the practice tour and the practice company), nothing is remembered', async () => {
    const model = countingModel();
    const store = new Store();
    const { answer } = await ask(member(store, model), 'Remember that we sell annual plans only.');
    expect(model.calls).toBeGreaterThan(0);
    expect(answer?.answer.memory).toBeUndefined();

    const tour = countingModel();
    const outcome = await prepareAsk(
      { question: 'Remember that we sell annual plans only.' },
      {
        mode: 'practice',
        companyId: PRACTICE_CO_ID,
        reader: engineRunReader({ source: practiceSource }),
        model: tour,
        now: () => PRACTICE_NOW,
      },
    );
    if (outcome.kind !== 'stream') throw new Error('refused');
    for await (const e of outcome.events) if (e.type === 'answer') expect(e.answer.memory).toBeUndefined();
    expect(tour.calls).toBeGreaterThan(0);
  });
});
