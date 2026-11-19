import { describe, it, expect } from 'vitest';
import { memoryRateLimiter } from './rate-limit';

describe('memoryRateLimiter', () => {
  it('allows up to the limit, then refuses and says how long to wait', async () => {
    let t = 1_000_000;
    const rl = memoryRateLimiter({ limit: 3, windowMs: 60_000, now: () => t });
    expect((await rl.check('ip')).allowed).toBe(true);
    expect((await rl.check('ip')).remaining).toBe(1);
    expect((await rl.check('ip')).allowed).toBe(true);
    t += 10_000;
    const refused = await rl.check('ip');
    expect(refused).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 50 });
  });

  it('opens again once the window has passed', async () => {
    let t = 0;
    const rl = memoryRateLimiter({ limit: 1, windowMs: 1_000, now: () => t });
    expect((await rl.check('a')).allowed).toBe(true);
    expect((await rl.check('a')).allowed).toBe(false);
    t = 1_000;
    expect((await rl.check('a')).allowed).toBe(true);
  });

  it('counts each key on its own', async () => {
    const rl = memoryRateLimiter({ limit: 1, windowMs: 1_000, now: () => 0 });
    expect((await rl.check('a')).allowed).toBe(true);
    expect((await rl.check('b')).allowed).toBe(true);
    expect((await rl.check('a')).allowed).toBe(false);
  });

  it('a refused attempt does not extend the wait', async () => {
    let t = 0;
    const rl = memoryRateLimiter({ limit: 1, windowMs: 1_000, now: () => t });
    await rl.check('a');
    t = 900;
    expect((await rl.check('a')).allowed).toBe(false);
    t = 1_000;
    expect((await rl.check('a')).allowed).toBe(true);
  });

  it('never tracks more keys than its cap', async () => {
    let t = 0;
    const rl = memoryRateLimiter({ limit: 1, windowMs: 1_000, now: () => t, maxKeys: 3 });
    for (const k of ['a', 'b', 'c', 'd', 'e']) await rl.check(k);
    // 'a' was dropped to make room, so it is allowed again inside its window.
    t = 10;
    expect((await rl.check('a')).allowed).toBe(true);
  });
});
