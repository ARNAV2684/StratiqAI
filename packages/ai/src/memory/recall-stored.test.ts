// S12 · The gte-small step: recall with stored fingerprints. Without the switch (no stored fingerprints, or the
// stand-in) recall is byte-for-byte as before and keeps nothing; with gte-small it fingerprints the question and
// the kept memories that have none, scores the stored ones in the database, and hands back the fresh ones to keep.
// A fake gte-small only: nothing here reaches the network.
import { describe, expect, it, vi, type Mock } from 'vitest';
import { FINGERPRINT_DIMS, normalise, standInFingerprinter, type Fingerprinter } from './fingerprint';
import {
  FRESH_MAX,
  STORED_MATCH_LIMIT,
  recallMemories,
  saveFreshFingerprints,
  type RecallDeps,
  type RecallMemory,
  type StoredFingerprints,
} from './recall';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const NOW = new Date('2027-05-10T09:00:00Z');
let n = 0;
const id = () => `20000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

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

// "Who backed us early on?" shares no words with the pre-seed memory: only meaning finds it.
const QUESTION = 'Who backed us early on?';
const investors = memory({ body: 'Fieldstone Ventures led our pre-seed', hasFingerprint: true });
const hiring = memory({ kind: 'plan', body: 'Hire two engineers in Q1', hasFingerprint: true });
const universities = memory({ body: 'We sell annual plans to universities', hasFingerprint: false });
const office = memory({ kind: 'plan', body: 'Open an office in Berlin' }); // never fingerprinted (absent)
const shortAnswers = memory({ kind: 'preference', body: 'Short answers, and show the maths' });
const forgotten = memory({ status: 'forgotten', body: null });
const suggested = memory({ status: 'proposed', body: 'We plan to sell to hospitals' });
const NOTEBOOK = [investors, hiring, universities, office, shortAnswers, forgotten, suggested];

/** A fake gte-small: a text's fingerprint points along a slot picked from its length, so it is stable. */
function fakeGte(fail = false): Fingerprinter & { calls: string[][] } {
  const calls: string[][] = [];
  return {
    model: 'gte-small',
    dims: FINGERPRINT_DIMS,
    calls,
    async fingerprint(texts) {
      calls.push([...texts]);
      if (fail) throw new Error('the fingerprint function answered 500');
      return texts.map((t) => {
        const v = new Array<number>(FINGERPRINT_DIMS).fill(0);
        v[t.length % FINGERPRINT_DIMS] = 1;
        v[0] = (v[0] ?? 0) + 0.01;
        return normalise(v);
      });
    },
  };
}

/** The database's side: the investors memory is the closest in meaning to the question. */
function fakeStored(
  over: { match?: Mock<StoredFingerprints['match']>; save?: Mock<StoredFingerprints['save']> } = {},
) {
  const match =
    over.match ??
    vi.fn<StoredFingerprints['match']>(async () => [
      { id: investors.id, similarity: 0.91 },
      { id: hiring.id, similarity: 0.12 },
      { id: '99999999-0000-4000-8000-000000000000', similarity: 0.99 }, // another company's, or not read: ignored
    ]);
  const save = over.save ?? vi.fn<StoredFingerprints['save']>(async () => {});
  return { match, save };
}

const deps = (over: Partial<RecallDeps> = {}): RecallDeps => ({
  companyId: ACME,
  reads: { list: async ({ companyId }) => (companyId === ACME ? NOTEBOOK : []) },
  ...over,
});

const QUESTIONS = [QUESTION, 'Can I afford to hire?', 'What are our plans?', 'Tell me about us', 'Hello'];

describe('without the switch, recall is exactly as before (condition b)', () => {
  it('no stored fingerprints, or the stand-in with them: byte-identical, nothing fresh, nothing read or kept', async () => {
    for (const q of QUESTIONS) {
      const before = JSON.stringify(await recallMemories(q, deps(), NOW));
      const stored = fakeStored();
      const withStandIn = await recallMemories(
        q,
        deps({ fingerprinter: standInFingerprinter(), stored }),
        NOW,
      );
      const storedOnly = await recallMemories(q, deps({ stored }), NOW);
      expect(JSON.stringify(withStandIn), q).toBe(before);
      expect(JSON.stringify(storedOnly), q).toBe(before);
      expect('fresh' in withStandIn).toBe(false);
      expect(stored.match).not.toHaveBeenCalled();
      expect(await saveFreshFingerprints(withStandIn, { companyId: ACME, stored })).toBe(0);
      expect(stored.save).not.toHaveBeenCalled();
    }
  });
});

describe('with gte-small and stored fingerprints', () => {
  it('one call: the question and the kept memories with none stored; the stored ones scored by the database', async () => {
    const gte = fakeGte();
    const stored = fakeStored();
    const recall = await recallMemories(QUESTION, deps({ fingerprinter: gte, stored }), NOW);

    expect(gte.calls).toEqual([[QUESTION, universities.body, office.body]]);
    expect(stored.match).toHaveBeenCalledTimes(1);
    expect(stored.match.mock.calls[0]![0]).toMatchObject({ companyId: ACME, limit: STORED_MATCH_LIMIT });
    expect(stored.match.mock.calls[0]![0].fingerprint).toHaveLength(FINGERPRINT_DIMS);
    // Meaning found what shares no words; an unknown id from the database is never used.
    expect(recall.memories[0]?.memory.id).toBe(investors.id);
    expect(recall.memories.map((r) => r.memory.id)).not.toContain('99999999-0000-4000-8000-000000000000');
    // Fresh: only kept memories with none stored, never a suggestion, a forgotten one or a preference.
    expect(recall.fresh?.map((f) => f.memoryId)).toEqual([universities.id, office.id]);
    expect(recall.fresh?.every((f) => f.fingerprint.length === FINGERPRINT_DIMS)).toBe(true);
  });

  it('fingerprints at most 31 memories per question; the rest rank on words this time', async () => {
    const many = Array.from({ length: 40 }, (_, i) => memory({ body: `Note number ${i} about the board` }));
    const gte = fakeGte();
    const recall = await recallMemories(
      'What about the board?',
      deps({ reads: { list: async () => many }, fingerprinter: gte, stored: fakeStored() }),
      NOW,
    );
    expect(gte.calls[0]).toHaveLength(FRESH_MAX + 1);
    expect(recall.fresh).toHaveLength(FRESH_MAX);
    expect(recall.memories.length).toBeGreaterThan(0);
  });

  it('when gte-small fails or the database’s match fails, the whole question uses the stand-in and nothing is kept', async () => {
    const standIn = JSON.stringify(
      (await recallMemories(QUESTION, deps({ fingerprinter: standInFingerprinter() }), NOW)).memories,
    );
    const failingMatch = fakeStored({
      match: vi.fn<StoredFingerprints['match']>(async () => {
        throw new Error('match_memories failed');
      }),
    });
    for (const d of [
      deps({ fingerprinter: fakeGte(true), stored: fakeStored() }),
      deps({ fingerprinter: fakeGte(), stored: failingMatch }),
    ]) {
      const recall = await recallMemories(QUESTION, d, NOW);
      expect(JSON.stringify(recall.memories)).toBe(standIn);
      expect(recall.fresh).toEqual([]);
    }
  });
});

describe('keeping the fresh fingerprints after the answer (condition c)', () => {
  it('saves each for the asking company only, and reports a failed save without throwing', async () => {
    const recall = await recallMemories(
      QUESTION,
      deps({ fingerprinter: fakeGte(), stored: fakeStored() }),
      NOW,
    );
    const errors: unknown[] = [];
    const save = vi
      .fn<StoredFingerprints['save']>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('setMemoryFingerprint failed'));
    const kept = await saveFreshFingerprints(recall, { companyId: ACME, stored: fakeStored({ save }) }, (e) =>
      errors.push(e),
    );
    expect(kept).toBe(1);
    expect(errors).toHaveLength(1);
    expect(save.mock.calls.map((c) => c[0].companyId)).toEqual([ACME, ACME]);
    expect(save.mock.calls.map((c) => c[0].memoryId)).toEqual([universities.id, office.id]);
  });

  it('keeps nothing without stored fingerprints or without fresh ones', async () => {
    const recall = await recallMemories(QUESTION, deps(), NOW);
    expect(await saveFreshFingerprints(recall, { companyId: ACME })).toBe(0);
    const save = vi.fn<StoredFingerprints['save']>(async () => {});
    expect(
      await saveFreshFingerprints(
        { ...recall, fresh: [] },
        { companyId: ACME, stored: fakeStored({ save }) },
      ),
    ).toBe(0);
    expect(save).not.toHaveBeenCalled();
  });
});
