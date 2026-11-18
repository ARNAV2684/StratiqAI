import { env } from '@/env';
import { checkHealth, overall } from '@/lib/health';

export const dynamic = 'force-dynamic';

/** Machine-readable health, used by `pnpm dev` and the smoke tests. */
export async function GET() {
  const services = await checkHealth(env());
  const status = overall(services);
  return Response.json({ status, services }, { status: status === 'ok' ? 200 : 503 });
}
