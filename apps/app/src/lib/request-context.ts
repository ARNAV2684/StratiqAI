import 'server-only';
import { headers } from 'next/headers';

export interface RequestContext {
  /** The visitor's address as the edge reports it, or "unknown". */
  ip: string;
  userAgent: string;
}

/** First address in `x-forwarded-for`, which is the visitor (later entries are proxies). */
export function clientIp(get: (name: string) => string | null): string {
  const forwarded = get('x-forwarded-for')?.split(',')[0]?.trim();
  return (forwarded || get('x-real-ip')?.trim() || 'unknown').slice(0, 64);
}

/** Where the current request came from. Used for rate limits and the audit log. */
export async function requestContext(): Promise<RequestContext> {
  const h = await headers();
  return { ip: clientIp((n) => h.get(n)), userAgent: (h.get('user-agent') ?? '').slice(0, 300) };
}

/** The headers the database's audit trigger reads (see docs/architecture/accounts-data-model.md). */
export function auditHeaders(ctx: RequestContext, actorId?: string): Record<string, string> {
  return {
    ...(ctx.ip !== 'unknown' ? { 'x-sq-ip': ctx.ip } : {}),
    ...(ctx.userAgent ? { 'x-sq-user-agent': ctx.userAgent } : {}),
    ...(actorId ? { 'x-sq-actor': actorId } : {}),
  };
}
