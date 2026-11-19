import { createHmac } from 'node:crypto';

/**
 * Signs the visitor's address before the website passes it to the app (stabilization ST3.C.1).
 * The app checks the signature in `apps/app/src/lib/leads/visitor.ts`; keep the two in step.
 * Without `LEADS_FORWARD_SECRET` nothing is signed, and the app rate-limits by the website's own
 * address instead.
 */
export const VISITOR_HEADERS = {
  ip: 'x-sq-visitor-ip',
  ts: 'x-sq-visitor-ts',
  sig: 'x-sq-visitor-sig',
} as const;

export function visitorHeaders(
  secret: string | undefined,
  ip: string | null | undefined,
  now: number = Date.now(),
): Record<string, string> {
  const address = ip?.split(',')[0]?.trim();
  if (!secret || !address || address.length > 64) return {};
  const sig = createHmac('sha256', secret).update(`${now}.${address}`).digest('hex');
  return { [VISITOR_HEADERS.ip]: address, [VISITOR_HEADERS.ts]: String(now), [VISITOR_HEADERS.sig]: sig };
}
