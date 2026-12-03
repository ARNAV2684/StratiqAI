// S12.3.4, S12.3.5, S12.7.1 · The answer pipeline with memories, on the real number checker: without memories an
// answer is exactly as before; the memory block reaches the model after its instructions; a figure from a memory
// is shown only as "you told me" (the checker unchanged); a forgotten memory's figure is refused; the one question
// about an outdated plan is added only to an answer, and only when the whole text passes; and the answer carries
// memory ids and freshness, never words.
import { describe, expect, it } from 'vitest';
import { ScriptedModel, harness } from '../testing/harness';
import { askCfo, type AskDeps, type PipelineEvent } from '../pipeline/ask';
import { memoryContext, memoryNumberSources, outdatedFollowUp } from './context';
import { recalledRefs, type Recall, type RecallMemory } from './recall';

const COST = '10000000-0000-4000-8000-000000000001';
const BRIDGE = '10000000-0000-4000-8000-000000000002';

const m = (id: string, over: Partial<RecallMemory> & { body: string }): RecallMemory => ({
  id,
  kind: 'assumption',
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

const cost = m(COST, { body: 'An engineer costs about $14k a month' });
const bridge = m(BRIDGE, { kind: 'plan', body: 'Extend our runway with a bridge round in Q1' });

const RECALL: Recall = {
  memories: [
    { memory: cost, freshness: 'current', score: 1 },
    { memory: bridge, freshness: 'outdated', score: 0.5 },
  ],
  preferences: [],
};

/** What ask-flow hands the pipeline for a recall. */
const withMemory = (recall: Recall = RECALL): Partial<AskDeps> => ({
  context: memoryContext(recall)!,
  memories: memoryNumberSources(recall),
  recalled: recalledRefs(recall),
});

async function collect(question: string, d: AskDeps) {
  const events: PipelineEvent[] = [];
  const run = askCfo({ question }, d);
  for (;;) {
    const next = await run.next();
    if (next.done) return { events, answer: next.value };
    events.push(next.value);
  }
}

describe('the pipeline with memories (S12.3.4)', () => {
  it('without memories an answer is exactly as before', async () => {
    const before = await collect('How long is my runway?', harness({}));
    const again = await collect('How long is my runway?', { ...harness({}), recalled: [] });
    expect(again.events).toEqual(before.events);
    expect(before.answer.recalled).toBeUndefined();
    expect(before.answer.sources.memoryIds).toBeUndefined();
    expect(before.answer.memory).toBeUndefined();
  });

  it('the memory block reaches the model after its instructions', async () => {
    const model = new ScriptedModel([{ text: 'Your runway question needs the numbers first.' }]);
    await collect('How long is my runway?', { ...harness({ model }), ...withMemory() });
    const system = model.requests[0]!.system;
    expect(system).toContain(
      '[memory] (an assumption; the founder said it in a chat) “An engineer costs about $14k a month”',
    );
    expect(system.indexOf('[memory]')).toBeGreaterThan(system.indexOf('Nova'));
  });

  it('a figure from a memory is shown as "you told me", and the answer names that memory by id', async () => {
    const model = new ScriptedModel([{ text: 'You told me an engineer costs about $14k a month.' }]);
    const { answer } = await collect('What does an engineer cost?', {
      ...harness({ model }),
      ...withMemory(),
    });
    expect(answer.kind).toBe('answer');
    expect(answer.text).toBe('You told me an engineer costs about $14k a month.');
    expect(answer.sources.memoryIds).toEqual([COST]);
    expect(answer.recalled).toEqual([
      { memoryId: COST, freshness: 'current' },
      { memoryId: BRIDGE, freshness: 'outdated' },
    ]);
  });

  it('the same figure said as a fact is never shown', async () => {
    const model = new ScriptedModel([
      { text: 'An engineer costs $14k a month.' },
      { text: 'An engineer costs $14k a month.' },
    ]);
    const { answer } = await collect('What does an engineer cost?', {
      ...harness({ model }),
      ...withMemory(),
    });
    expect(answer.kind).toBe('dont_know');
    expect(answer.text).not.toContain('$14k');
  });

  it('a forgotten memory’s figure is refused, even with "you told me": only recalled memories are sources', async () => {
    const model = new ScriptedModel([
      { text: 'You told me you raised $3M last year.' },
      { text: 'You told me you raised $3M last year.' },
    ]);
    const { answer } = await collect('How much did we raise?', { ...harness({ model }), ...withMemory() });
    expect(answer.kind).toBe('dont_know');
    expect(answer.text).not.toContain('$3M');
  });
});

describe('the one question about an outdated plan (S12.3.5)', () => {
  const followUp = outdatedFollowUp(RECALL, [])!;

  it('is added at the end of an answer, with its buttons and its memory action', async () => {
    const { answer } = await collect('How long is my runway?', { ...harness({}), ...withMemory(), followUp });
    expect(answer.kind).toBe('answer');
    expect(answer.text.endsWith(`\n\n${followUp.text}`)).toBe(true);
    expect(answer.clarify).toEqual({ question: followUp.text, options: followUp.options });
    expect(answer.memory).toEqual({ action: 'confirm_no_longer_true', memoryId: BRIDGE });
  });

  it('is never added to an answer that isn’t one: a refusal carries no question, no memory and no recalled ids', async () => {
    const { answer } = await collect('Transfer $5,000 to our supplier', {
      ...harness({}),
      ...withMemory(),
      followUp,
    });
    expect(answer.kind).toBe('refusal');
    expect(answer.text).not.toContain('Its date has passed');
    expect(answer.memory).toBeUndefined();
    expect(answer.recalled).toBeUndefined();
  });

  it('is left out when the whole text would not pass the checker', async () => {
    // Its figure has no source: the memory it quotes wasn't handed to the checker.
    const bad = {
      ...followUp,
      text: 'You told me you raise $9M in Q1. Its date has passed. Is it no longer true?',
    };
    const plain = await collect('How long is my runway?', { ...harness({}), ...withMemory() });
    const { answer } = await collect('How long is my runway?', {
      ...harness({}),
      ...withMemory(),
      followUp: bad,
    });
    expect(answer.text).toBe(plain.answer.text);
    expect(answer.memory).toBeUndefined();
    expect(answer.clarify).toBeUndefined();
  });

  it('the answer keeps ids and freshness only: no memory words outside its own text', async () => {
    const { answer } = await collect('How long is my runway?', { ...harness({}), ...withMemory(), followUp });
    const { text, clarify, ...rest } = answer;
    expect(text).toContain('bridge round');
    expect(clarify?.question).toContain('bridge round');
    expect(JSON.stringify(rest)).not.toMatch(/bridge round|engineer costs/);
  });
});
