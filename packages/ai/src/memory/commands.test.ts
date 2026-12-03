// S12.2.3, S12.2.5 · Reading the founder's memory commands: which sentences are commands, which stay ordinary
// questions for Nova, and which memory a "forget that…" means.
import { describe, expect, it } from 'vitest';
import {
  CONFIRM_OPTIONS,
  closestMemory,
  memoryKindFor,
  parseMemoryCommand,
  wordOverlap,
  type MemoryAction,
} from './commands';

const M1 = '10000000-0000-4000-8000-000000000001';

describe('parseMemoryCommand', () => {
  it('reads "remember that…" and keeps the founder’s words as written', () => {
    expect(parseMemoryCommand('Remember that we sell annual plans only.', null)).toEqual({
      kind: 'remember',
      text: 'we sell annual plans only',
    });
    expect(
      parseMemoryCommand('Nova, please remember: hiring 2 engineers at $10k each in March', null),
    ).toEqual({ kind: 'remember', text: 'hiring 2 engineers at $10k each in March' });
    expect(parseMemoryCommand('keep in mind that our biggest customer renews in June', null)).toEqual({
      kind: 'remember',
      text: 'our biggest customer renews in June',
    });
  });

  it('reads "forget that…" and "… is no longer true"', () => {
    expect(parseMemoryCommand('Forget that we’re hiring in March', null)).toEqual({
      kind: 'forget',
      text: 'we’re hiring in March',
    });
    expect(parseMemoryCommand('forget about the office move', null)).toEqual({
      kind: 'forget',
      text: 'the office move',
    });
    expect(parseMemoryCommand("That's no longer true: we sell monthly plans too", null)).toEqual({
      kind: 'no_longer_true',
      text: 'we sell monthly plans too',
    });
    expect(parseMemoryCommand('The office move is no longer true.', null)).toEqual({
      kind: 'no_longer_true',
      text: 'The office move',
    });
    expect(parseMemoryCommand('that’s no longer true', null)).toEqual({ kind: 'no_longer_true', text: '' });
  });

  it('leaves ordinary questions to Nova', () => {
    for (const q of [
      'What is my runway?',
      'Do you remember what my burn was last month?',
      'Remember when we raised the seed?',
      'How much did we forget to invoice?',
      'Is it true that MRR went up?',
      // The coordinator's near-misses (3 Dec 2026): each stays an ordinary question.
      'Do you remember what our burn was?',
      'remember when we hired Sam?',
      'what did I ask you to forget?',
      'is that no longer true?',
      'remember that time we hired Sam?',
      'Forget that?',
    ])
      expect(parseMemoryCommand(q, null)).toBeNull();
  });

  it('a yes or no counts only right after Nova asked', () => {
    expect(parseMemoryCommand('Yes, forget it', null)).toBeNull();
    const asked: MemoryAction = { action: 'confirm_forget', memoryId: M1 };
    expect(parseMemoryCommand('Yes, forget it', asked)).toEqual({ kind: 'confirm', answer: 'yes', asked });
    expect(parseMemoryCommand('yep', asked)).toEqual({ kind: 'confirm', answer: 'yes', asked });
    expect(parseMemoryCommand('No, keep it', asked)).toEqual({ kind: 'confirm', answer: 'no', asked });
    // Anything else is a new question, and the memory stays as it is.
    expect(parseMemoryCommand('What is my runway?', asked)).toBeNull();
    // A finished action asks nothing.
    expect(parseMemoryCommand('yes', { action: 'forgotten', memoryId: M1 })).toBeNull();
    // A question read back without a proper id is no question at all.
    expect(parseMemoryCommand('yes', { action: 'confirm_forget', memoryId: 'not-an-id' })).toBeNull();
    expect(
      parseMemoryCommand('yes', { action: 'confirm_replace', memoryId: M1, replacedById: '' }),
    ).toBeNull();
  });

  it('each question has its own two options, yes first', () => {
    for (const [action, options] of Object.entries(CONFIRM_OPTIONS)) {
      const asked = { action, memoryId: M1, replacedById: M1 } as MemoryAction;
      expect(parseMemoryCommand(options[0], asked)).toMatchObject({ answer: 'yes' });
      expect(parseMemoryCommand(options[1], asked)).toMatchObject({ answer: 'no' });
    }
  });
});

describe('memoryKindFor', () => {
  it('guesses one of the kinds from the words, "context" when unclear', () => {
    expect(memoryKindFor('we plan to hire two engineers next quarter')).toBe('plan');
    expect(memoryKindFor('we expect churn to stay low')).toBe('assumption');
    expect(memoryKindFor('I prefer answers in weeks, not months')).toBe('preference');
    expect(memoryKindFor('we sell annual plans only')).toBe('context');
  });
});

describe('closestMemory', () => {
  const memories = [
    { id: 'a', body: 'Hiring two engineers in March', createdAt: '2026-12-01T10:00:00Z' },
    { id: 'b', body: 'We sell annual plans only', createdAt: '2026-12-02T10:00:00Z' },
    { id: 'c', body: 'Hiring a salesperson in March', createdAt: '2026-12-03T10:00:00Z' },
    { id: 'd', body: null, createdAt: '2026-12-03T11:00:00Z' },
  ];

  it('finds the memory that shares the most words', () => {
    expect(closestMemory('we’re hiring engineers in March', memories)?.id).toBe('a');
    expect(closestMemory('annual plans', memories)?.id).toBe('b');
  });

  it('a tie goes to the newest; too few shared words finds nothing', () => {
    expect(closestMemory('hiring in March', memories)?.id).toBe('c');
    expect(closestMemory('our office in Berlin', memories)).toBeNull();
    expect(closestMemory('the', memories)).toBeNull();
  });

  it('wordOverlap ignores small words and plural s', () => {
    expect(wordOverlap('the annual plans', 'annual plan')).toBe(1);
    expect(wordOverlap('', 'anything')).toBe(0);
  });
});
