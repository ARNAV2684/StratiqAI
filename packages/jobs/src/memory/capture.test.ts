// S12.2.1 · The free stand-in's reading: statement sentences about the business are suggested, as written;
// questions, requests and small talk are not.
import { describe, expect, it } from 'vitest';
import { CAPTURE_MAX, captureKindFor, captureOverlap, sentencesOf, standInCapture } from './capture';

describe('standInCapture', () => {
  it('suggests the founder’s statements, word for word', () => {
    expect(standInCapture('We plan to hire two engineers in March. What does that do to my runway?')).toEqual(
      [{ sentence: 'We plan to hire two engineers in March', kind: 'plan', confidence: 0.6 }],
    );
    expect(standInCapture('Our biggest customer renews in June, so revenue should hold.')).toEqual([
      {
        sentence: 'Our biggest customer renews in June, so revenue should hold',
        kind: 'assumption',
        confidence: 0.4,
      },
    ]);
  });

  it('a figure stays in the founder’s own words', () => {
    expect(standInCapture('We charge $49 a month for the starter plan.')[0]?.sentence).toBe(
      'We charge $49 a month for the starter plan',
    );
  });

  it('questions, requests, commands and small talk suggest nothing', () => {
    for (const q of [
      'What is my runway?',
      'Show me our burn for the last six months.',
      'Can we afford to hire two engineers?',
      'Remember that we sell annual plans only.',
      'Forget that we plan to hire in March.',
      'Thanks, that helps a lot!',
      'The numbers look odd this month.',
      'We hire.',
    ])
      expect(standInCapture(q)).toEqual([]);
  });

  it('at most three per question', () => {
    const many = [
      'We plan to hire an engineer in March.',
      'We will raise a seed round in June.',
      'Our price goes up to $59 next month.',
      'We always pay contractors on the first.',
    ].join(' ');
    expect(standInCapture(many)).toHaveLength(CAPTURE_MAX);
  });
});

describe('the helpers', () => {
  it('splits sentences as written', () => {
    expect(sentencesOf('One. Two!\nThree?')).toEqual(['One.', 'Two!', 'Three?']);
  });

  it('guesses the same kinds as Nova’s memory commands', () => {
    expect(captureKindFor('I prefer answers in weeks')).toBe('preference');
    expect(captureKindFor('we expect churn to stay low')).toBe('assumption');
    expect(captureKindFor('we plan to hire next quarter')).toBe('plan');
    expect(captureKindFor('we sell annual plans only')).toBe('context');
  });

  it('overlap leaves out small words and a plural s', () => {
    expect(captureOverlap('We plan to hire two engineers', 'Hiring plan: two engineer')).toBeCloseTo(3 / 4);
    expect(captureOverlap('', 'anything')).toBe(0);
  });
});
