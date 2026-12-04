// S12.8.1, S12.4.2, S12.2.2 · The memory card as Arnav directed it on 4 Dec 2026: where it came from, the
// sentence it came from, a decision's record, Edit / Forget for those who may change memories, Keep / Edit / No
// for a suggestion, and nothing to press for a viewer.
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { dayLong } from '@stratiq/ui/nova';
import type { MemoryView } from '@/lib/memory/view';
import { MemoryNoteCard, NOT_KNOWN_YET } from './memory-card';

vi.mock('next/navigation', () => ({
  usePathname: () => '/memory',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const v = (over: Partial<MemoryView> = {}): MemoryView => ({
  id: 'm-1',
  kind: 'plan',
  status: 'confirmed',
  body: 'Hire two engineers in Q1',
  topic: 'hiring plan',
  quote: 'We are hiring two engineers in Q1',
  origin: 'you_told_me',
  sourceKind: 'chat',
  conversationId: 'c-1',
  on: '2026-11-12',
  editedOn: null,
  freshness: 'current',
  endedOn: null,
  replaced: false,
  decision: null,
  ...over,
});

const draw = (props: Partial<Parameters<typeof MemoryNoteCard>[0]>) =>
  renderToString(<MemoryNoteCard v={v()} canEdit onChanged={() => {}} {...props} />);

const words = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

const buttons = (html: string) =>
  [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => words(m[1]!).trim());

describe('the memory card', () => {
  it('shows its kind, where it came from, the day and the sentence it came from', () => {
    const text = words(draw({}));
    expect(text).toContain('Plan or goal');
    expect(text).toContain('You told me');
    expect(text).toContain(dayLong('2026-11-12'));
    expect(text).toContain('Hire two engineers in Q1');
    expect(text).toContain('From your words:');
    expect(text).toContain('We are hiring two engineers in Q1');
  });

  it('Edit and Forget for someone who may change memories; nothing to press for a viewer', () => {
    expect(buttons(draw({}))).toEqual(['Edit', 'Forget']);
    expect(buttons(draw({ canEdit: false }))).toEqual([]);
  });

  it('a suggestion: Keep / Edit / No, dated the day Nova found it', () => {
    const html = draw({ suggestion: true, v: v({ status: 'proposed', origin: 'nova_found' }) });
    expect(buttons(html)).toEqual(['Keep', 'Edit', 'No']);
    expect(words(html)).toContain('Nova found');
    expect(words(html)).toContain(`Suggested ${dayLong('2026-11-12')}`);
  });

  it('a decision: the decision, the reason, Nova’s prediction and what happened (S12.8.1)', () => {
    const text = words(
      draw({
        v: v({
          kind: 'decision',
          topic: 'Changed hires',
          body: 'The beta needs support',
          quote: null,
          sourceKind: 'decision',
          decision: { changed: 'hires', prediction: null },
        }),
      }),
    );
    expect(text).toContain('Decision');
    expect(text).toContain('Changed hires');
    expect(text).toContain('Why The beta needs support');
    expect(text).toContain('Nova predicted No prediction was saved with this decision.');
    expect(text).toContain(`What happened ${NOT_KNOWN_YET}`);
    expect(text).toContain('From a what-if you saved in the Decision Lab.');
  });

  it('says when it may be out of date, has ended or was replaced, never quietly', () => {
    expect(words(draw({ v: v({ freshness: 'outdated' }) }))).toContain('Its date has passed');
    expect(words(draw({ v: v({ freshness: 'may_be_out_of_date' }) }))).toContain('May be out of date');
    const ended = words(draw({ v: v({ endedOn: '2026-12-04', freshness: 'outdated' }) }));
    expect(ended).toContain(`No longer true from ${dayLong('2026-12-04')}.`);
    expect(ended).not.toContain('Its date has passed');
    expect(words(draw({ v: v({ replaced: true }) }))).toContain('Replaced by a newer one');
  });

  it('heading level follows the page (E17)', () => {
    expect(draw({ heading: 'h4' })).toMatch(/<h4[^>]*>.*Hire two engineers/);
  });
});
