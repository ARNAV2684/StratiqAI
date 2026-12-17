import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Clock } from './types';

/**
 * The OAuth `state` value for both connectors (S6.1.1, S7.1.1). It protects the callback against
 * cross-site request forgery: we only accept a callback whose `state` we signed ourselves, for this
 * company and this user, within the last few minutes.
 *
 * Format: `base64url(JSON payload).base64url(HMAC-SHA256 of the first part)`.
 * The payload holds no secret. The caller should also bind the nonce to the browser (a cookie) and
 * compare it on the way back; `verifyOAuthState` returns the nonce for that.
 */
export interface OAuthStatePayload {
  /** Which connector started the flow. A Stripe state is refused on the QuickBooks callback. */
  provider: 'stripe' | 'quickbooks';
  companyId: string;
  userId: string;
  /** Random, single use. */
  nonce: string;
  /** Expiry, seconds since 1970. */
  exp: number;
  /**
   * QuickBooks only: which Intuit keys started the flow, so the callback swaps the code with the same
   * pair (ADR-0108). Signed with the rest, so it can't be switched on the way back.
   */
  environment?: 'sandbox' | 'production';
}

export type OAuthStateResult = { ok: true; payload: OAuthStatePayload } | { ok: false; reason: string };

export const DEFAULT_STATE_TTL_SECONDS = 600;

const b64url = (data: Buffer | string): string => Buffer.from(data).toString('base64url');

function sign(secret: string, body: string): Buffer {
  return createHmac('sha256', secret).update(body).digest();
}

export function createOAuthState(input: {
  secret: string;
  provider: OAuthStatePayload['provider'];
  companyId: string;
  userId: string;
  clock: Clock;
  ttlSeconds?: number;
  /** Tests pass a fixed nonce. */
  nonce?: string;
  environment?: OAuthStatePayload['environment'];
}): string {
  if (input.secret.length < 16) throw new Error('OAuth state secret is too short (16 characters minimum)');
  const payload: OAuthStatePayload = {
    provider: input.provider,
    companyId: input.companyId,
    userId: input.userId,
    nonce: input.nonce ?? randomBytes(16).toString('base64url'),
    exp: Math.floor(input.clock.now() / 1000) + (input.ttlSeconds ?? DEFAULT_STATE_TTL_SECONDS),
    ...(input.environment ? { environment: input.environment } : {}),
  };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${b64url(sign(input.secret, body))}`;
}

export function verifyOAuthState(input: {
  secret: string;
  state: string | null | undefined;
  provider: OAuthStatePayload['provider'];
  clock: Clock;
}): OAuthStateResult {
  if (!input.state) return { ok: false, reason: 'missing state' };
  const parts = input.state.split('.');
  const [body, mac] = parts;
  if (parts.length !== 2 || !body || !mac) return { ok: false, reason: 'malformed state' };
  const expected = sign(input.secret, body);
  const given = Buffer.from(mac, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return { ok: false, reason: 'state signature does not match' };
  let payload: OAuthStatePayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as OAuthStatePayload;
  } catch {
    return { ok: false, reason: 'malformed state' };
  }
  if (
    typeof payload.companyId !== 'string' ||
    typeof payload.userId !== 'string' ||
    typeof payload.nonce !== 'string' ||
    typeof payload.exp !== 'number' ||
    (payload.environment !== undefined &&
      payload.environment !== 'sandbox' &&
      payload.environment !== 'production')
  )
    return { ok: false, reason: 'malformed state' };
  if (payload.provider !== input.provider)
    return { ok: false, reason: 'state was issued for another provider' };
  if (Math.floor(input.clock.now() / 1000) > payload.exp) return { ok: false, reason: 'state has expired' };
  return { ok: true, payload };
}
