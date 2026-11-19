import { env } from '@/env';
import { checkHealth, overall } from '@/lib/health';
import { isLocalHost } from '@/lib/health-access';

export const dynamic = 'force-dynamic';

/**
 * Machine-readable health, used by `pnpm dev`, `pnpm health` and the smoke tests.
 * Locally it lists every service; anywhere else it answers only the overall status (ST1.B.4).
 */
export async function GET(request: Request) {
  const services = await checkHealth(env());
  const status = overall(services);
  const code = status === 'ok' ? 200 : 503;
  if (!isLocalHost(new URL(request.url).host)) return Response.json({ status }, { status: code });
  return Response.json({ status, services }, { status: code });
}
