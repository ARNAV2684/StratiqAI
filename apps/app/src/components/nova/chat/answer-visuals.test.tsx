// Fix (Arnav, 5 Dec 2026: "it should be in columns or in visualizations"): each tour answer draws its picture
// on the card, with the figures in `.num` so Hide numbers covers them.
import { renderToString } from 'react-dom/server';
import { practiceRun } from '@stratiq/mock-run';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import type { NovaAnswer } from '@/lib/nova/chat-types';
import { answersOnTheTour } from '@/lib/nova/testing/tour-answers';
import { NovaAnswerCard } from './nova-answer-card';

vi.mock('next/navigation', () => ({
  usePathname: () => '/design/app/ask',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const draw = (a: NovaAnswer) =>
  renderToString(
    <RunProvider run={practiceRun}>
      <NovaAnswerCard a={a} onFollowup={() => {}} />
    </RunProvider>,
  );

const QUESTIONS = [
  'How long will our money last?',
  'How has our net cash burn changed month by month?',
  'Why did our gross burn go up?',
  'Who are our biggest customers by MRR?',
  'Compare our scenarios side by side',
] as const;

let got: NovaAnswer[];
beforeAll(async () => {
  got = (await answersOnTheTour([...QUESTIONS])).map(([, a]) => a);
});

describe('the six test questions each draw a picture', () => {
  it('the runway: both runways as bars', () => {
    const html = draw(got[0]!);
    expect(html).toContain('How long the money lasts');
    expect(html).toContain('data-slot="compare-row"');
  });

  it('month by month: a chart with the latest month under it', () => {
    const html = draw(got[1]!);
    expect(html).toContain('month by month');
    expect(html).toContain('Latest:');
  });

  it('what moved it: a bar per mover, with up or down', () => {
    const html = draw(got[2]!);
    expect(html).toContain('What moved Gross Burn');
    expect(html.match(/data-slot="bar-row"/g)?.length ?? 0).toBeGreaterThan(1);
  });

  it('the biggest customers: a bar each', () => {
    const html = draw(got[3]!);
    expect(html).toContain('What makes up MRR');
    expect(html).toContain('Forge Mobility');
  });

  it('the scenarios: Base, Best and Worst side by side', () => {
    const html = draw(got[4]!);
    expect(html.match(/data-slot="scenario-row"/g)?.length).toBe(3);
  });

  it('a hire: the runway with and without it', () => {
    // The tour's test helper can't try a hire (the chat route wires the trial), so the picture is given here,
    // as the route sent it on the practice tour (5 Dec 2026).
    const html = draw({
      ...got[0]!,
      visuals: [
        {
          kind: 'compare',
          title: 'Your runway with and without the hire',
          rows: [
            {
              label: 'Without the hire (Base)',
              outcome: 'Runs out in November 2027',
              months: '13 months',
              monthsValue: 13,
            },
            {
              label: 'With the hire',
              outcome: 'Runs out in August 2027',
              months: '10 months',
              monthsValue: 10,
            },
          ],
        },
      ],
    });
    expect(html).toContain('August 2027');
    expect(html).toContain('Your runway with and without the hire');
    expect(html).toContain('With the hire');
  });
});
