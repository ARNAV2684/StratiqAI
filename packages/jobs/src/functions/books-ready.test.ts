// S6.2.4 · "Your books are ready": sent once, only when everything is read and worked out, and only when
// nobody was there to see it finish.
import { memorySender } from '@stratiq/email';
import { describe, expect, it, vi } from 'vitest';
import { claimBooksReady, sendBooksReady, supabaseBooksReady, type BooksReadyFacts } from './books-ready';

const NOW = '2026-12-23T10:20:00.000Z';
const at = (minute: number) => `2026-12-23T10:${String(minute).padStart(2, '0')}:00.000Z`;

/** A founder who connected both, closed the page, and whose numbers came in after both were read. */
const left = (over: Partial<BooksReadyFacts> = {}): BooksReadyFacts => ({
  firstSyncStatus: 'running',
  firstLookAt: null,
  quickbooksStatus: 'connected',
  stripeStatus: 'connected',
  firstReadAt: { quickbooks: at(5), stripe: at(8) },
  goodRunAt: at(12),
  ...over,
});

function setup(facts: BooksReadyFacts | null) {
  const markDone = vi.fn(async () => true);
  const sender = memorySender();
  return {
    markDone,
    sender,
    deps: {
      facts: async () => facts,
      markDone,
      company: async () => ({ name: 'Example Robotics', owners: ['sam@example.com'] }),
      sender,
      appUrl: 'https://app.example',
    },
  };
}

describe('is it time for "Your books are ready"?', () => {
  it('yes when everything connected is read, the numbers are in, and nobody has looked', async () => {
    const t = setup(left());
    expect(await claimBooksReady(t.deps, 'co_1', NOW)).toBe(true);
    expect(t.markDone).toHaveBeenCalledWith('co_1', NOW);
  });

  it('yes without Stripe when it was skipped, and after a page that had given up waiting', async () => {
    const skipped = left({ stripeStatus: 'skipped', firstReadAt: { quickbooks: at(5), stripe: null } });
    expect(await claimBooksReady(setup(skipped).deps, 'co_1', NOW)).toBe(true);
    expect(await claimBooksReady(setup(left({ firstSyncStatus: 'failed' })).deps, 'co_1', NOW)).toBe(true);
  });

  it.each([
    ['the page was open and saw it finish', left({ firstSyncStatus: 'done' })],
    ['the first look was seen', left({ firstLookAt: at(13) })],
    ['nothing was started', left({ firstSyncStatus: 'pending' })],
    ['QuickBooks is not connected', left({ quickbooksStatus: 'failed' })],
    ['QuickBooks is still being read', left({ firstReadAt: { quickbooks: null, stripe: at(8) } })],
    ['Stripe is still being read', left({ firstReadAt: { quickbooks: at(5), stripe: null } })],
    ['the Stripe step is not answered yet', left({ stripeStatus: 'pending' })],
    ['the numbers were worked out before Stripe was read', left({ goodRunAt: at(6) })],
    ['there are no numbers yet', left({ goodRunAt: null })],
    ['the company is gone', null],
  ])('no when %s', async (_why, facts) => {
    const t = setup(facts);
    expect(await claimBooksReady(t.deps, 'co_1', NOW)).toBe(false);
    expect(t.markDone).not.toHaveBeenCalled();
  });

  it('no when somebody else marked it done in the same moment', async () => {
    const t = setup(left());
    t.markDone.mockResolvedValue(false);
    expect(await claimBooksReady(t.deps, 'co_1', NOW)).toBe(false);
  });
});

describe('the email itself', () => {
  it('goes to one address, names the company, links to the first look, and carries no figure', async () => {
    const t = setup(left());
    await sendBooksReady(t.deps, 'Example Robotics', 'sam@example.com');
    expect(t.sender.sent).toHaveLength(1);
    const [email] = t.sender.sent;
    expect(email).toMatchObject({
      to: 'sam@example.com',
      subject: 'Your books are ready: Example Robotics on StratiqAI',
      tag: 'books-ready',
    });
    expect(email!.html).toContain('href="https://app.example/onboarding"');
    expect(email!.text).not.toMatch(/\$\d/);
  });

  it('a refused email fails the step, so it is tried again, and the address stays out of the error', async () => {
    const t = setup(left());
    t.sender.send = async () => ({ ok: false, adapter: 'resend', error: 'Resend answered 403' });
    const sending = sendBooksReady(t.deps, 'Example Robotics', 'sam@example.com');
    await expect(sending).rejects.toThrow('Resend answered 403');
    await expect(sending).rejects.not.toThrow('sam@example.com');
  });
});

describe('marking the first read finished', () => {
  function pretend(rows: unknown[]) {
    const calls: unknown[][] = [];
    const q: Record<string, unknown> = {};
    for (const name of ['update', 'eq', 'in', 'is', 'select'])
      q[name] = (...args: unknown[]) => (calls.push([name, ...args]), q);
    q.then = (done: (v: unknown) => unknown) => Promise.resolve(done({ data: rows, error: null }));
    return { calls, db: { from: (t: string) => (calls.push(['from', t]), q) } as never };
  }

  it('changes the row only while it is still unfinished and unseen, and says whether it did', async () => {
    const won = pretend([{ company_id: 'co_1' }]);
    expect(await supabaseBooksReady(won.db, {}).markDone('co_1', NOW)).toBe(true);
    expect(won.calls).toEqual([
      ['from', 'onboarding_progress'],
      ['update', { first_sync_status: 'done', first_sync_finished_at: NOW }],
      ['eq', 'company_id', 'co_1'],
      ['in', 'first_sync_status', ['running', 'failed']],
      ['is', 'first_look_at', null],
      ['select', 'company_id'],
    ]);
    expect(await supabaseBooksReady(pretend([]).db, {}).markDone('co_1', NOW)).toBe(false);
  });
});
