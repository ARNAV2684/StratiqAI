import { describe, it, expect } from 'vitest';
import { memorySender } from '@stratiq/email';
import { memoryRateLimiter } from '@/lib/rate-limit';
import { handleLead, type LeadDeps } from './handle';
import { parseLead } from './schema';

const NOW = 1_800_000_000_000;
const valid = {
  name: 'Ada Example',
  work_email: 'Ada@Example.com ',
  company: 'Example Co',
  stage: 'seed',
  started_at: NOW - 5_000,
};

function setup(overrides: Partial<LeadDeps> = {}) {
  const saved: unknown[] = [];
  const email = memorySender();
  const failures: string[] = [];
  const deps: LeadDeps = {
    limiter: memoryRateLimiter({ limit: 5, windowMs: 600_000, now: () => NOW }),
    saveLead: async (lead) => {
      saved.push(lead);
      return { id: 'lead-1' };
    },
    email,
    teamInbox: 'team@stratiqai.local',
    appUrl: 'http://localhost:3000/',
    now: () => NOW,
    onEmailFailure: (which) => failures.push(which),
    ...overrides,
  };
  return { deps, saved, email, failures };
}

describe('parseLead (the contract)', () => {
  it('accepts the required fields, trims, lower-cases the email and defaults loi_interest', () => {
    const r = parseLead(valid);
    expect(r).toMatchObject({
      ok: true,
      lead: { name: 'Ada Example', work_email: 'ada@example.com', loi_interest: false },
    });
  });

  it('accepts every optional field', () => {
    const r = parseLead({
      ...valid,
      heard_from: 'A friend',
      challenge: 'Runway',
      loi_interest: true,
      plan_interest: 'early-bird',
      website: '',
    });
    expect(r.ok).toBe(true);
  });

  it.each([
    ['name', { name: 'A' }],
    ['name', { name: 'x'.repeat(121) }],
    ['work_email', { work_email: 'not-an-email' }],
    ['company', { company: '   ' }],
    ['company', { company: 'x'.repeat(161) }],
    ['stage', { stage: 'series-z' }],
    ['heard_from', { heard_from: 'x'.repeat(201) }],
    ['challenge', { challenge: 'x'.repeat(2001) }],
    ['loi_interest', { loi_interest: 'yes' }],
    ['plan_interest', { plan_interest: 'free' }],
    ['started_at', { started_at: 'now' }],
  ])('rejects a bad %s with a message for that field', (field, patch) => {
    const r = parseLead({ ...valid, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors)).toEqual([field]);
  });

  it('names every missing required field', () => {
    const r = parseLead({});
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(Object.keys(r.errors).sort()).toEqual(['company', 'name', 'stage', 'started_at', 'work_email']);
  });

  it('rejects a body that is not an object', () => {
    expect(parseLead('hello')).toEqual({ ok: false, errors: { body: 'Send a JSON object' } });
    expect(parseLead([valid])).toMatchObject({ ok: false });
    expect(parseLead(null)).toMatchObject({ ok: false });
  });
});

describe('handleLead', () => {
  it('stores a valid lead, alerts the team with an admin link, and thanks the lead', async () => {
    const { deps, saved, email } = setup();
    const res = await handleLead({ ...valid, plan_interest: 'design-partner' }, '203.0.113.1', deps);
    expect(res).toEqual({ status: 201, body: { ok: true } });
    expect(saved).toEqual([
      {
        name: 'Ada Example',
        work_email: 'ada@example.com',
        company: 'Example Co',
        stage: 'seed',
        heard_from: null,
        challenge: null,
        loi_interest: false,
        plan_interest: 'design-partner',
      },
    ]);
    expect(email.sent).toHaveLength(2);
    const [alert, thanks] = email.sent;
    expect(alert).toMatchObject({
      to: 'team@stratiqai.local',
      replyTo: 'ada@example.com',
      tag: 'lead-alert',
    });
    expect(alert?.html).toContain('http://localhost:3000/admin/leads/lead-1');
    expect(alert?.html).toContain('Design Partner');
    expect(thanks).toMatchObject({ to: 'ada@example.com', tag: 'lead-thank-you' });
  });

  it('answers 400 with one message per bad field and stores nothing', async () => {
    const { deps, saved, email } = setup();
    const res = await handleLead({ ...valid, name: '', stage: 'x' }, '203.0.113.1', deps);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      ok: false,
      errors: { name: expect.any(String), stage: expect.any(String) },
    });
    expect(saved).toHaveLength(0);
    expect(email.sent).toHaveLength(0);
  });

  it('a filled honeypot answers 201 and stores nothing', async () => {
    const { deps, saved, email } = setup();
    const res = await handleLead({ ...valid, website: 'http://spam.test' }, '203.0.113.1', deps);
    expect(res).toEqual({ status: 201, body: { ok: true } });
    expect(saved).toHaveLength(0);
    expect(email.sent).toHaveLength(0);
  });

  it('a submit faster than 2 seconds (or from the future) answers 201 and stores nothing', async () => {
    const { deps, saved } = setup();
    expect((await handleLead({ ...valid, started_at: NOW - 1_999 }, '203.0.113.1', deps)).status).toBe(201);
    expect((await handleLead({ ...valid, started_at: NOW + 60_000 }, '203.0.113.1', deps)).status).toBe(201);
    expect(saved).toHaveLength(0);
    expect((await handleLead({ ...valid, started_at: NOW - 2_000 }, '203.0.113.1', deps)).status).toBe(201);
    expect(saved).toHaveLength(1);
  });

  it('answers 429 once an address has used its attempts, and other addresses are unaffected', async () => {
    const { deps, saved } = setup();
    for (let i = 0; i < 5; i++) await handleLead(valid, '203.0.113.1', deps);
    const res = await handleLead(valid, '203.0.113.1', deps);
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ ok: false, error: 'Too many requests' });
    expect(res.headers?.['retry-after']).toBeDefined();
    expect(saved).toHaveLength(5);
    expect((await handleLead(valid, '203.0.113.2', deps)).status).toBe(201);
  });

  it('after 3 forms from one work email, answers 201 but stores and sends nothing (ST3)', async () => {
    const { deps, saved, email } = setup({
      limiter: memoryRateLimiter({ limit: 100, windowMs: 600_000, now: () => NOW }),
      emailLimiter: memoryRateLimiter({ limit: 3, windowMs: 86_400_000, now: () => NOW }),
    });
    for (let i = 0; i < 4; i++) {
      const r = await handleLead(valid, `198.51.100.${i}`, deps);
      expect(r.status).toBe(201);
    }
    expect(saved).toHaveLength(3);
    expect(email.sent.filter((m) => m.tag === 'lead-thank-you')).toHaveLength(3);
  });

  it('keeps the lead and still answers 201 when an email fails', async () => {
    const { deps, saved, failures } = setup({
      email: { adapter: 'memory', send: async () => ({ ok: false, adapter: 'memory', error: 'down' }) },
    });
    const res = await handleLead(valid, '203.0.113.1', deps);
    expect(res.status).toBe(201);
    expect(saved).toHaveLength(1);
    expect(failures).toEqual(['lead-alert', 'lead-thank-you']);
  });
});
