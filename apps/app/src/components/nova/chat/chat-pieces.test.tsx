/** S11.4.1 · The chat's small rules: what a real answer card shows, and what the tour sends with a follow-up. */
import { describe, expect, it } from 'vitest';
import { answersOnTheTour } from '@/lib/nova/testing/tour-answers';
import { practiceHistory, type ChatLine } from './chat-provider';
import { shownOffers } from './nova-answer-card';

describe('the answer card', () => {
  it('shows the accountant’s note to copy, never "Send to my accountant" (Arnav, 2 Dec 2026: "No button for now", then "Show the note, copy only")', async () => {
    const [[, a]] = await answersOnTheTour(['Can you file our taxes?']);
    expect(a!.offers?.some((o) => o.kind === 'send_to_accountant')).toBe(true);
    const shown = shownOffers(a!);
    expect(shown.map((o) => o.title)).toEqual(['A note for your accountant']);
    expect(shown.map((o) => o.title)).not.toContain('Send to my accountant');
  });
});

const line = (role: ChatLine['role'], text: string, extra: Partial<ChatLine> = {}): ChatLine => ({
  key: text,
  role,
  text,
  answer: null,
  ...extra,
});

describe('the tour’s earlier turns', () => {
  it('sends answered lines only, the newest twelve, each capped', () => {
    const lines = [
      ...Array.from({ length: 14 }, (_, i) => line(i % 2 ? 'assistant' : 'user', `turn ${i}`)),
      line('assistant', 'x'.repeat(5000)),
      line('user', 'Nova failed here'),
      line('assistant', '', { error: 'Nova couldn’t finish that answer.' }),
      line('assistant', 'half an answ', { pending: true }),
    ];
    const sent = practiceHistory(lines);
    expect(sent).toHaveLength(12);
    expect(sent.at(-1)).toEqual({ role: 'user', text: 'Nova failed here' });
    expect(sent.at(-2)!.text).toHaveLength(4000);
    expect(sent[0]).toEqual({ role: 'user', text: 'turn 4' });
  });
});
