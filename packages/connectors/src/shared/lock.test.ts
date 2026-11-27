import { describe, expect, it } from 'vitest';
import { InMemoryLock } from './lock';

describe('InMemoryLock', () => {
  it('runs jobs for one key one at a time, in order', async () => {
    const lock = new InMemoryLock();
    const log: string[] = [];
    const job = (name: string, ms: number) =>
      lock.withLock('k', async () => {
        log.push(`${name} start`);
        await new Promise((r) => setTimeout(r, ms));
        log.push(`${name} end`);
        return name;
      });
    expect(await Promise.all([job('a', 20), job('b', 1)])).toEqual(['a', 'b']);
    expect(log).toEqual(['a start', 'a end', 'b start', 'b end']);
  });

  it('lets different keys run side by side, and a failed job does not block the next', async () => {
    const lock = new InMemoryLock();
    await expect(lock.withLock('k', async () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    expect(await lock.withLock('k', async () => 'after')).toBe('after');
    const order: string[] = [];
    await Promise.all([
      lock.withLock('x', async () => {
        await new Promise((r) => setTimeout(r, 15));
        order.push('x');
      }),
      lock.withLock('y', async () => {
        order.push('y');
      }),
    ]);
    expect(order).toEqual(['y', 'x']);
  });
});
