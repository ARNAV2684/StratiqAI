import { systemClock, type FetchLike } from '@stratiq/connectors/stripe-data';
import { roleAtLeast } from '@stratiq/db';
import {
  getStripeConnection,
  saveStripeConnectionRow,
  SupabaseCursorStore,
  VaultSecretStore,
} from '@stratiq/db/connectors';
import { inngest, STRIPE_SYNC_EVENT, stripeAppConfig, type StripeSyncRequest } from '@stratiq/jobs';
import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/env';
import { logEvent } from '@/lib/audit';
import { companyAdminClient } from '@/lib/auth/company-access';
import { getSession } from '@/lib/auth/session';
import { connectResultPath, saveConnectOutcome } from '@/lib/onboarding/connect';
import {
  finishStripeConnect,
  STRIPE_CONNECT_COOKIE_PATH,
  STRIPE_NONCE_COOKIE,
} from '@/lib/stripe-data/connect';

/**
 * `GET /api/connect/stripe/callback` · Stripe sends the person back here after they approve the
 * StratiqAI app (S6.1.1, ADR-0103). On success the tokens are in Vault, the connection row is saved,
 * and the first load starts; the person lands on Connections, or on the onboarding step while
 * onboarding is open (S4.2.5). Nothing secret appears in a URL, a log or the page.
 */
export async function GET(request: NextRequest) {
  const e = env();
  const session = await getSession();
  const membership = session?.membership;
  const back = async (result: string) => {
    if (session) await saveConnectOutcome(session, 'stripe', result);
    const response = NextResponse.redirect(
      new URL(connectResultPath(membership, 'stripe', result), e.APP_URL),
    );
    response.cookies.delete({ name: STRIPE_NONCE_COOKIE, path: STRIPE_CONNECT_COOKIE_PATH });
    return response;
  };
  if (!session || !membership) return back('signed-out');
  // Checked when they left for Stripe, and again now: a role can change in between.
  if (!roleAtLeast(membership.role, 'admin')) return back('not-allowed');
  const config = stripeAppConfig();
  if (!config) return back('not-set-up');

  const q = request.nextUrl.searchParams;
  const db = await companyAdminClient(session, membership.company_id, 'admin');
  const previous = await getStripeConnection(db, membership.company_id);
  const result = await finishStripeConnect({
    config,
    query: { code: q.get('code'), state: q.get('state'), error: q.get('error') },
    nonce: request.cookies.get(STRIPE_NONCE_COOKIE)?.value,
    companyId: membership.company_id,
    userId: session.user.id,
    previousAccountHash: previous?.external_account_hash ?? null,
    secrets: new VaultSecretStore(db),
    cursors: new SupabaseCursorStore(db),
    fetch: globalThis.fetch as unknown as FetchLike,
    clock: systemClock,
  });
  if (!result.ok) {
    if (result.code !== 'cancelled') console.warn(`[stripe-connect] ${result.code}: ${result.reason}`); // holds no code, token or key
    return back(result.code);
  }

  await saveStripeConnectionRow(db, result.record);
  await logEvent('stripe-data.connected', {
    actorId: session.user.id,
    companyId: membership.company_id,
    details: { method: 'stripe-app', mode: config.mode, account_changed: result.accountChanged },
  });
  // Saved before the load is asked for: if that fails, onboarding still knows and offers to try again.
  const response = await back('connected');
  const data: StripeSyncRequest = { companyId: membership.company_id, kind: 'first_load' };
  await inngest.send({ name: STRIPE_SYNC_EVENT, data });
  return response;
}
