import { describe, it, expect } from 'vitest';
import { parseEnv } from './env';

const base = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'publishable-test',
  SUPABASE_SECRET_KEY: 'secret-test',
};

describe('environment validation', () => {
  it('accepts the minimum and fills defaults', () => {
    const env = parseEnv(base);
    expect(env.APP_URL).toBe('http://localhost:3000');
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
  });

  it('treats empty optional values as not set', () => {
    expect(parseEnv({ ...base, ANTHROPIC_API_KEY: '', RESEND_API_KEY: '  ' }).RESEND_API_KEY).toBeUndefined();
  });

  it('refuses to start without a required variable and names it', () => {
    const rest: Record<string, string> = { ...base };
    delete rest.SUPABASE_SECRET_KEY;
    expect(() => parseEnv(rest)).toThrow(/SUPABASE_SECRET_KEY is missing/);
  });

  it('refuses a Stripe key shared between billing and data', () => {
    expect(() =>
      parseEnv({
        ...base,
        STRIPE_BILLING_SECRET_KEY: 'sk_test_same',
        STRIPE_DATA_SANDBOX_KEY: 'sk_test_same',
      }),
    ).toThrow(/billing and data must use different Stripe accounts/);
  });

  it('keeps memory fingerprints on the free stand-in unless switched to gte-small (the gte-small step)', () => {
    expect(parseEnv(base).NOVA_FINGERPRINTER).toBe('stand-in');
    expect(parseEnv({ ...base, NOVA_FINGERPRINTER: '' }).NOVA_FINGERPRINTER).toBe('stand-in');
    expect(parseEnv({ ...base, NOVA_FINGERPRINTER: 'stand-in' }).NOVA_FINGERPRINTER).toBe('stand-in');
    expect(parseEnv({ ...base, NOVA_FINGERPRINTER: ' gte-small ' }).NOVA_FINGERPRINTER).toBe('gte-small');
    expect(() => parseEnv({ ...base, NOVA_FINGERPRINTER: 'openai' })).toThrow(/NOVA_FINGERPRINTER/);
  });

  it('refuses a live Stripe key on localhost', () => {
    expect(() => parseEnv({ ...base, STRIPE_DATA_SANDBOX_KEY: 'sk_live_abc' })).toThrow(/live key/);
  });

  it('takes the Stripe App live key only with STRIPE_APP_ALLOW_LIVE=true, and only a live one', () => {
    expect(() => parseEnv({ ...base, STRIPE_APP_LIVE_KEY: 'rk_live_abc' })).toThrow(/STRIPE_APP_ALLOW_LIVE/);
    expect(
      parseEnv({ ...base, STRIPE_APP_ALLOW_LIVE: 'true', STRIPE_APP_LIVE_KEY: 'rk_live_abc' })
        .STRIPE_APP_LIVE_KEY,
    ).toBe('rk_live_abc');
    expect(() =>
      parseEnv({ ...base, STRIPE_APP_ALLOW_LIVE: 'true', STRIPE_APP_LIVE_KEY: 'rk_test_abc' }),
    ).toThrow(/must be a live key/);
  });
});
