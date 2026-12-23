/** Security sprint SEC3.D · A sign-in ends after an hour without activity, and after 12 hours whatever happens. */
import { describe, expect, it, vi } from 'vitest';
import { activityWatch, IDLE_MS, MARK_EVERY_MS, MAX_MS, sessionEnded } from './session-limits';

const MIN = 60_000;
const now = Date.UTC(2026, 11, 23, 18, 0, 0);
const at = (msAgo: number, method = 'password') => ({ method, timestamp: Math.floor((now - msAgo) / 1000) });
const ended = (amr: unknown, seen?: string) => sessionEnded({ amr }, seen, now);

describe('when a sign-in is over', () => {
  it('lasts an hour after signing in, with nothing else known', () => {
    expect(ended([at(59 * MIN)])).toBe(false);
    expect(ended([at(62 * MIN)])).toBe(true);
  });

  it('goes on while the person is active', () => {
    expect(ended([at(5 * 60 * MIN)], String(now - 30 * MIN))).toBe(false);
    expect(ended([at(5 * 60 * MIN)], String(now - 62 * MIN))).toBe(true);
  });

  it('a new sign-in is not ended by an old mark left in the browser', () => {
    expect(ended([at(MIN)], String(now - 9 * 60 * MIN))).toBe(false);
  });

  it('ends after 12 hours however active they are, counted from the password, not the code', () => {
    const active = String(now - MIN);
    expect(ended([at(MAX_MS - MIN)], active)).toBe(false);
    expect(ended([at(MAX_MS + MIN)], active)).toBe(true);
    expect(ended([at(MIN, 'totp'), at(MAX_MS + MIN)], active)).toBe(true);
  });

  it.each([['soon'], [''], [String(now + 5 * 60 * MIN)], ['-1'], ['1e99']])(
    'a mark that can’t be right (%s) counts for nothing',
    (seen) => {
      expect(ended([at(2 * 60 * MIN)], seen)).toBe(true);
    },
  );

  it.each([[undefined], [[]], [['password']], [[{ method: 'password' }]]])(
    'a token that doesn’t say when it began (%j) is over',
    (amr) => {
      expect(ended(amr, String(now))).toBe(true);
    },
  );
});

describe('an open page watching for activity', () => {
  const start = () => {
    let shared: number | null = null;
    const mark = vi.fn();
    const leave = vi.fn();
    const store = { read: () => shared, write: (t: number) => void (shared = t) };
    const tab = () => activityWatch({ store, mark, leave });
    return { tab, mark, leave };
  };

  it('tells the server at once, then at most once a minute', () => {
    const { tab, mark } = start();
    const watch = tab();
    watch.active(now);
    watch.active(now + 1000);
    watch.active(now + MARK_EVERY_MS - 1);
    expect(mark).toHaveBeenCalledTimes(1);
    watch.active(now + MARK_EVERY_MS);
    expect(mark).toHaveBeenCalledTimes(2);
  });

  it('leaves after an hour without activity, once', () => {
    const { tab, leave } = start();
    const watch = tab();
    watch.active(now);
    watch.check(now + IDLE_MS - 1);
    expect(leave).not.toHaveBeenCalled();
    watch.check(now + IDLE_MS);
    watch.check(now + IDLE_MS + MIN);
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('a laptop woken after hours leaves, even if the first thing it sees is the mouse', () => {
    const { tab, mark, leave } = start();
    const watch = tab();
    watch.active(now);
    watch.active(now + 3 * IDLE_MS);
    expect(leave).toHaveBeenCalledTimes(1);
    expect(mark).toHaveBeenCalledTimes(1);
  });

  it('a quiet tab stays while the person works in another', () => {
    const { tab, leave } = start();
    const quiet = tab();
    const busy = tab();
    quiet.active(now);
    busy.active(now + 50 * MIN);
    quiet.check(now + 70 * MIN);
    expect(leave).not.toHaveBeenCalled();
    quiet.check(now + 110 * MIN);
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('opening a page starts afresh: the server has just let it in', () => {
    const { tab, leave } = start();
    tab().active(now);
    const later = tab();
    later.opened(now + 3 * IDLE_MS);
    later.check(now + 3 * IDLE_MS + MIN);
    expect(leave).not.toHaveBeenCalled();
  });
});
