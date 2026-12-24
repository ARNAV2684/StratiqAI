// @vitest-environment jsdom
// App review of 23 Dec 2026, item 09 · A what-if that can't be worked out shows no answer: never an older one.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WhatIfView } from '@/lib/what-if/trial';
import { useTrial, type WhatIfInput } from './use-trial';

const whatIf = (people: number): WhatIfInput => ({
  revenueGrowthPpm: null,
  costGrowthPpm: null,
  capFirstYearPpm: null,
  capSecondYearPpm: null,
  hires: [{ people, monthlyCostCents: 1_500_000, startMonth: '2027-03' }],
});
const VIEW = { ok: true, runId: 'run-1' } as unknown as WhatIfView;

const sent = vi.fn();
let answer: () => Promise<unknown>;
beforeEach(() => {
  vi.useFakeTimers();
  sent.mockClear();
  answer = async () => VIEW;
  vi.stubGlobal('fetch', (_url: string, init: { body: string }) => {
    sent(JSON.parse(init.body).whatIf.hires[0].people);
    return answer().then((json) => ({ json: async () => json }));
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const settle = () => act(() => vi.advanceTimersByTimeAsync(200));
const start = (people: number, valid = true) =>
  renderHook(({ people, valid }) => useTrial(whatIf(people), true, valid), {
    initialProps: { people, valid },
  });

describe('useTrial', () => {
  it('keeps the entry each answer is for, while a newer one is worked out', async () => {
    const { result, rerender } = start(2);
    expect(result.current).toMatchObject({ view: null, answeredFor: null, pending: true });
    await settle();
    expect(result.current).toMatchObject({ view: VIEW, answeredFor: whatIf(2), pending: false });
    rerender({ people: 5, valid: true });
    expect(result.current).toMatchObject({ view: VIEW, answeredFor: whatIf(2), pending: true });
    await settle();
    expect(result.current).toMatchObject({ view: VIEW, answeredFor: whatIf(5), pending: false });
  });

  it('sends nothing for an entry with a field problem, and shows no answer', async () => {
    const { result, rerender } = start(2);
    await settle();
    rerender({ people: 500, valid: false });
    expect(result.current).toEqual({ view: null, answeredFor: null, problems: [], pending: false });
    await settle();
    expect(result.current).toEqual({ view: null, answeredFor: null, problems: [], pending: false });
    expect(sent.mock.calls).toEqual([[2]]);
  });

  it('answers again once the entry is good', async () => {
    const { result, rerender } = start(500, false);
    await settle();
    rerender({ people: 5, valid: true });
    await settle();
    expect(result.current).toMatchObject({ view: VIEW, answeredFor: whatIf(5), pending: false });
    expect(sent.mock.calls).toEqual([[5]]);
  });

  it('an answer that comes back after the entry went wrong is never shown', async () => {
    let late: (view: unknown) => void = () => {};
    answer = () => new Promise((resolve) => (late = resolve));
    const { result, rerender } = start(2);
    await settle();
    rerender({ people: 500, valid: false });
    await act(async () => late(VIEW));
    expect(result.current.view).toBeNull();
  });

  it.each([
    ['refuses it', async () => ({ ok: false, problems: ['Too many people.'] }), 'Too many people.'],
    [
      'can’t be reached',
      () => Promise.reject(new Error('offline')),
      'That what-if couldn’t be worked out just now. Try again.',
    ],
  ])('clears the answer when the server %s', async (_, refusal, words) => {
    const { result, rerender } = start(2);
    await settle();
    answer = refusal;
    rerender({ people: 5, valid: true });
    await settle();
    expect(result.current).toEqual({ view: null, answeredFor: null, problems: [words], pending: false });
    // The reason belongs to that entry only.
    answer = async () => VIEW;
    rerender({ people: 6, valid: true });
    expect(result.current).toMatchObject({ view: null, problems: [], pending: true });
  });
});
