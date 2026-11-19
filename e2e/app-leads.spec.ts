import { test, expect } from '@playwright/test';
import { localEnv, uniqueEmail, waitForEmail } from './app-helpers';

/**
 * S3.3 · `POST /api/leads`, the early-access form's backend, against the running app.
 * Each test uses its own made-up visitor address, so the per-address rate limit of one test
 * never touches another, or a re-run.
 */
const randomIp = () =>
  `10.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}`;

const lead = (email: string) => ({
  name: 'Ada Example',
  work_email: email,
  company: 'Example Robotics',
  stage: 'seed',
  heard_from: 'A friend',
  challenge: 'We never know our runway.',
  loi_interest: true,
  plan_interest: 'design-partner',
  website: '',
  started_at: Date.now() - 6_000,
});

test.describe('POST /api/leads', () => {
  test('a valid lead is stored, the team is alerted and the lead is thanked', async ({ request }) => {
    const email = uniqueEmail('lead');
    const started = new Date(Date.now() - 2_000);
    const res = await request.post('/api/leads', {
      data: lead(email),
      headers: { 'x-forwarded-for': randomIp() },
    });
    expect(res.status()).toBe(201);
    expect(await res.json()).toEqual({ ok: true });

    const thanks = await waitForEmail(email, /Thanks for your interest in StratiqAI/, { after: started });
    expect(thanks.html).toContain('Thanks, Ada.');

    const teamInbox = localEnv().TEAM_INBOX || 'team@stratiqai.local';
    const alert = await waitForEmail(teamInbox, /New early-access request: Ada Example at Example Robotics/, {
      after: started,
    });
    expect(alert.html).toContain(email);
    expect(alert.link).toMatch(/\/admin\/leads\/[0-9a-f-]{36}$/);
  });

  test('bad input answers 400 with a message per field', async ({ request }) => {
    const res = await request.post('/api/leads', {
      data: { ...lead('not-an-email'), name: 'A', stage: 'series-z' },
      headers: { 'x-forwarded-for': randomIp() },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(Object.keys(body.errors).sort()).toEqual(['name', 'stage', 'work_email']);

    const notJson = await request.post('/api/leads', {
      data: 'hello',
      headers: { 'content-type': 'text/plain', 'x-forwarded-for': randomIp() },
    });
    expect(notJson.status()).toBe(400);
  });

  test('a bot (honeypot filled, or too fast) gets 201 and nothing is stored or sent', async ({ request }) => {
    const honeypot = uniqueEmail('bot');
    const tooFast = uniqueEmail('bot');
    const ip = randomIp();
    const a = await request.post('/api/leads', {
      data: { ...lead(honeypot), website: 'http://spam.example' },
      headers: { 'x-forwarded-for': ip },
    });
    const b = await request.post('/api/leads', {
      data: { ...lead(tooFast), started_at: Date.now() },
      headers: { 'x-forwarded-for': ip },
    });
    expect(a.status()).toBe(201);
    expect(b.status()).toBe(201);
    expect(await a.json()).toEqual({ ok: true });
    // No thank-you ever arrives for either address.
    await expect(waitForEmail(honeypot, /Thanks/, { timeoutMs: 2_500 })).rejects.toThrow(/No email/);
    await expect(waitForEmail(tooFast, /Thanks/, { timeoutMs: 1_000 })).rejects.toThrow(/No email/);
  });

  test('one address is limited to 5 attempts in 10 minutes', async ({ request }) => {
    const ip = randomIp();
    for (let i = 0; i < 5; i++) {
      const res = await request.post('/api/leads', { data: {}, headers: { 'x-forwarded-for': ip } });
      expect(res.status()).toBe(400);
    }
    const limited = await request.post('/api/leads', {
      data: lead(uniqueEmail('limited')),
      headers: { 'x-forwarded-for': ip },
    });
    expect(limited.status()).toBe(429);
    expect(await limited.json()).toEqual({ ok: false, error: 'Too many requests' });
    expect(Number(limited.headers()['retry-after'])).toBeGreaterThan(0);
  });
});
