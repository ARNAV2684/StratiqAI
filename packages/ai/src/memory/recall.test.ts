// S12.3.3, S12.3.5, S12.7.1, S12.7.2 · Finding memories before an answer: the right memory is used; suggestions,
// forgotten, replaced and ended memories never come back; preferences always come; the newer statement wins; and
// plans whose date has passed, or background not confirmed for a year, are labelled. On the free stand-in only.
import { describe, expect, it } from 'vitest';
import type { Fingerprinter } from './fingerprint';
import { datesIn, freshnessOf } from './freshness';
import {
  PREFERENCES_MAX,
  RECALL_READ_MAX,
  RECALL_TOP,
  kindsAsked,
  recallMemories,
  recalledRefs,
  sharedWords,
  type RecallDeps,
  type RecallMemory,
} from './recall';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
/** The day the questions are asked. */
const NOW = new Date('2027-05-10T09:00:00Z');

let n = 0;
const id = () => `10000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

function memory(over: Partial<RecallMemory> & { body: string | null }): RecallMemory {
  return {
    id: id(),
    kind: 'context',
    status: 'confirmed',
    topic: null,
    stated: null,
    source: { kind: 'chat' },
    validTo: null,
    replacedById: null,
    createdAt: '2027-04-01T10:00:00Z',
    confirmedAt: '2027-04-01T10:00:00Z',
    editedAt: null,
    ...over,
  };
}

const hiring = memory({ kind: 'plan', body: 'Hire two engineers in Q1', createdAt: '2026-12-01T10:00:00Z' });
const seed = memory({ kind: 'plan', body: 'Raise a $2M seed round in September', topic: 'seed round' });
const universities = memory({ body: 'We sell annual plans to universities' });
const shortAnswers = memory({ kind: 'preference', body: 'Short answers, and show the maths' });
const forgotten = memory({ status: 'forgotten', body: null, kind: 'plan' });
const suggested = memory({ status: 'proposed', body: 'We plan to open an office in Berlin', kind: 'plan' });
const replaced = memory({
  kind: 'plan',
  body: 'Open an office in Lisbon',
  replacedById: '10000000-0000-4000-8000-999999999999',
});
const ended = memory({ body: 'Our accountant closes the books by the 3rd', validTo: '2027-05-10' });
const olderCost = memory({
  kind: 'assumption',
  body: 'An engineer costs about $12k a month',
  topic: 'engineer cost',
  createdAt: '2027-02-01T10:00:00Z',
});
const newerCost = memory({
  kind: 'assumption',
  body: 'An engineer costs about $14k a month',
  topic: 'engineer cost',
  createdAt: '2027-04-20T10:00:00Z',
});
const staleBackground = memory({
  body: 'Fieldstone Ventures led our pre-seed',
  createdAt: '2026-03-01T10:00:00Z',
  confirmedAt: '2026-03-01T10:00:00Z',
});

const NOTEBOOK = [
  hiring,
  seed,
  universities,
  shortAnswers,
  forgotten,
  suggested,
  replaced,
  ended,
  olderCost,
  newerCost,
  staleBackground,
];

function deps(rows: RecallMemory[] = NOTEBOOK, extra: Partial<RecallDeps> = {}) {
  const asked: { companyId: string }[] = [];
  const d: RecallDeps = {
    companyId: ACME,
    reads: {
      async list(input) {
        asked.push(input);
        return rows;
      },
    },
    ...extra,
  };
  return { d, asked };
}

const ids = (r: { memory: RecallMemory }[]) => r.map((x) => x.memory.id);

describe('recall finds the right memory (S12.3.3, S12.7.1)', () => {
  it('reads only the signed-in company', async () => {
    const { d, asked } = deps();
    await recallMemories('Can I afford to hire?', d, NOW);
    expect(asked).toEqual([{ companyId: ACME }]);
  });

  it('"Can I afford to hire?" brings back the hiring plan', async () => {
    const { d } = deps();
    const r = await recallMemories('Can I afford to hire?', d, NOW);
    expect(ids(r.memories)[0]).toBe(hiring.id);
  });

  it('"When are we raising the seed round?" brings back the seed plan first, by its words and its topic', async () => {
    const { d } = deps();
    const r = await recallMemories('When are we raising the seed round?', d, NOW);
    expect(ids(r.memories)[0]).toBe(seed.id);
    expect(r.memories[0]!.freshness).toBe('current');
  });

  it('a question that names a kind brings memories of that kind, even with no shared words', async () => {
    expect([...kindsAsked('What are our plans?')]).toEqual(['plan']);
    const { d } = deps();
    const r = await recallMemories('What are our plans?', d, NOW);
    expect(ids(r.memories)).toEqual(expect.arrayContaining([hiring.id, seed.id]));
    expect(r.memories.every((m) => m.memory.kind === 'plan')).toBe(true);
  });

  it('a question nothing fits brings back no memories, only the preferences', async () => {
    const { d } = deps();
    const r = await recallMemories('What is the weather like?', d, NOW);
    expect(r.memories).toEqual([]);
    expect(ids(r.preferences)).toEqual([shortAnswers.id]);
  });

  it('shared words count "hire", "hires", "hired" and "hiring" as one, and leave out small words', () => {
    expect(sharedWords('Can I afford to hire?', 'Hiring two engineers')).toBe(0.5);
    expect(sharedWords('Are we hiring?', 'We hired an engineer')).toBe(1);
    expect(sharedWords('the of and', 'anything')).toBe(0);
  });

  it('takes at most the top few, and the founder’s preferences every time, at most three', async () => {
    const many = Array.from({ length: 12 }, (_, i) => memory({ body: `Hiring note number ${i}` }));
    const prefs = Array.from({ length: 5 }, (_, i) =>
      memory({ kind: 'preference', body: `Preference ${i}`, createdAt: `2027-04-0${i + 1}T10:00:00Z` }),
    );
    const { d } = deps([...many, ...prefs]);
    const r = await recallMemories('Are we still hiring?', d, NOW);
    expect(r.memories).toHaveLength(RECALL_TOP);
    expect(r.preferences).toHaveLength(PREFERENCES_MAX);
    // The newest preferences first.
    expect(r.preferences.map((p) => p.memory.body)).toEqual(['Preference 4', 'Preference 3', 'Preference 2']);
  });

  it('reads at most the newest 500 memories, so a big notebook can’t slow every answer', async () => {
    const filler = Array.from({ length: RECALL_READ_MAX }, (_, i) => memory({ body: `Note ${i}` }));
    const late = memory({ body: 'We are hiring a designer' });
    const { d } = deps([...filler, late]);
    const r = await recallMemories('Are we hiring a designer?', d, NOW);
    expect(ids(r.memories)).not.toContain(late.id);
  });

  it('uses the fingerprinter it is given, and still works on shared words when meaning finds nothing', async () => {
    const blank: Fingerprinter = {
      model: 'blank',
      dims: 384,
      async fingerprint(texts) {
        return texts.map(() => new Array<number>(384).fill(0));
      },
    };
    const { d } = deps(NOTEBOOK, { fingerprinter: blank });
    const r = await recallMemories('Can I afford to hire?', d, NOW);
    expect(ids(r.memories)[0]).toBe(hiring.id);
  });

  it('gives the answer ids and freshness only, never words', async () => {
    const { d } = deps();
    const refs = recalledRefs(await recallMemories('Can I afford to hire?', d, NOW));
    expect(refs[0]).toEqual({ memoryId: hiring.id, freshness: 'outdated' });
    for (const ref of refs) expect(Object.keys(ref).sort()).toEqual(['freshness', 'memoryId']);
  });
});

describe('what never comes back (S12.7.1)', () => {
  it.each([
    ['a forgotten memory', forgotten, 'Forgotten plan'],
    ['a suggestion not yet kept', suggested, 'Are we opening an office in Berlin?'],
    ['a replaced memory', replaced, 'Are we opening an office in Lisbon?'],
    ['a memory ended today ("no longer true")', ended, 'When does our accountant close the books?'],
  ])('%s, even asked in its own words', async (_name, m, question) => {
    const { d } = deps();
    const r = await recallMemories(question, d, NOW);
    expect([...ids(r.memories), ...ids(r.preferences)]).not.toContain(m.id);
  });

  it('a forgotten memory keeps no words, so nothing of it can be matched', async () => {
    const { d } = deps([forgotten]);
    expect(await recallMemories('anything at all', d, NOW)).toEqual({ memories: [], preferences: [] });
  });

  it('a memory ending tomorrow still holds today', async () => {
    const later = memory({ body: 'We pay contractors weekly', validTo: '2027-05-11' });
    const { d } = deps([later]);
    const r = await recallMemories('How do we pay contractors?', d, NOW);
    expect(ids(r.memories)).toEqual([later.id]);
  });
});

describe('the newer statement wins (S12.7.2)', () => {
  it('of two current memories of the same kind and topic, only the newer is used', async () => {
    const { d } = deps();
    const r = await recallMemories('What does an engineer cost?', d, NOW);
    expect(ids(r.memories)).toContain(newerCost.id);
    expect(ids(r.memories)).not.toContain(olderCost.id);
  });

  it('memories of the same topic but a different kind both stay', async () => {
    const plan = memory({ kind: 'plan', body: 'Hire an engineer in July', topic: 'engineer cost' });
    const { d } = deps([olderCost, newerCost, plan]);
    const r = await recallMemories('What will an engineer cost?', d, NOW);
    expect(ids(r.memories)).toEqual(expect.arrayContaining([newerCost.id, plan.id]));
    expect(ids(r.memories)).not.toContain(olderCost.id);
  });

  it('older chat summaries rank below newer ones', async () => {
    const old = memory({ kind: 'summary', body: 'Talked about hiring', createdAt: '2026-05-01T10:00:00Z' });
    const recent = memory({
      kind: 'summary',
      body: 'Talked about hiring',
      createdAt: '2027-05-01T10:00:00Z',
    });
    const { d } = deps([old, recent]);
    const r = await recallMemories('What did we say about hiring?', d, NOW);
    expect(ids(r.memories)[0]).toBe(recent.id);
  });
});

describe('out of date (S12.3.5, S12.7.2)', () => {
  it('a plan whose date has passed is outdated; one still ahead is current', async () => {
    const { d } = deps();
    const r = await recallMemories('Can I afford to hire?', d, NOW);
    expect(r.memories.find((m) => m.memory.id === hiring.id)?.freshness).toBe('outdated');
    expect(freshnessOf(seed, NOW)).toBe('current');
  });

  it('a plan with no date is never outdated by the calendar', () => {
    expect(freshnessOf(memory({ kind: 'plan', body: 'Hire a designer' }), NOW)).toBe('current');
  });

  it('a stated date counts, and every date must have passed', () => {
    const stated = memory({
      kind: 'plan',
      body: 'Close the round',
      stated: { dates: [{ label: 'close by', on: '2027-04-30' }] },
    });
    expect(freshnessOf(stated, NOW)).toBe('outdated');
    const both = memory({ kind: 'plan', body: 'Hire in March 2027 and again in August 2027' });
    expect(freshnessOf(both, NOW)).toBe('current');
  });

  it('background not confirmed or edited for a year may be out of date; editing it makes it fresh again', () => {
    expect(freshnessOf(staleBackground, NOW)).toBe('may_be_out_of_date');
    expect(freshnessOf({ ...staleBackground, editedAt: '2027-01-01T10:00:00Z' }, NOW)).toBe('current');
  });

  it('decisions, assumptions, summaries and preferences never go out of date by the calendar', () => {
    for (const kind of ['decision', 'assumption', 'summary', 'preference'])
      expect(
        freshnessOf(memory({ kind, body: 'In March 2020', createdAt: '2019-01-01T00:00:00Z' }), NOW),
      ).toBe('current');
  });
});

describe('dates in a plan’s words', () => {
  const said = new Date('2026-11-20T10:00:00Z');
  it.each([
    ['Raise in March', ['2027-03-31']],
    ['Raise in March 2027', ['2027-03-31']],
    ['Raise in November', ['2026-11-30']],
    ['Hire two engineers in Q1', ['2027-03-31']],
    ['Hire in Q4', ['2026-12-31']],
    ['Hire in Q2 2028', ['2028-06-30']],
    ['Launch on 15 June', ['2027-06-15']],
    ['Launch on June 15, 2028', ['2028-06-15']],
    ['Reach break-even by 2028', ['2028-12-31']],
    ['Close on 2027-02-01', ['2027-02-01']],
    ['We may hire a designer', []],
    ['Hire a designer', []],
  ])('%s', (text, want) => {
    expect(datesIn(text, said)).toEqual(want);
  });
});
