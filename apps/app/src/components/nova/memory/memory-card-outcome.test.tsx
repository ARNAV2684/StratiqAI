// S12.8.1, S12.8.2 · A decision memory's "What happened" (chunk E): the newest month closed since the save, in
// fixed words from saved numbers; "too early" before one closes; "not known yet" when nothing is known.
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { TOO_EARLY_WORDS } from '@/lib/memory/track-record';
import type { MemoryView } from '@/lib/memory/view';
import { MemoryNoteCard, NOT_KNOWN_YET } from './memory-card';

vi.mock('next/navigation', () => ({
  usePathname: () => '/memory',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const decision = (record: MemoryView['decision']): MemoryView => ({
  id: 'm-1',
  kind: 'decision',
  status: 'confirmed',
  body: 'The beta needs support',
  topic: 'Changed hires',
  quote: null,
  origin: 'you_told_me',
  sourceKind: 'decision',
  conversationId: null,
  on: '2026-05-03',
  editedOn: null,
  freshness: 'current',
  endedOn: null,
  replaced: false,
  decision: record,
});

const words = (v: MemoryView) =>
  renderToString(<MemoryNoteCard v={v} canEdit onChanged={() => {}} />)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;”])/g, '$1');

describe('a decision’s "What happened" (S12.8.2)', () => {
  it('the newest month closed since the save', () => {
    const text = words(
      decision({
        changed: 'hires',
        prediction: null,
        outcome: {
          month: '2026-10',
          predictedCents: 41_250_000_00,
          actualCents: 40_100_000_00,
          close: false,
        },
        tooEarly: false,
      }),
    );
    expect(text).toContain(
      'What happened Nova said $41,250,000 at the end of October 2026; the bank held $40,100,000, below Nova’s call.',
    );
  });

  it('too early before a month closes; not known when nothing is', () => {
    expect(words(decision({ changed: 'hires', prediction: null, outcome: null, tooEarly: true }))).toContain(
      `What happened ${TOO_EARLY_WORDS}`,
    );
    expect(words(decision({ changed: 'hires', prediction: null }))).toContain(
      `What happened ${NOT_KNOWN_YET}`,
    );
  });
});
