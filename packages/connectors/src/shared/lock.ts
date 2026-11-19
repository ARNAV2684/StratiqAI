/**
 * A lock by key, so only one worker at a time does a job for a company (stabilization ST5).
 *
 * The QuickBooks token refresh needs it: Intuit rotates the refresh token on every use, so two
 * workers refreshing the same company at once would leave one of them holding a dead token. Inside
 * one process the token manager already shares one refresh; across processes (several job runners)
 * it needs a lock the processes share.
 *
 * `InMemoryLock` serves tests and a single process. The database-backed lock is a small adapter on
 * a Postgres advisory lock (or an Inngest concurrency key on the job) and is wired when the S6/S7
 * jobs exist; it implements this same interface.
 */
export interface KeyedLock {
  /** Runs `job` while holding the lock for `key`; other callers for the same key wait their turn. */
  withLock<T>(key: string, job: () => Promise<T>): Promise<T>;
}

export class InMemoryLock implements KeyedLock {
  private readonly tails = new Map<string, Promise<unknown>>();

  async withLock<T>(key: string, job: () => Promise<T>): Promise<T> {
    const before = this.tails.get(key) ?? Promise.resolve();
    let release!: () => void;
    const mine = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = before.then(() => mine);
    this.tails.set(key, tail);
    try {
      await before.catch(() => undefined);
      return await job();
    } finally {
      release();
      if (this.tails.get(key) === tail) this.tails.delete(key);
    }
  }
}

/** The lock used when none is passed in: shared by everything in this process. */
export const processLock: KeyedLock = new InMemoryLock();
