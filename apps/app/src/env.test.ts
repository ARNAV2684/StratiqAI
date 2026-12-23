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

describe('production keeps its own keys (security sprint SEC1.C)', () => {
  const prod = {
    ...base,
    STRATIQ_ENV: 'production',
    APP_URL: 'https://app.stratiqai.ai',
    NEXT_PUBLIC_SUPABASE_URL: 'https://prodref000000000000.supabase.co',
  };

  it('defaults to local and accepts a clean production environment', () => {
    expect(parseEnv(base).STRATIQ_ENV).toBe('local');
    expect(parseEnv(prod).STRATIQ_ENV).toBe('production');
  });

  it('refuses an unknown environment name', () => {
    expect(() => parseEnv({ ...base, STRATIQ_ENV: 'prod' })).toThrow(/STRATIQ_ENV must be/);
  });

  it("refuses staging's database in production", () => {
    expect(() =>
      parseEnv({ ...prod, NEXT_PUBLIC_SUPABASE_URL: 'https://ozwccwjbsytxbxsdtzmx.supabase.co' }),
    ).toThrow(/staging database/);
  });

  it('refuses a local address, the Stripe practice sandbox or the mail catcher in production', () => {
    expect(() => parseEnv({ ...prod, APP_URL: 'http://localhost:3000' })).toThrow(/APP_URL/);
    expect(() => parseEnv({ ...prod, NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL/,
    );
    expect(() => parseEnv({ ...prod, STRIPE_DATA_SANDBOX_KEY: 'sk_test_practice' })).toThrow(
      /STRIPE_DATA_SANDBOX_KEY/,
    );
    expect(() => parseEnv({ ...prod, MAILPIT_URL: 'http://127.0.0.1:54324' })).toThrow(/MAILPIT_URL/);
  });

  it('lets staging and local use the staging database', () => {
    const staging = { ...base, NEXT_PUBLIC_SUPABASE_URL: 'https://ozwccwjbsytxbxsdtzmx.supabase.co' };
    expect(parseEnv(staging).STRATIQ_ENV).toBe('local');
    expect(parseEnv({ ...staging, STRATIQ_ENV: 'staging' }).STRATIQ_ENV).toBe('staging');
  });
});

describe('QuickBooks key pairs (ADR-0108)', () => {
  const prod = { INTUIT_PROD_CLIENT_ID: 'prod-id', INTUIT_PROD_CLIENT_SECRET: 'prod-pass' };

  it('accepts production keys left switched off, and the switch with its keys', () => {
    expect(parseEnv({ ...base, ...prod }).INTUIT_ALLOW_PRODUCTION).toBeUndefined();
    expect(parseEnv({ ...base, ...prod, INTUIT_ALLOW_PRODUCTION: 'true' }).INTUIT_PROD_CLIENT_ID).toBe(
      'prod-id',
    );
  });

  it('refuses "Connect to QuickBooks" pointed at production without the switch or the keys', () => {
    expect(() => parseEnv({ ...base, ...prod, INTUIT_ENVIRONMENT: 'production' })).toThrow(
      /INTUIT_ALLOW_PRODUCTION is not "true"/,
    );
    expect(() =>
      parseEnv({ ...base, INTUIT_ENVIRONMENT: 'production', INTUIT_ALLOW_PRODUCTION: 'true' }),
    ).toThrow(/INTUIT_PROD_CLIENT_ID or INTUIT_PROD_CLIENT_SECRET is empty/);
    expect(
      parseEnv({ ...base, ...prod, INTUIT_ENVIRONMENT: 'production', INTUIT_ALLOW_PRODUCTION: 'true' })
        .INTUIT_ENVIRONMENT,
    ).toBe('production');
  });

  it('refuses an unknown INTUIT_ENVIRONMENT, and production keys equal to the development ones', () => {
    expect(() => parseEnv({ ...base, INTUIT_ENVIRONMENT: 'live' })).toThrow(/INTUIT_ENVIRONMENT must be/);
    expect(() => parseEnv({ ...base, ...prod, INTUIT_CLIENT_ID: 'prod-id' })).toThrow(/separate pair/);
  });
});
