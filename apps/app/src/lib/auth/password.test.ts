import { describe, it, expect } from 'vitest';
import { passwordProblems } from './password';

describe('passwordProblems', () => {
  it('accepts 10 or more characters with a letter and a number', () => {
    expect(passwordProblems('runway2026x')).toEqual([]);
    expect(passwordProblems('abcdefghi1')).toEqual([]);
  });

  it('names each rule that is not met', () => {
    expect(passwordProblems('short1')).toEqual(['At least 10 characters']);
    expect(passwordProblems('onlyletterssss')).toEqual(['At least one number']);
    expect(passwordProblems('12345678901')).toEqual(['At least one letter']);
    expect(passwordProblems('')).toHaveLength(3);
  });

  it('refuses a password bcrypt would cut short', () => {
    expect(passwordProblems('a1'.repeat(40))).toEqual(['No longer than 72 characters']);
  });

  it('checks the confirmation when one is given', () => {
    expect(passwordProblems('runway2026x', 'runway2026x')).toEqual([]);
    expect(passwordProblems('runway2026x', 'runway2026y')).toEqual(['Both passwords must match']);
  });
});
