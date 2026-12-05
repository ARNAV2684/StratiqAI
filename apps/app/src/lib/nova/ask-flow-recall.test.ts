/**
 * S12.3.3–S12.3.5, S12.7.1 · Memories in Nova's chat flow, on the free stand-in (coordinator's conditions,
 * 4 Dec 2026): an answer with no memories is exactly as before; found memories reach Nova as background, with
 * their words as "you told me" sources and their ids (never words) on the answer; a failed recall never fails the
 * answer; commands and the practice tour never recall; and an outdated plan is asked about once per chat, its yes
 * running chunk B's "no longer true".
 */
import { describe, expect, it, vi } from 'vitest';
import {
  FINGERPRINT_DIMS,
  StandInModel,
  engineRunReader,
  normalise,
  type Answer,
  type Fingerprinter,
  type MemoryCommandDeps,
  type RecallDeps,
  type RecallMemory,
  type StoredFingerprints,
} from '@stratiq/ai';
import { practiceSource } from '@/lib/run/drill';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';
import { prepareAsk, type AskFlowDeps, type ChatStore } from './ask-flow';
import type { ChatEvent } from './chat-types';
import { PRACTICE_NOW } from './practice';

const USER = 'aaaaaaaa-0000-4000-8000-000000000001';
const TARGET = '10000000-0000-4000-8000-000000000001';
const BRIDGE = '10000000-0000-4000-8000-000000000002';
const NOW = new Date('2026-12-04T10:00:00Z');

class Store implements ChatStore {
  chats = new Set<string>();
  messages: { conversationId: string; role: 'user' | 'assistant'; text: string; answer?: Answer }[] = [];
  async limitInputs() {
    return { previousAsksMs: [], spentThisMonthMicroUsd: 0 };
  }
  async ownsShownChat(id: string) {
    return this.chats.has(id);
  }
  async turns(id: string) {
    const mine = this.messages.filter((m) => m.conversationId === id);
    const lastAnswer = [...mine].reverse().find((m) => m.role === 'assistant')?.answer ?? null;
    // As the member store does: the ids this chat's answers already asked about.
    const askedMemoryIds = mine.flatMap((m) =>
      m.answer?.memory?.action === 'confirm_no_longer_true' ? [m.answer.memory.memoryId] : [],
    );
    return {
      history: mine.map((m) => ({ role: m.role, text: m.text })),
      priorPacks: [],
      lastAnswer,
      askedMemoryIds,
    };
  }
  async recordAsk() {
    return 'u1';
  }
  async startConversation() {
    const id = `cccccccc-0000-4000-8000-00000000020${this.chats.size}`;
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
  async finishAsk() {}
}

const kept = (over: Partial<RecallMemory> & { id: string; body: string }): RecallMemory => ({
  kind: 'context',
  status: 'confirmed',
  topic: null,
  stated: null,
  source: { kind: 'chat' },
  validTo: null,
  replacedById: null,
  createdAt: '2026-11-01T10:00:00Z',
  confirmedAt: '2026-11-01T10:00:00Z',
  editedAt: null,
  ...over,
});

/** A runway target the founder told Nova: shares "runway" with the question. */
const target = kept({ id: TARGET, body: 'Our runway target is 18 months' });
/** A plan whose date (Q1 2026) passed before the practice company's day. */
const bridge = kept({
  id: BRIDGE,
  kind: 'plan',
  body: 'Extend our runway with a bridge round in Q1',
  createdAt: '2026-01-05T10:00:00Z',
  confirmedAt: '2026-01-05T10:00:00Z',
});

function recallOf(memories: RecallMemory[] | Error) {
  const list = vi.fn(async () => {
    if (memories instanceof Error) throw memories;
    return memories;
  });
  const recall: RecallDeps = { companyId: PRACTICE_CO_ID, reads: { list } };
  return { recall, list };
}

function member(store: Store, extra: Partial<AskFlowDeps> = {}): AskFlowDeps {
  return {
    mode: 'member',
    member: { userId: USER, companyId: PRACTICE_CO_ID },
    store,
    reader: engineRunReader({ source: practiceSource }),
    model: new StandInModel(),
    now: () => NOW,
    answerNow: () => PRACTICE_NOW,
    inFlight: new Map(),
    ...extra,
  } as AskFlowDeps;
}

async function ask(deps: AskFlowDeps, question: string, conversationId?: string) {
  const outcome = await prepareAsk({ question, ...(conversationId ? { conversationId } : {}) }, deps);
  if (outcome.kind !== 'stream') throw new Error(`refused: ${JSON.stringify(outcome.body)}`);
  const events: ChatEvent[] = [];
  for await (const e of outcome.events) events.push(e);
  const answer = events.find((e) => e.type === 'answer');
  if (answer?.type !== 'answer') throw new Error('no answer');
  return { events, answer: answer.answer, conversationId: answer.conversationId! };
}

const RUNWAY = 'How long is my runway?';

describe('an answer without memories is exactly as before (coordinator’s condition 3)', () => {
  it('no recall, and a recall that finds nothing, give the same events as each other', async () => {
    const without = await ask(member(new Store()), RUNWAY);
    const nothing = await ask(member(new Store(), { recall: recallOf([]).recall }), RUNWAY);
    const unrelated = await ask(
      member(new Store(), {
        recall: recallOf([kept({ id: TARGET, body: 'We sell to universities' })]).recall,
      }),
      RUNWAY,
    );
    expect(nothing.events).toEqual(without.events);
    expect(unrelated.events).toEqual(without.events);
    expect(without.answer.recalled).toBeUndefined();
    expect(without.answer.sources.memoryIds).toBeUndefined();
  });
});

describe('found memories reach Nova (S12.3.3, S12.3.4)', () => {
  it('reads as the person, and the stand-in says one "You told me" line that passes the checker', async () => {
    const { recall, list } = recallOf([target]);
    const { answer } = await ask(member(new Store(), { recall }), RUNWAY);
    expect(list).toHaveBeenCalledExactlyOnceWith({ companyId: PRACTICE_CO_ID });
    expect(answer.kind).toBe('answer');
    expect(answer.text).toContain('You told me: “Our runway target is 18 months”.');
    // The figure passed as the founder's own: the answer names the memory it came from, by id only.
    expect(answer.sources.memoryIds).toEqual([TARGET]);
    expect(answer.recalled).toEqual([{ memoryId: TARGET, freshness: 'current' }]);
  });

  it('the answer keeps ids and freshness only: no memory words outside the answer’s own text', async () => {
    const { recall } = recallOf([target]);
    const { answer } = await ask(member(new Store(), { recall }), RUNWAY);
    const { text, ...rest } = answer;
    expect(text).toContain('runway target');
    expect(JSON.stringify(rest)).not.toContain('runway target');
  });

  it('a failed recall never fails the answer: it is answered as without memory, and the failure reported', async () => {
    const onSaveError = vi.fn();
    const without = await ask(member(new Store()), RUNWAY);
    const { recall } = recallOf(new Error('the database refused it'));
    const failed = await ask(member(new Store(), { recall, onSaveError }), RUNWAY);
    expect(failed.events).toEqual(without.events);
    expect(onSaveError).toHaveBeenCalledOnce();
  });

  it('a memory command never recalls', async () => {
    const { recall, list } = recallOf([target]);
    const memory = {
      companyId: PRACTICE_CO_ID,
      userId: USER,
      reads: { list: vi.fn(async () => []), byIds: vi.fn(async () => []) },
      writes: { remember: vi.fn(async () => TARGET), forget: vi.fn(), end: vi.fn(), replace: vi.fn() },
    } as unknown as MemoryCommandDeps;
    await ask(member(new Store(), { recall, memory }), 'Remember that our runway target is 18 months.');
    expect(list).not.toHaveBeenCalled();
  });

  it('the practice tour never recalls, even if handed recall', async () => {
    const { recall, list } = recallOf([target]);
    const outcome = await prepareAsk(
      { question: RUNWAY },
      {
        mode: 'practice',
        companyId: PRACTICE_CO_ID,
        reader: engineRunReader({ source: practiceSource }),
        model: new StandInModel(),
        now: () => NOW,
        answerNow: () => PRACTICE_NOW,
        recall,
      },
    );
    if (outcome.kind !== 'stream') throw new Error('refused');
    for await (const e of outcome.events) void e;
    expect(list).not.toHaveBeenCalled();
  });
});

describe('an outdated plan is asked about once per chat (S12.3.5)', () => {
  it('asks at the end of the answer, with chunk B’s buttons, then not again in the same chat', async () => {
    const store = new Store();
    const { recall } = recallOf([bridge]);
    const first = await ask(member(store, { recall }), RUNWAY);
    expect(first.answer.kind).toBe('answer');
    expect(first.answer.text).toMatch(
      /You told me: “Extend our runway with a bridge round in Q1”\. Its date has passed\. Is it no longer true\?$/,
    );
    expect(first.answer.clarify?.options).toEqual(['Yes, it’s no longer true', 'No, it still is']);
    expect(first.answer.memory).toEqual({ action: 'confirm_no_longer_true', memoryId: BRIDGE });
    expect(first.answer.recalled).toEqual([{ memoryId: BRIDGE, freshness: 'outdated' }]);
    // The outdated plan is not quoted as a fact by the stand-in.
    expect(first.answer.text.match(/You told me/g)).toHaveLength(1);

    const again = await ask(member(store, { recall }), 'What is my runway now?', first.conversationId);
    expect(again.answer.text).not.toContain('Its date has passed');
    expect(again.answer.memory).toBeUndefined();
    expect(again.answer.recalled).toEqual([{ memoryId: BRIDGE, freshness: 'outdated' }]);
  });

  it('a new chat may ask again', async () => {
    const store = new Store();
    const { recall } = recallOf([bridge]);
    await ask(member(store, { recall }), RUNWAY);
    const other = await ask(member(store, { recall }), RUNWAY);
    expect(other.answer.memory).toEqual({ action: 'confirm_no_longer_true', memoryId: BRIDGE });
  });

  it('a yes runs chunk B’s "no longer true" on that memory, without the model', async () => {
    const store = new Store();
    const { recall } = recallOf([bridge]);
    const end = vi.fn(async () => true);
    const memory = {
      companyId: PRACTICE_CO_ID,
      userId: USER,
      reads: {
        list: vi.fn(async () => [bridge]),
        byIds: vi.fn(async () => [bridge]),
      },
      writes: { remember: vi.fn(), forget: vi.fn(), end, replace: vi.fn() },
    } as unknown as MemoryCommandDeps;
    const first = await ask(member(store, { recall, memory }), RUNWAY);
    const yes = await ask(
      member(store, { recall, memory }),
      'Yes, it’s no longer true',
      first.conversationId,
    );
    expect(end).toHaveBeenCalledExactlyOnceWith({
      companyId: PRACTICE_CO_ID,
      memoryId: BRIDGE,
      validTo: '2026-12-04',
    });
    expect(yes.answer.memory).toEqual({ action: 'ended', memoryId: BRIDGE });
  });
});

describe('the gte-small step: fresh fingerprints are kept after the answer (condition c)', () => {
  /** A fake gte-small: every text points along its own slot, picked from its length. */
  const gte: Fingerprinter = {
    model: 'gte-small',
    dims: FINGERPRINT_DIMS,
    async fingerprint(texts) {
      return texts.map((t) => {
        const v = new Array<number>(FINGERPRINT_DIMS).fill(0);
        v[t.length % FINGERPRINT_DIMS] = 1;
        return normalise(v);
      });
    },
  };
  // The database says the target memory has no fingerprint yet; the bridge's is stored.
  const storedOf = (save: StoredFingerprints['save'] = async () => {}) => ({
    missing: vi.fn<StoredFingerprints['missing']>(async () => [TARGET]),
    match: vi.fn<StoredFingerprints['match']>(async () => [{ id: BRIDGE, similarity: 0.4 }]),
    save: vi.fn(save),
  });
  const withStored = (stored: StoredFingerprints, fingerprinter?: Fingerprinter) => ({
    ...recallOf([target, bridge]).recall,
    stored,
    ...(fingerprinter ? { fingerprinter } : {}),
  });

  it('keeps each fresh one for the asking company, after the answer was given', async () => {
    const stored = storedOf();
    const { answer } = await ask(member(new Store(), { recall: withStored(stored, gte) }), RUNWAY);
    expect(answer.kind).toBe('answer');
    expect(stored.match).toHaveBeenCalledOnce();
    expect(stored.save).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ companyId: PRACTICE_CO_ID, memoryId: TARGET }),
    );
  });

  it('a failed save is reported and never fails the answer', async () => {
    const onSaveError = vi.fn();
    const stored = storedOf(async () => {
      throw new Error('setMemoryFingerprint: the database refused it');
    });
    const { answer } = await ask(
      member(new Store(), { recall: withStored(stored, gte), onSaveError }),
      RUNWAY,
    );
    expect(answer.kind).toBe('answer');
    expect(onSaveError).toHaveBeenCalledOnce();
  });

  it('on the stand-in nothing is matched or kept, and the answer is exactly as without stored fingerprints', async () => {
    const stored = storedOf();
    const plain = await ask(member(new Store(), { recall: recallOf([target, bridge]).recall }), RUNWAY);
    const standIn = await ask(member(new Store(), { recall: withStored(stored) }), RUNWAY);
    expect(standIn.events).toEqual(plain.events);
    expect(stored.missing).not.toHaveBeenCalled();
    expect(stored.match).not.toHaveBeenCalled();
    expect(stored.save).not.toHaveBeenCalled();
  });

  it('the practice tour keeps nothing, even if handed stored fingerprints', async () => {
    const stored = storedOf();
    const outcome = await prepareAsk(
      { question: RUNWAY },
      {
        mode: 'practice',
        companyId: PRACTICE_CO_ID,
        reader: engineRunReader({ source: practiceSource }),
        model: new StandInModel(),
        now: () => NOW,
        answerNow: () => PRACTICE_NOW,
        recall: withStored(stored, gte),
      },
    );
    if (outcome.kind !== 'stream') throw new Error('refused');
    for await (const e of outcome.events) void e;
    expect(stored.match).not.toHaveBeenCalled();
    expect(stored.save).not.toHaveBeenCalled();
  });
});
