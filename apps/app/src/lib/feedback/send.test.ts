import { describe, expect, it } from 'vitest';
import { memorySender } from '@stratiq/email';
import { memoryRateLimiter } from '@/lib/rate-limit';
import { FEEDBACK_MAX, sendFeedback } from './send';

const from = { userId: 'u1', email: 'ada@example.com', name: 'Ada', company: 'Sandbox Co' };
const deps = (limit = 10) => ({
  email: memorySender(),
  teamInbox: 'team@example.com',
  limiter: memoryRateLimiter({ limit, windowMs: 60_000 }),
});

describe('sendFeedback', () => {
  it('emails the team inbox with the page path only', async () => {
    const d = deps();
    const r = await sendFeedback({ message: '  The chart is great  ', page: '/spending?range=3m' }, from, d);
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(d.email.sent).toHaveLength(1);
    const m = d.email.sent[0]!;
    expect(m.to).toBe('team@example.com');
    expect(m.replyTo).toBe('ada@example.com');
    expect(m.subject).toBe('Feedback from Sandbox Co');
    expect(m.text).toContain('The chart is great\n');
    expect(m.text).toContain('Page: /spending');
    expect(m.text).not.toContain('range=3m');
  });

  it('refuses an empty or too long note', async () => {
    expect((await sendFeedback({ message: '   ' }, from, deps())).status).toBe(400);
    expect((await sendFeedback({ message: 'x'.repeat(FEEDBACK_MAX + 1) }, from, deps())).status).toBe(400);
  });

  it('escapes the note in the email body', async () => {
    const d = deps();
    await sendFeedback({ message: '<b>hi</b>', page: '/command' }, from, d);
    expect(d.email.sent[0]!.html).toContain('&lt;b&gt;hi&lt;/b&gt;');
  });

  it('stops a flood from one person', async () => {
    const d = deps(1);
    expect((await sendFeedback({ message: 'one' }, from, d)).status).toBe(200);
    expect((await sendFeedback({ message: 'two' }, from, d)).status).toBe(429);
  });
});
