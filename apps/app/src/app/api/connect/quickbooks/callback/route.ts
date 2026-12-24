import { systemClock, type FetchLike } from '@stratiq/connectors/quickbooks';
import { roleAtLeast } from '@stratiq/db';
import { saveQuickBooksConnectionRow, VaultSecretStore } from '@stratiq/db/connectors';
import {
  inngest,
  QUICKBOOKS_SYNC_EVENT,
  quickBooksOAuthSettings,
  type QuickBooksSyncRequest,
} from '@stratiq/jobs';
import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/env';
import { logEvent } from '@/lib/audit';
import { companyAdminClient } from '@/lib/auth/company-access';
import { getSession } from '@/lib/auth/session';
import { connectResultPath, saveConnectOutcome } from '@/lib/onboarding/connect';
import { finishQuickBooksConnect, NONCE_COOKIE } from '@/lib/quickbooks/connect';

/**
 * `GET /api/connect/quickbooks/callback` · Intuit sends the person back here (S7.1.1). On success the
 * tokens and realm are in Vault, the connection row is saved, and the first load starts; the person
 * lands on Connections, or on the onboarding step while onboarding is open (S4.2.4). Nothing secret appears in a URL, a log or the page.
 */
export async function GET(request: NextRequest) {
  const e = env();
  const session = await getSession();
  const membership = session?.membership;
  const back = async (result: string) => {
    if (session) await saveConnectOutcome(session, 'quickbooks', result);
    const response = NextResponse.redirect(
      new URL(connectResultPath(membership, 'quickbooks', result), e.APP_URL),
    );
    response.cookies.delete({ name: NONCE_COOKIE, path: '/api/connect/quickbooks' });
    return response;
  };
  if (!session || !membership) return back('signed-out');
  // Checked when they left for Intuit, and again now: a role can change in between.
  if (!roleAtLeast(membership.role, 'admin')) return back('not-allowed');
  // Either environment's settings check the state (both hold the same secret); the code is swapped
  // with the key pair the state names (ADR-0108).
  const settings = quickBooksOAuthSettings();
  const config = settings[settings.connectEnvironment] ?? settings.sandbox ?? settings.production;
  if (!config) return back('not-set-up');

  const q = request.nextUrl.searchParams;
  const db = await companyAdminClient(session, membership.company_id, 'admin');
  const result = await finishQuickBooksConnect({
    config,
    configFor: (environment) => settings[environment],
    query: { code: q.get('code'), state: q.get('state'), realmId: q.get('realmId'), error: q.get('error') },
    nonce: request.cookies.get(NONCE_COOKIE)?.value,
    companyId: membership.company_id,
    userId: session.user.id,
    secrets: new VaultSecretStore(db),
    fetch: globalThis.fetch as unknown as FetchLike,
    clock: systemClock,
  });
  if (!result.ok) return back(result.code);

  await saveQuickBooksConnectionRow(db, result.record);
  await logEvent('quickbooks.connected', {
    actorId: session.user.id,
    companyId: membership.company_id,
    details: { environment: result.record.environment },
  });
  // Saved before the load is asked for: if that fails, onboarding still knows and offers to try again.
  const response = await back('connected');
  const data: QuickBooksSyncRequest = { companyId: membership.company_id, kind: 'first_load' };
  await inngest.send({ name: QUICKBOOKS_SYNC_EVENT, data });
  return response;
}
