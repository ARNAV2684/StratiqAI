// S11.4.5 (chunk J) · The seam "Feedback goes to its own answer" (Arnav, 2 Dec 2026: "You go with all
// recommended options and build"): only the person who asked rates an answer, in their own shown chat; a bad
// body is refused before the database is asked; the practice tour never sends feedback.
import { describe, expect, it } from 'vitest';
import { feedbackTarget } from '@/components/nova/chat/answer-actions';
import { NOTE_MAX, giveFeedback, parseFeedback, type FeedbackDeps } from './feedback';

const ANSWER = '0b9f1c4e-8a3d-4f6b-9c2e-1d7a5b3c9e01';
const SOMEONE_ELSES = '7c2d9e1f-3b4a-4c5d-8e6f-9a0b1c2d3e4f';

function deps(member: FeedbackDeps['member'] = { userId: 'u-1', companyId: 'c-1' }) {
  const saved: Parameters<FeedbackDeps['save']>[0][] = [];
  const asked: string[] = [];
  const d: FeedbackDeps = {
    member,
    async ownsAnswer(companyId, { userId, messageId }) {
      asked.push(messageId);
      return companyId === 'c-1' && userId === 'u-1' && messageId === ANSWER;
    },
    async save(input) {
      saved.push(input);
    },
  };
  return { d, saved, asked };
}

describe('feedback goes to its own answer', () => {
  it('the asker’s thumb and note are saved against that answer', async () => {
    const { d, saved } = deps();
    const r = await giveFeedback(d, { messageId: ANSWER, rating: 'down', note: '  The burn looks off  ' });
    expect(r).toMatchObject({ ok: true, status: 200 });
    expect(saved).toEqual([
      { companyId: 'c-1', userId: 'u-1', messageId: ANSWER, rating: 'down', note: 'The burn looks off' },
    ]);
  });

  it('a second press is saved the same way (the last one counts); an empty note is no note', async () => {
    const { d, saved } = deps();
    await giveFeedback(d, { messageId: ANSWER, rating: 'down' });
    await giveFeedback(d, { messageId: ANSWER, rating: 'up', note: '   ' });
    expect(saved.map((s) => [s.rating, s.note])).toEqual([
      ['down', null],
      ['up', null],
    ]);
  });

  it('someone else’s answer, or one in a deleted chat, is refused and nothing is saved', async () => {
    const { d, saved } = deps();
    const r = await giveFeedback(d, { messageId: SOMEONE_ELSES, rating: 'up' });
    expect(r).toMatchObject({ ok: false, status: 404 });
    expect(saved).toEqual([]);
  });

  it('signed out, or with no company: refused before the database is asked', async () => {
    for (const member of [null, { userId: 'u-1', companyId: null }]) {
      const { d, asked, saved } = deps(member);
      const r = await giveFeedback(d, { messageId: ANSWER, rating: 'up' });
      expect(r.ok).toBe(false);
      expect(r.status).toBe(member ? 403 : 401);
      expect([asked, saved]).toEqual([[], []]);
    }
  });

  it('a bad body is refused before the database is asked', async () => {
    for (const body of [
      null,
      { messageId: 'not-an-id', rating: 'up' },
      { messageId: ANSWER, rating: 'meh' },
      { messageId: ANSWER, rating: 'up', note: 42 },
      { messageId: ANSWER, rating: 'up', note: 'x'.repeat(NOTE_MAX + 1) },
    ]) {
      const { d, asked } = deps();
      const r = await giveFeedback(d, body);
      expect(r).toMatchObject({ ok: false, status: 400 });
      expect(asked).toEqual([]);
    }
    expect(parseFeedback({ messageId: ANSWER, rating: 'up', note: 'x'.repeat(NOTE_MAX) }).ok).toBe(true);
  });

  it('the practice tour, and an answer that wasn’t saved, never send feedback', () => {
    expect(feedbackTarget('practice', ANSWER)).toBeNull();
    expect(feedbackTarget('member', null)).toBeNull();
    expect(feedbackTarget('member', ANSWER)).toBe(ANSWER);
  });
});
