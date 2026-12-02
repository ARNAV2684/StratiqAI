// S11.3.4, S11.4.5 (chunk J) · The admin console's "Nova review" at the seam "Blocked drafts are logged, their
// words only under break-glass" (Arnav, 2 Dec 2026: "You go with all recommended options and build"). Which
// rows and words reach the page is the database's (pgTAP 0021); this proves the page shows no words unless
// they were read under an open break-glass.
import { renderToString } from 'react-dom/server';
import type { BlockedSummary, CheckerFailureRow, FeedbackRow, FeedbackSummary } from '@stratiq/db';
import { describe, expect, it } from 'vitest';
import { ReviewView, WORDS_CLOSED } from './review-view';

const ACME = 'c0000000-0000-4000-8000-00000000000a';

const blocked = (wordsOpen: boolean): BlockedSummary => ({
  id: 'f2',
  companyId: ACME,
  companyName: 'Acme',
  at: '2026-12-02T10:00:00Z',
  attempt: 2,
  failedCount: 2,
  model: 'claude-sonnet-5-5',
  promptVersion: 'nova.v3',
  wordsOpen,
});
const thumb = (wordsOpen: boolean): FeedbackSummary => ({
  id: 'f1',
  companyId: ACME,
  companyName: 'Acme',
  at: '2026-12-02T10:01:00Z',
  rating: 'down',
  hasNote: true,
  wordsOpen,
});
const words = new Map<string, CheckerFailureRow>([
  [
    'f2',
    {
      id: 'f2',
      company_id: ACME,
      conversation_id: 'd1',
      question: 'How long is my runway?',
      draft: 'Cash runs out in March 2031.',
      failures: [{ text: 'March 2031', kind: 'date', index: 17, reason: 'no fact says it' }],
      failed_count: 1,
      attempt: 2,
      model: 'claude-sonnet-5-5',
      prompt_version: 'nova.v3',
      created_at: '2026-12-02T10:00:00Z',
    },
  ],
]);
const notes = new Map<string, FeedbackRow>([
  [
    'f1',
    {
      id: 'f1',
      company_id: ACME,
      message_id: 'e2',
      user_id: 'u1',
      rating: 'down',
      note: 'The runway looks too long',
      created_at: '2026-12-02T10:01:00Z',
      updated_at: '2026-12-02T10:01:00Z',
    },
  ],
]);

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, '’')
    .replace(/\s+/g, ' ');

describe('Nova review', () => {
  it('without break-glass: when, which company and the summary; no question, draft, numbers or note', () => {
    // Even if words were handed to it, a row whose words aren't open never shows them.
    const html = text(
      renderToString(
        <ReviewView
          blocked={[blocked(false)]}
          feedback={[thumb(false)]}
          blockedWords={words}
          notes={notes}
        />,
      ),
    );
    expect(html).toContain('Acme');
    expect(html).toContain('The rewrite too');
    expect(html).toContain('Didn’t help');
    expect(html).toContain(WORDS_CLOSED);
    for (const w of ['How long is my runway?', 'March 2031', 'The runway looks too long'])
      expect(html).not.toContain(w);
  });

  it('under an open break-glass: the question, the draft, the numbers that failed and the note', () => {
    const html = text(
      renderToString(
        <ReviewView blocked={[blocked(true)]} feedback={[thumb(true)]} blockedWords={words} notes={notes} />,
      ),
    );
    for (const w of [
      'How long is my runway?',
      'Cash runs out in March 2031.',
      'Failed: March 2031 (no fact says it)',
    ])
      expect(html).toContain(w);
    expect(html).toContain('The runway looks too long');
    expect(html).not.toContain(WORDS_CLOSED);
  });

  it('says so when there is nothing yet', () => {
    const html = renderToString(
      <ReviewView blocked={[]} feedback={[]} blockedWords={new Map()} notes={new Map()} />,
    );
    expect(html).toContain('No blocked drafts yet.');
    expect(html).toContain('No feedback yet.');
  });
});
