import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseEnv } from '@/env';
import { checkHealth, overall } from './health';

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
