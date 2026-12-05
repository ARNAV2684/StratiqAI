// Fix (5 Dec 2026) · Arnav, 5 Dec 2026 (multiple choice): "Two wordings (Recommended)". In a chat, the first
// answer after newer numbers were saved says "Your numbers were refreshed since this chat began"; "Ask about
// this" keeps its own note, drawn exactly as before.
import { renderToString } from 'react-dom/server';
import { practiceRun } from '@stratiq/mock-run';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import type { NovaAnswer } from '@/lib/nova/chat-types';
import { answersOnTheTour } from '@/lib/nova/testing/tour-answers';
import { CHAT_REFRESHED_NOTE, NovaAnswerCard, REFRESHED_NOTE } from './nova-answer-card';

vi.mock('next/navigation', () => ({
  usePathname: () => '/design/app/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const draw = (a: NovaAnswer, notes: { refreshed?: boolean; newerSinceChat?: boolean } = {}) =>
  renderToString(
    <RunProvider run={practiceRun}>
      <NovaAnswerCard a={a} onFollowup={() => {}} {...notes} />
    </RunProvider>,
  );

const words = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

let runway: NovaAnswer;
beforeAll(async () => {
  [[, runway]] = (await answersOnTheTour(['How long will our money last?'])) as [[string, NovaAnswer]];
}, 60_000);

describe('the "refreshed" notes (Arnav, 5 Dec 2026: "Two wordings")', () => {
  it('the chat’s note, in his words', () => {
    expect(CHAT_REFRESHED_NOTE).toBe(
      'Your numbers were refreshed since this chat began, so this answer uses the newer ones.',
    );
    const html = words(draw(runway, { newerSinceChat: true }));
    expect(html).toContain(CHAT_REFRESHED_NOTE);
    expect(html).not.toContain(REFRESHED_NOTE);
  });

  it('"Ask about this" keeps its words, drawn exactly as before, even when both apply', () => {
    expect(REFRESHED_NOTE).toBe(
      'Your numbers were refreshed after this page opened, so this answer uses the newer ones.',
    );
    const page = draw(runway, { refreshed: true });
    expect(draw(runway, { refreshed: true, newerSinceChat: true })).toBe(page);
    expect(draw(runway, { refreshed: true, newerSinceChat: false })).toBe(page);
    expect(words(page)).not.toContain(CHAT_REFRESHED_NOTE);
  });

  it('an answer with neither says nothing, as before', () => {
    expect(draw(runway, { newerSinceChat: false })).toBe(draw(runway));
    expect(words(draw(runway))).not.toContain('were refreshed');
  });
});
