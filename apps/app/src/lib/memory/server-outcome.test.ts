// S12.8.2 · Decision memories get "What happened" from the outcomes read: the newest closed month, or "too early";
// a failed read leaves it unknown and never fails the page; no decision memory, no read.
import { describe, expect, it, vi } from 'vitest';
import type { Memory } from '@stratiq/db/memories';

vi.mock('@/lib/auth/session', () => ({ getSession: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));

const { viewsOf } = await import('./server');

const OWN = 'c0000000-0000-4000-8000-00000000000a';

const memory = (over: Partial<Memory> = {}): Memory => ({
  id: 'b0000000-0000-4000-8000-000000000001',
  kind: 'decision',
  status: 'confirmed',
  body: 'The beta needs support',
  topic: 'Changed hires',
  stated: null,
  source: { kind: 'decision', conversationId: null, messageId: null, quote: null, eventId: 'd1' },
  author: { kind: 'system', userId: null },
  chatUserId: null,
  confidence: null,
  validFrom: null,
  validTo: null,
  replacedById: null,
  hasFingerprint: false,
  createdAt: '2026-05-03T10:00:00Z',
  confirmedAt: '2026-05-03T10:00:00Z',
  editedAt: null,
  forgottenAt: null,
  ...over,
});

const event = { id: 'd1', changes: ['hires'], prediction: null };
const decisions = (outcomes?: (companyId: string) => Promise<{ outcomes: never[] | object[] }>) => ({
  decisionEvents: vi.fn(async () => ({ events: [event], next: null })),
  ...(outcomes ? { outcomes: vi.fn(outcomes) } : {}),
});
const CHECK = { month: '2026-10', predictedCents: 10, actualCents: 9, close: true };

describe('viewsOf with outcomes (S12.8.2)', () => {
  it('a decision memory gets its newest closed month', async () => {
    const d = decisions(async () => ({
      outcomes: [
        { decisionEventId: 'd1', laterRun: { id: 'r' }, checks: [{ ...CHECK, month: '2026-09' }, CHECK] },
      ],
    }));
    const [v] = await viewsOf([memory()], {
      companyId: OWN,
      decisions: d as never,
      now: new Date('2026-12-04'),
    });
    expect(v!.decision).toMatchObject({ outcome: CHECK, tooEarly: false });
    expect(d.outcomes).toHaveBeenCalledWith(OWN);
  });

  it('too early when none has closed; unknown when the decision has no outcome', async () => {
    const early = decisions(async () => ({
      outcomes: [{ decisionEventId: 'd1', laterRun: null, checks: [] }],
    }));
    const [a] = await viewsOf([memory()], { companyId: OWN, decisions: early as never, now: new Date() });
    expect(a!.decision).toMatchObject({ outcome: null, tooEarly: true });
    const none = decisions(async () => ({ outcomes: [] }));
    const [b] = await viewsOf([memory()], { companyId: OWN, decisions: none as never, now: new Date() });
    expect(b!.decision).not.toHaveProperty('outcome');
  });

  it('a failed outcomes read leaves it unknown, never a failed page', async () => {
    const d = decisions(async () => {
      throw new Error('predictions failed (57014): the read failed');
    });
    const [v] = await viewsOf([memory()], { companyId: OWN, decisions: d as never, now: new Date() });
    expect(v!.decision).toEqual({ changed: expect.any(String), prediction: null });
  });

  it('no decision memory, no outcomes read', async () => {
    const d = decisions(async () => ({ outcomes: [] }));
    await viewsOf([memory({ kind: 'plan', source: { ...memory().source, kind: 'chat', eventId: null } })], {
      companyId: OWN,
      decisions: d as never,
      now: new Date(),
    });
    expect(d.outcomes).not.toHaveBeenCalled();
  });
});
