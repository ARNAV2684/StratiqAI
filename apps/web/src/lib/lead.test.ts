import { describe, expect, it } from 'vitest';
import { checkLead, isHoneypotHit, LIMITS } from './lead';

const good = {
  name: 'Ada Founder',
  work_email: 'ada@example.com',
  company: 'Example Co',
  stage: 'seed',
  started_at: 1_700_000_000_000,
};

describe('checkLead (the lead form contract)', () => {
  it('accepts the required fields and fills the defaults', () => {
    const result = checkLead(good);
    expect(result).toEqual({
      ok: true,
      lead: { ...good, loi_interest: false, website: '' },
    });
  });

  it('trims text and keeps the optional fields when given', () => {
    const result = checkLead({
      ...good,
      name: '  Ada Founder  ',
      heard_from: ' A friend ',
      challenge: 'Runway',
      loi_interest: true,
      plan_interest: 'design-partner',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lead).toMatchObject({
      name: 'Ada Founder',
      heard_from: 'A friend',
      challenge: 'Runway',
      loi_interest: true,
      plan_interest: 'design-partner',
    });
  });

  it('leaves empty optional fields out of the payload', () => {
    const result = checkLead({ ...good, heard_from: '  ', challenge: '', plan_interest: '' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lead).not.toHaveProperty('heard_from');
    expect(result.lead).not.toHaveProperty('challenge');
    expect(result.lead).not.toHaveProperty('plan_interest');
  });

  it('reports every missing required field in plain words', () => {
    const result = checkLead({});
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(['company', 'name', 'stage', 'work_email']);
    expect(result.errors.work_email).toBe('Enter your work email.');
  });

  it.each([
    ['name', { name: 'A' }],
    ['name', { name: 'x'.repeat(LIMITS.nameMax + 1) }],
    ['work_email', { work_email: 'not-an-email' }],
    ['work_email', { work_email: 'a@b' }],
    ['company', { company: 'x'.repeat(LIMITS.companyMax + 1) }],
    ['stage', { stage: 'series-z' }],
    ['heard_from', { heard_from: 'x'.repeat(LIMITS.heardFromMax + 1) }],
    ['challenge', { challenge: 'x'.repeat(LIMITS.challengeMax + 1) }],
    ['plan_interest', { plan_interest: 'platinum' }],
  ])('rejects a bad %s', (field, change) => {
    const result = checkLead({ ...good, ...change });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toHaveProperty(field);
  });

  it('accepts the limits exactly', () => {
    const result = checkLead({
      ...good,
      name: 'Al',
      company: 'x'.repeat(LIMITS.companyMax),
      heard_from: 'x'.repeat(LIMITS.heardFromMax),
      challenge: 'x'.repeat(LIMITS.challengeMax),
    });
    expect(result.ok).toBe(true);
  });

  it('treats only a literal true as LOI interest', () => {
    const result = checkLead({ ...good, loi_interest: 'yes' });
    expect(result.ok && result.lead.loi_interest).toBe(false);
  });

  it('survives input that is not an object', () => {
    expect(checkLead(null).ok).toBe(false);
    expect(checkLead('hello').ok).toBe(false);
  });
});

describe('isHoneypotHit', () => {
  it('is true only when the hidden website field has text', () => {
    expect(isHoneypotHit({ website: 'https://spam.example' })).toBe(true);
    expect(isHoneypotHit({ website: '   ' })).toBe(false);
    expect(isHoneypotHit({ website: '' })).toBe(false);
    expect(isHoneypotHit({})).toBe(false);
    expect(isHoneypotHit(null)).toBe(false);
  });
});
