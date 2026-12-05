/**
 * Fix (5 Dec 2026) · A chat's earlier figures stop counting once newer numbers are saved. Found on Sandbox Co:
 * a chat begun before a new QuickBooks sync answered its follow-up from both the old run and the new one,
 * because every earlier answer's fact packs went back to the number checker as figures Nova may still say.
 *
 * Arnav, 5 Dec 2026 (multiple choice): "Two wordings (Recommended)". In a chat the answer says once "Your
 * numbers were refreshed since this chat began"; "Ask about this" keeps its own note. A chat whose earlier
 * answers all read the latest run is passed on exactly as before. Nothing here calls a paid model.
 */
import { describe, expect, it } from 'vitest';
import {
  NOT_CHECKED,
  StandInModel,
  engineRunReader,
  type Answer,
  type FactPack,
  type ModelClient,
} from '@stratiq/ai';
import { practiceRun } from '@stratiq/mock-run';
import { practiceSource } from '@/lib/run/drill';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';
import {
  CHAT_NEWER_CONTEXT,
  freshPriorPacks,
  prepareAsk,
  type AskFlowDeps,
  type ChatStore,
} from './ask-flow';
import { PRACTICE_NOW } from './practice';
import type { ChatEvent } from './chat-types';

const USER = 'aaaaaaaa-0000-4000-8000-000000000001';
const CHAT = 'cccccccc-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-02T10:00:00Z');
const LATEST = practiceRun.meta.run_id;
const OLDER = 'an-older-run';

/** One saved chat whose earlier answer read the packs given. */
class OneChat implements ChatStore {
  answers: { packs: FactPack[]; runIds: string[] }[] = [];
  constructor(private readonly packs: FactPack[]) {}
  async limitInputs() {
    return { previousAsksMs: [], spentThisMonthMicroUsd: 0 };
  }
  async ownsShownChat(id: string) {
    return id === CHAT;
  }
  async turns() {
    return {
      history: [
        { role: 'user' as const, text: 'How much cash do we have?' },
        { role: 'assistant' as const, text: 'Your cash in the bank is $123,456.' },
      ],
      priorPacks: this.packs,
    };
  }
  async recordAsk() {
    return 'u1';
  }
  async startConversation() {
    return CHAT;
  }
  async addQuestion() {
    return 'm3';
  }
  async addAnswer(i: { factPacks: FactPack[]; runIds: string[]; answer: Answer }) {
    this.answers.push({ packs: i.factPacks, runIds: i.runIds });
    return 'm4';
  }
  async finishAsk() {}
}

/** A pack as an earlier answer saved it: one cash figure, $123,456, stamped with the run given. */
function cashPack(runId: string, runKind: 'standard' | 'custom' = 'standard'): FactPack {
  return {
    tool: 'get_metric',
    companyScope: 'bound',
    stamp: { runId, rulesVersion: 'test', dataAsOf: '2026-10-31', lastSyncedAt: null, runKind },
    facts: [
      {
        id: `${runId}.available_cash.as-of`,
        metric: 'available_cash',
        label: 'Cash in the bank',
        period: { kind: 'as_of', date: '2026-10-31' },
        scenario: 'actual',
        source: { runId, from: 'available_cash' },
        unit: 'cents',
        value: 12_345_600,
      },
    ],
    rules: [],
    unavailable: [],
    missing: [],
  };
}

const unstamped = (): FactPack => ({ ...cashPack(LATEST), tool: 'get_sync_status', stamp: null, facts: [] });

/** Says the earlier answer's figure again, without reading anything; keeps what it was told. */
function repeatsTheOldFigure(): { model: ModelClient; systems: string[] } {
  const systems: string[] = [];
  return {
    systems,
    model: {
      id: 'scripted-repeats-old-figure',
      standIn: true,
      async *stream(request) {
        systems.push(request.system);
        yield { type: 'text_delta', text: 'Your cash in the bank is $123,456.' };
        yield { type: 'done', stop: 'end', usage: { inputTokens: 10, outputTokens: 10 } };
      },
    },
  };
}

/** The stand-in, keeping what it was told. */
function listening(): { model: ModelClient; systems: string[] } {
  const inner = new StandInModel();
  const systems: string[] = [];
  return {
    systems,
    model: {
      id: inner.id,
      standIn: inner.standIn,
      stream(request) {
        systems.push(request.system);
        return inner.stream(request);
      },
    },
  };
}

function member(store: ChatStore, over: Partial<Extract<AskFlowDeps, { mode: 'member' }>> = {}): AskFlowDeps {
  return {
    mode: 'member',
    member: { userId: USER, companyId: PRACTICE_CO_ID },
    store,
    reader: engineRunReader({ source: practiceSource }),
    model: new StandInModel(),
    now: () => NOW,
    answerNow: () => PRACTICE_NOW,
    inFlight: new Map(),
    ...over,
  };
}

async function lastAnswer(deps: AskFlowDeps, body: unknown) {
  const outcome = await prepareAsk(body, deps);
  if (outcome.kind !== 'stream') throw new Error(`refused: ${JSON.stringify(outcome)}`);
  const events: ChatEvent[] = [];
  for await (const e of outcome.events) events.push(e);
  const last = events.at(-1);
  if (last?.type !== 'answer') throw new Error(`no answer: ${JSON.stringify(events)}`);
  return last;
}

const FOLLOW_UP = { question: 'And how much cash is that again?', conversationId: CHAT };

describe('freshPriorPacks: which earlier figures still count', () => {
  it('a chat whose earlier answers all read the latest run is passed on as it is', () => {
    const packs = [cashPack(LATEST), unstamped()];
    const fresh = freshPriorPacks(packs, LATEST);
    expect(fresh.packs).toBe(packs);
    expect(fresh).toMatchObject({ dropped: false, firstSinceNewer: false });
  });

  it('no latest run, or none read, leaves them as they are', () => {
    const packs = [cashPack(OLDER)];
    expect(freshPriorPacks(packs, null).packs).toBe(packs);
    expect(freshPriorPacks([], LATEST)).toMatchObject({ packs: [], dropped: false });
  });

  it('a Custom what-if run is not mistaken for an older run', () => {
    const packs = [cashPack(LATEST), cashPack('a-saved-what-if', 'custom')];
    expect(freshPriorPacks(packs, LATEST).packs).toBe(packs);
  });

  it('once a newer run is saved, only packs from that run stay; the note is due the first time', () => {
    const fresh = freshPriorPacks(
      [cashPack(OLDER), unstamped(), cashPack('a-saved-what-if', 'custom')],
      LATEST,
    );
    expect(fresh).toEqual({ packs: [], dropped: true, firstSinceNewer: true });
  });

  it('after the first answer from the newer run, older packs still go, and the note is not said again', () => {
    const newer = cashPack(LATEST);
    const fresh = freshPriorPacks([cashPack(OLDER), newer], LATEST);
    expect(fresh).toEqual({ packs: [newer], dropped: true, firstSinceNewer: false });
  });
});

describe('a follow-up in a chat begun before newer numbers were saved', () => {
  it('can no longer say a figure only the older run had', async () => {
    const heard = repeatsTheOldFigure();
    const last = await lastAnswer(member(new OneChat([cashPack(OLDER)]), { model: heard.model }), FOLLOW_UP);
    expect(last.answer.kind).toBe('dont_know');
    expect(last.answer.text).toBe(NOT_CHECKED);
    expect(last.answer.sources.runIds).not.toContain(OLDER);
  });

  it('tells Nova, and says once that the numbers were refreshed since the chat began', async () => {
    const heard = listening();
    const store = new OneChat([cashPack(OLDER)]);
    const last = await lastAnswer(member(store, { model: heard.model }), {
      question: 'How long is my runway?',
      conversationId: CHAT,
    });
    expect(heard.systems[0]).toContain(CHAT_NEWER_CONTEXT);
    expect(last.answer.kind).toBe('answer');
    expect(last.newerSinceChat).toBe(true);
    expect(last.refreshed).toBeUndefined();
    expect(last.answer.sources.runIds).toEqual([LATEST]);
    expect(store.answers[0]!.runIds).toEqual([LATEST]);
  });

  it('a later follow-up, after an answer from the newer run, has no note', async () => {
    const heard = listening();
    const last = await lastAnswer(
      member(new OneChat([cashPack(OLDER), cashPack(LATEST)]), { model: heard.model }),
      FOLLOW_UP,
    );
    expect(heard.systems[0]).toContain(CHAT_NEWER_CONTEXT);
    expect(last.newerSinceChat).toBeUndefined();
  });
});

describe('a chat with nothing newer is unchanged', () => {
  it('a figure the latest run had is still allowed, and Nova is told nothing extra', async () => {
    const heard = repeatsTheOldFigure();
    const last = await lastAnswer(member(new OneChat([cashPack(LATEST)]), { model: heard.model }), FOLLOW_UP);
    expect(last.answer.kind).toBe('answer');
    expect(last.answer.text).toBe('Your cash in the bank is $123,456.');
    expect(heard.systems[0]).not.toContain(CHAT_NEWER_CONTEXT);
    expect(last.newerSinceChat).toBeUndefined();
  });

  it('a failed "is there a newer run?" read never fails the answer: the chat goes on as before', async () => {
    let calls = 0;
    const flaky = {
      ...practiceSource,
      latestRun: async (companyId: string) => {
        calls += 1;
        if (calls === 1) throw new Error('database down');
        return practiceSource.latestRun(companyId);
      },
    };
    const heard = repeatsTheOldFigure();
    const last = await lastAnswer(
      member(new OneChat([cashPack(OLDER)]), {
        model: heard.model,
        reader: engineRunReader({ source: flaky }),
      }),
      FOLLOW_UP,
    );
    expect(calls).toBeGreaterThan(0);
    expect(last.answer.kind).toBe('answer');
    expect(last.newerSinceChat).toBeUndefined();
  });

  it('a chat with no earlier packs never asks for the latest run first', async () => {
    let calls = 0;
    const counting = {
      ...practiceSource,
      latestRun: async (companyId: string) => {
        calls += 1;
        return practiceSource.latestRun(companyId);
      },
    };
    const last = await lastAnswer(
      member(new OneChat([]), {
        model: repeatsTheOldFigure().model,
        reader: engineRunReader({ source: counting }),
      }),
      FOLLOW_UP,
    );
    expect(calls).toBe(0);
    expect(last.newerSinceChat).toBeUndefined();
  });
});
