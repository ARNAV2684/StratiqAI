// S11.8.5 (chunk H) · Nova's answer card, every part as Arnav directed it on 2 Dec 2026 (multiple choice, each
// shown running on the practice tour first). The seams he chose: "Every part draws, all hidden" (the hidden
// half is in numbers-hidden.test.tsx) and "Older answers show their date".
import { renderToString } from 'react-dom/server';
import { practiceRun } from '@stratiq/mock-run';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DrillProvider } from '@/components/nova/drill/drill';
import { RunProvider } from '@/components/nova/run-context';
import type { NovaAnswer } from '@/lib/nova/chat-types';
import { answersOnTheTour } from '@/lib/nova/testing/tour-answers';
import { AnswerActions, COPY_REFUSED, answerCopyText, copyAnswer } from './answer-actions';
import { NovaAnswerCard, REFRESHED_NOTE } from './nova-answer-card';

vi.mock('next/navigation', () => ({
  usePathname: () => '/design/app/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const draw = (a: NovaAnswer, currentAsOf: string | null = null) =>
  renderToString(
    <RunProvider run={practiceRun}>
      <NovaAnswerCard a={a} onFollowup={() => {}} currentAsOf={currentAsOf} />
    </RunProvider>,
  );

/** The page's words in reading order, tags gone. */
const words = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

let runway: NovaAnswer;
let hire: NovaAnswer;
let pay: NovaAnswer;
beforeAll(async () => {
  const got = await answersOnTheTour([
    'How long will our money last?',
    'Can we afford to hire?',
    'Pay the Northgate Contracting invoice',
  ]);
  [runway, hire, pay] = got.map(([, a]) => a) as [NovaAnswer, NovaAnswer, NovaAnswer];
}, 60_000);

describe('the answer card (Arnav, 2 Dec 2026)', () => {
  it('"Fold into one line": the steps sit behind "How Nova got this · N steps", closed, and the answer comes first', () => {
    const html = draw(runway);
    expect(runway.steps.length).toBeGreaterThan(1);
    expect(html).toMatch(/<details(?![^>]*\bopen\b)/);
    expect(words(html)).toContain(`How Nova got this · ${runway.steps.length} steps`);
    // Every step is still there, inside the fold.
    const fold = /<details[\s\S]*?<\/details>/.exec(html)![0];
    for (const s of runway.steps) expect(words(fold)).toContain(s.split(' ').slice(0, 3).join(' '));
  });

  it('"Plain words, then the term": a capital letter, the term on its own line under it', () => {
    const t = runway.tiles.find((x) => x.term && x.term !== x.label)!;
    const html = draw(runway);
    const plain = t.label.charAt(0).toUpperCase() + t.label.slice(1);
    expect(words(html)).toContain(plain);
    expect(html).not.toContain(` · ${t.term}`);
    expect(html).toMatch(new RegExp(`<span[^>]*block[^>]*>${t.term}</span>`));
  });

  it('"Beside the chip, at the top": "how sure" and its reason read before the answer', () => {
    const html = words(draw(runway));
    const reason = runway.howSure!.reasons[0]!;
    const chip = html.indexOf('confidence');
    expect(chip).toBeGreaterThan(-1);
    expect(html.indexOf(reason)).toBeGreaterThan(chip);
    expect(html.indexOf(reason)).toBeLessThan(html.indexOf(runway.text.split('.')[0]!));
  });

  it('"Once, large, over the buttons": the follow-up question shows once; screen readers still hear it', () => {
    expect(hire.kind).toBe('clarify');
    const html = draw(hire);
    expect(html).toMatch(/<legend class="sr-only">/);
    const visible = words(html.replace(/<legend class="sr-only">[\s\S]*?<\/legend>/, ''));
    expect(visible.split(hire.clarify!.question).length - 1).toBe(1);
    for (const o of hire.clarify!.options) expect(visible).toContain(o);
  });

  it('"Show the note, copy only": the draft and the accountant’s note, each with Copy, and no send button', () => {
    const html = draw(pay);
    const text = words(html);
    expect(text).toContain('A draft you can send');
    expect(text).toContain('A note for your accountant');
    expect(text).not.toContain('Send to my accountant');
    expect(text.split('Copy').length - 1).toBe(2);
  });

  // S11.4.2 (chunk I) · Arnav, 2 Dec 2026: "Turn that line into a chip".
  it('the evidence line is a chip that opens the rows behind the headline figure', () => {
    const inDrawer = renderToString(
      <RunProvider run={practiceRun}>
        <DrillProvider>
          <NovaAnswerCard a={runway} onFollowup={() => {}} />
        </DrillProvider>
      </RunProvider>,
    );
    const chip = /<button[^>]*data-slot="evidence-chip"[^>]*>([\s\S]*?)<\/button>/.exec(inDrawer);
    expect(chip).not.toBeNull();
    const head = runway.tiles.find((t) => t.factId === runway.evidence!.factId)!;
    expect(words(chip![1]!)).toContain('Built from');
    expect(words(chip![1]!)).toContain(`see the rows behind ${head.label}, ${head.when}`);
    // Where no drawer can open (a page without one), the line stays plain text.
    expect(draw(runway)).not.toContain('evidence-chip');
    expect(words(draw(runway))).toContain(runway.evidence!.text);
  });

  // S11.4.3 (chunk I) · Arnav, 2 Dec 2026: "Answer that number, say if it changed".
  it('an "Ask about this" answer from numbers saved after the page opened says so', () => {
    const html = renderToString(
      <RunProvider run={practiceRun}>
        <NovaAnswerCard a={runway} onFollowup={() => {}} refreshed />
      </RunProvider>,
    );
    expect(words(html)).toContain(REFRESHED_NOTE);
    expect(words(draw(runway))).not.toContain(REFRESHED_NOTE);
  });

  // S11.4.5 (chunk J) · Arnav, 2 Dec 2026: "You go with all recommended options and build".
  it('the foot of each answer: thumbs up, thumbs down and "Copy answer"; an unsaved answer can only be copied', () => {
    const row = (mode: 'member' | 'practice', messageId: string | null) =>
      words(
        renderToString(
          <RunProvider run={practiceRun}>
            <NovaAnswerCard
              a={runway}
              onFollowup={() => {}}
              actions={<AnswerActions a={runway} mode={mode} messageId={messageId} />}
            />
          </RunProvider>,
        ),
      );
    const saved = renderToString(
      <RunProvider run={practiceRun}>
        <AnswerActions
          a={runway}
          mode="member"
          messageId="0b9f1c4e-8a3d-4f6b-9c2e-1d7a5b3c9e01"
          initial="down"
        />
      </RunProvider>,
    );
    expect(saved).toMatch(/aria-label="This helped" aria-pressed="false"/);
    expect(saved).toMatch(/aria-label="This didn’t help" aria-pressed="true"/);
    // The practice tour shows the whole row; nothing it does is saved.
    expect(row('practice', null)).toContain('Copy answer');
    expect(
      renderToString(
        <RunProvider run={practiceRun}>
          <AnswerActions a={runway} mode="practice" messageId={null} />
        </RunProvider>,
      ),
    ).toContain('This helped');
    const unsaved = renderToString(
      <RunProvider run={practiceRun}>
        <AnswerActions a={runway} mode="member" messageId={null} />
      </RunProvider>,
    );
    expect(unsaved).toContain('Copy answer');
    expect(unsaved).not.toContain('This helped');
  });

  it('"Copy answer" copies Nova’s checked words, the evidence line and the day the numbers reach', () => {
    const text = answerCopyText(runway);
    expect(text.startsWith(runway.text.trim())).toBe(true);
    expect(text).toContain(runway.evidence!.text);
    expect(text.endsWith('Numbers as of Thu, 19 Nov 2026.')).toBe(true);
  });

  // Found in the "Test it yourself" run (2 Dec): a browser that refuses the clipboard still said "Answer copied.".
  it('"Answer copied." only once it is on the clipboard; a refused copy says how to copy it instead', async () => {
    const said: [string, string][] = [];
    const toast = (m: string, tone: string) => said.push([m, tone]);
    const written: string[] = [];
    await copyAnswer(runway, async (t) => void written.push(t), toast);
    expect(written).toEqual([answerCopyText(runway)]);
    expect(said).toEqual([['Answer copied.', 'arc']]);

    said.length = 0;
    await copyAnswer(runway, () => Promise.reject(new Error('NotAllowedError')), toast);
    expect(said).toEqual([[COPY_REFUSED, 'warn']]);
    await copyAnswer(runway, undefined, toast);
    expect(said.at(-1)).toEqual([COPY_REFUSED, 'warn']);
  });

  it('"Older answers show their date": an answer from older numbers says so; today’s doesn’t', () => {
    expect(runway.dataAsOf).toBe('2026-11-19');
    expect(words(draw(runway, '2026-11-26'))).toContain('From numbers as of Thu, 19 Nov 2026');
    expect(words(draw(runway, '2026-11-19'))).not.toContain('From numbers as of');
    expect(words(draw(runway, null))).not.toContain('From numbers as of');
  });

  it('S12.4.3: an answer Nova gave memories gets the chips’ place; one without draws exactly as before', () => {
    const plain = draw(runway);
    expect(runway.recalled).toBeUndefined();
    expect(draw({ ...runway, recalled: [] })).toBe(plain);
    const withMemory = draw({
      ...runway,
      recalled: [{ memoryId: 'b0000000-0000-4000-8000-000000000001', freshness: 'current' }],
    });
    expect(withMemory).not.toBe(plain);
    // The chips read their memories' words by id once the answer shows: nothing of a memory is on the answer.
    expect(withMemory).not.toContain('b0000000-0000-4000-8000-000000000001');
  });
});
