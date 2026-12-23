import { describe, expect, it } from 'vitest';
import {
  NOT_STARTED_MS,
  NUMBERS_LATE_MS,
  readingView,
  savedStatusOf,
  type ReadingFacts,
  type SourceFacts,
} from './reading';

const T = Date.parse('2026-12-23T09:00:00Z');
const min = (n: number) => new Date(T + n * 60_000).toISOString();

const running = (counts: object = {}): SourceFacts['latest'] => ({
  status: 'running',
  counts,
  finished_at: null,
});
const source = (change: Partial<SourceFacts> = {}): SourceFacts => ({
  connection: 'connected',
  latest: running(),
  firstReadAt: null,
  askedAt: min(0),
  ...change,
});
const readAt = (n: number) =>
  source({ firstReadAt: min(n), latest: { status: 'succeeded', counts: {}, finished_at: min(n) } });
const view = (change: Partial<ReadingFacts> = {}) =>
  readingView({
    quickbooks: source(),
    stripe: null,
    goodRunAt: null,
    failedRunAt: null,
    askedAt: min(0),
    nowMs: T + 60_000,
    ...change,
  });

describe('reading your books', () => {
  it('shows what is read so far, in the order it is read', () => {
    const v = view({
      quickbooks: source({ latest: running({ settings: 1, Account: 60, Vendor: 12, Invoice: 208 }) }),
    });
    expect(v.state).toBe('reading');
    expect(v.sources[0]!.lines.map((l) => [l.state, l.count])).toEqual([
      ['done', 72],
      ['loading', 208],
      ['waiting', null],
    ]);
  });

  it('leaves Stripe out when it was skipped, and lists it when it is connected', () => {
    expect(view().sources.map((s) => s.name)).toEqual(['QuickBooks']);
    expect(view({ stripe: source() }).sources.map((s) => s.name)).toEqual(['QuickBooks', 'Stripe']);
  });

  it('waits for every connected source, then for the numbers', () => {
    expect(view({ quickbooks: readAt(4), stripe: source() }).state).toBe('reading');
    const both = { quickbooks: readAt(4), stripe: readAt(6), nowMs: T + 7 * 60_000 };
    expect(view(both).state).toBe('working-out');
    expect(view(both).sources.every((s) => s.lines.every((l) => l.state === 'done'))).toBe(true);
  });

  it('is done only on a run made after the last source was read', () => {
    const both = { quickbooks: readAt(4), stripe: readAt(8), nowMs: T + 9 * 60_000 };
    // This run came after QuickBooks but before Stripe, so it has no MRR.
    expect(view({ ...both, goodRunAt: min(7) }).state).toBe('working-out');
    expect(view({ ...both, goodRunAt: min(8.5) }).state).toBe('done');
  });

  it('gives a sync a moment to begin, then offers to try again', () => {
    const waiting = source({ latest: null });
    expect(view({ quickbooks: waiting, nowMs: T + NOT_STARTED_MS }).state).toBe('reading');
    expect(view({ quickbooks: waiting, nowMs: T + NOT_STARTED_MS + 1 })).toMatchObject({
      state: 'failed',
      about: 'quickbooks',
    });
  });

  it('says which source failed, and forgets it once they try again', () => {
    const failed = { status: 'failed', counts: {}, finished_at: min(3) };
    expect(view({ stripe: source({ latest: failed }) })).toMatchObject({ state: 'failed', about: 'stripe' });
    expect(view({ stripe: source({ latest: failed, askedAt: min(4) }), nowMs: T + 5 * 60_000 }).state).toBe(
      'reading',
    );
  });

  it('a later failed sync does not undo a full read', () => {
    const read = { ...readAt(4), latest: { status: 'failed', counts: {}, finished_at: min(60) } };
    expect(view({ quickbooks: read, goodRunAt: min(7), nowMs: T + 61 * 60_000 }).state).toBe('done');
  });

  it('asks to connect again when a source stops letting us in', () => {
    for (const connection of ['error', 'disconnected', null])
      expect(view({ quickbooks: source({ connection }) })).toMatchObject({
        state: 'reconnect',
        about: 'quickbooks',
      });
  });

  it('offers to try the numbers again when they fail or run late', () => {
    const read = { quickbooks: readAt(4) };
    expect(view({ ...read, failedRunAt: min(7), nowMs: T + 8 * 60_000 })).toMatchObject({
      state: 'failed',
      about: 'numbers',
    });
    // A failure from before the books were read says nothing about these numbers.
    expect(view({ ...read, failedRunAt: min(3), nowMs: T + 5 * 60_000 }).state).toBe('working-out');
    expect(view({ ...read, nowMs: T + 4 * 60_000 + NUMBERS_LATE_MS + 1 }).state).toBe('failed');
    // After "Try again" the clock starts over.
    expect(view({ ...read, askedAt: min(20), nowMs: T + 21 * 60_000 }).state).toBe('working-out');
  });

  it('maps to the saved step', () => {
    expect(
      ['reading', 'working-out', 'done', 'failed', 'reconnect'].map((s) => savedStatusOf(s as never)),
    ).toEqual(['running', 'running', 'done', 'failed', 'failed']);
  });
});
