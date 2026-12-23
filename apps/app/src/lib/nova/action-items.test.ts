// What Nova reads for "What needs my attention?": the same list the Alerts page shows, in the same words.
import { practiceRun } from '@stratiq/mock-run';
import type { SavedItem } from '@stratiq/db/action-items';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ readItems: vi.fn<(...a: unknown[]) => Promise<SavedItem[]>>() }));
vi.mock('@stratiq/db/action-items', () => ({ readItems: mocks.readItems }));

const { memberActionItems, practiceActionItems } = await import('./action-items');

const OWN = 'c0000000-0000-4000-8000-00000000000a';
const userDb = { who: 'the person' } as never;

describe("a signed-in company's action items", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readItems.mockResolvedValue([
      {
        id: 'a',
        rule: 'customer_concentration',
        priority: 'medium',
        title: 'A few customers bring in most of your MRR',
        message: 'Acme brings in 40% of your MRR.',
        fix: "It's a risk to watch. Dismiss it with a reason if you know about it.",
        viewTarget: null,
        firstSeenAt: '2026-12-05T06:00:00.000Z',
      },
    ]);
  });

  it('are read as the person, for their own company, and keep the saved words', async () => {
    const items = await memberActionItems(userDb)(OWN, { status: 'open' });
    expect(mocks.readItems).toHaveBeenCalledWith(userDb, OWN, 'open');
    expect(items[0]).toMatchObject({
      id: 'a',
      companyId: OWN,
      priority: 'medium',
      check: 'customer_concentration',
      title: 'A few customers bring in most of your MRR',
      message: 'Acme brings in 40% of your MRR.',
      status: 'open',
      createdAt: '2026-12-05T06:00:00.000Z',
    });
  });

  it("never tell the founder to press a dismiss button that isn't there", async () => {
    const [item] = await memberActionItems(userDb)(OWN, { status: 'open' });
    expect(item?.fix).toBe("It's a risk to watch.");
  });
});

describe("the practice company's action items", () => {
  it('are the tour’s own list, with no made-up dates', async () => {
    const items = await practiceActionItems(OWN, { status: 'open' });
    expect(items).toHaveLength(practiceRun.facts.actions.length);
    expect(items[0]).toMatchObject({
      id: 'churn-nov',
      companyId: OWN,
      priority: 'high',
      title: 'Two customers cancelled on 16 November 2026',
      fix: 'Ask each why they left, before the December 2026 invoices go out.',
      createdAt: null,
    });
    expect(items.find((i) => i.id === 'good-spending')?.priority).toBe('good_news');
  });

  it('has nothing dismissed', async () => {
    expect(await practiceActionItems(OWN, { status: 'dismissed' })).toEqual([]);
  });
});
