import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseEnv } from '@/env';
import { checkHealth, overall, quickBooksProductionHealth } from './health';

const base = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.example',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'publishable-test-value',
  SUPABASE_SECRET_KEY: 'secret-test-value',
};

// Every probe answers 200, so each local service reads "up".
afterEach(() => vi.unstubAllGlobals());
const allAnswering = () =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 200 })),
  );

describe('checkHealth', () => {
  it("leaves out the email catcher on Arnav's machine, where there is none", async () => {
    allAnswering();
    const services = await checkHealth(parseEnv(base));
    expect(services.map((s) => s.name)).not.toContain('Email catcher');
    expect(services.find((s) => s.name === 'Email provider (Resend)')?.detail).toMatch(
      /print to the server log/,
    );
    expect(overall(services)).toBe('ok');
  });

  it('shows the email catcher in CI, where the throwaway database has one', async () => {
    allAnswering();
    const services = await checkHealth(parseEnv({ ...base, MAILPIT_URL: 'http://127.0.0.1:54324' }));
    expect(services.find((s) => s.name === 'Email catcher')).toMatchObject({
      state: 'up',
      detail: 'catching local email',
    });
  });
});

describe('the job runner in the cloud', () => {
  it('never probes the local Inngest dev server outside local', async () => {
    allAnswering();
    const services = await checkHealth(parseEnv({ ...base, STRATIQ_ENV: 'staging' }));
    expect(services.map((s) => s.name)).not.toContain('Job runner (Inngest dev)');
    expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url))).not.toContain(
      'http://127.0.0.1:8288/health',
    );
  });

  it('is down without both Inngest Cloud keys, up with them', async () => {
    allAnswering();
    const without = await checkHealth(parseEnv({ ...base, STRATIQ_ENV: 'staging' }));
    expect(without.find((s) => s.name === 'Job runner (Inngest Cloud)')?.state).toBe('down');
    expect(overall(without)).toBe('degraded');
    const withKeys = await checkHealth(
      parseEnv({
        ...base,
        STRATIQ_ENV: 'staging',
        INNGEST_EVENT_KEY: 'event-test-value',
        INNGEST_SIGNING_KEY: 'signing-test-value',
      }),
    );
    expect(withKeys.find((s) => s.name === 'Job runner (Inngest Cloud)')?.state).toBe('up');
    expect(overall(withKeys)).toBe('ok');
  });
});

describe('QuickBooks real companies (ADR-0108)', () => {
  const keys = { INTUIT_PROD_CLIENT_ID: 'prod-id', INTUIT_PROD_CLIENT_SECRET: 'prod-pass' };

  it('reads off until switched on, up with the keys, down when switched on without them', () => {
    expect(quickBooksProductionHealth({})).toMatchObject({ state: 'off', detail: /no production keys/ });
    expect(quickBooksProductionHealth(keys)).toMatchObject({ state: 'off', detail: /not "true"/ });
    expect(quickBooksProductionHealth({ ...keys, INTUIT_ALLOW_PRODUCTION: 'true' }).state).toBe('up');
    expect(quickBooksProductionHealth({ INTUIT_ALLOW_PRODUCTION: 'true' }).state).toBe('down');
  });

  it('keeps the health page "ok" while real companies are simply off', async () => {
    allAnswering();
    const services = await checkHealth(parseEnv(base));
    expect(services.find((s) => s.name === 'QuickBooks real companies')?.state).toBe('off');
    expect(overall(services)).toBe('ok');
  });
});
