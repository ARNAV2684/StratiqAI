import { describe, expect, it } from 'vitest';
import { requestQuickBooksRefresh } from './refresh';

const NOW = Date.parse('2026-11-29T10:00:00Z');

function deps(over: { connected?: boolean; refreshesMs?: number[]; running?: boolean } = {}) {
  const started: number[] = [];
  return {
    started,
    deps: {
      nowMs: NOW,
      connected: async () => over.connected ?? true,
      recent: async () => ({ refreshesMs: over.refreshesMs ?? [], running: over.running ?? false }),
      start: async () => {
        started.push(NOW);
      },
    },
  };
}

describe('"Refresh now" for QuickBooks (S7.3.4)', () => {
  it('starts a sync when connected and nothing is running', async () => {
    const d = deps();
    expect((await requestQuickBooksRefresh(d.deps)).status).toBe(202);
    expect(d.started).toHaveLength(1);
  });

  it('asks to connect first', async () => {
    const d = deps({ connected: false });
    expect(await requestQuickBooksRefresh(d.deps)).toMatchObject({
      status: 409,
      body: { message: 'Connect QuickBooks first.' },
    });
    expect(d.started).toHaveLength(0);
  });

  it('too soon after the last one, or while one runs: nothing starts', async () => {
    for (const d of [deps({ refreshesMs: [NOW - 60_000] }), deps({ running: true })]) {
      expect((await requestQuickBooksRefresh(d.deps)).status).toBe(429);
      expect(d.started).toHaveLength(0);
    }
  });
});
