import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * The visitor's address, passed on by the website (stabilization ST3.C.1).
 *
 * The website calls `POST /api/leads` from its own server, so the address the app sees is the
 * website's. To rate-limit per visitor, the website sends the visitor's address with a signature
 * made with a secret both servers share (`LEADS_FORWARD_SECRET`). The app trusts the address only
 * when the signature checks out and is fresh. Anything else (no secret, no signature, a wrong or
 * old one) falls back to the address of whoever is calling, so nobody can pick their own bucket
 * by sending a made-up `x-forwarded-for`.
 *
 * The website's side is `apps/web/src/lib/visitor-signature.ts`; keep the two in step.
 */
export const VISITOR_HEADERS = {
  ip: 'x-sq-visitor-ip',
  ts: 'x-sq-visitor-ts',
  sig: 'x-sq-visitor-sig',
} as const;

/** A signature is good for 5 minutes. */
export const VISITOR_MAX_AGE_MS = 5 * 60_000;

export function signVisitor(secret: string, ip: string, ts: number): string {
  return createHmac('sha256', secret).update(`${ts}.${ip}`).digest('hex');
}

/** The signed visitor address, or null when it can't be trusted. */
export function trustedVisitorIp(
  get: (name: string) => string | null,
  secret: string | undefined,
  now: number,
): string | null {
  if (!secret) return null;
  const ip = get(VISITOR_HEADERS.ip)?.trim();
  const ts = Number(get(VISITOR_HEADERS.ts));
  const sig = get(VISITOR_HEADERS.sig)?.trim() ?? '';
  if (!ip || ip.length > 64 || !Number.isFinite(ts) || !/^[0-9a-f]{64}$/.test(sig)) return null;
  if (Math.abs(now - ts) > VISITOR_MAX_AGE_MS) return null;
  const expected = Buffer.from(signVisitor(secret, ip, ts), 'hex');
  const given = Buffer.from(sig, 'hex');
  return expected.length === given.length && timingSafeEqual(expected, given) ? ip : null;
}
