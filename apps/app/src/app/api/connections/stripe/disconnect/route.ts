import {
  disconnectStripe,
  type FetchLike,
  type StripeConnectionRecord,
} from '@stratiq/connectors/stripe-data';
import { roleAtLeast } from '@stratiq/db';
import { getStripeConnection, markStripeConnection, VaultSecretStore } from '@stratiq/db/connectors';
import { env } from '@/env';
import { logEvent } from '@/lib/audit';
import { companyAdminClient } from '@/lib/auth/company-access';
import { getSession } from '@/lib/auth/session';

/**
 * `POST /api/connections/stripe/disconnect` · stop reading the company's Stripe (S6.1.3). Owners and
 * admins only. Revokes access at Stripe for a one-click connection, deletes the secret, and marks the
 * connection disconnected. The data already read is kept. The page asks first (Arnav, 27 Nov 2026).
 */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ ok: false, message: 'Sign in first.' }, { status: 401 });
  const membership = session.membership;
  if (!membership || !roleAtLeast(membership.role, 'admin'))
    return Response.json(
      { ok: false, message: 'Only an owner or admin can disconnect Stripe.' },
      { status: 403 },
    );

  const e = env();
  const db = await companyAdminClient(session, membership.company_id, 'admin');
  const row = await getStripeConnection(db, membership.company_id);
  if (!row || row.status === 'disconnected' || !row.token_ref)
    return Response.json({ ok: false, message: 'Stripe isn’t connected.' }, { status: 409 });

  const connection: StripeConnectionRecord = {
    companyId: membership.company_id,
    source: 'stripe',
    status: 'connected',
    method: row.method === 'connect' ? 'connect' : row.method === 'oauth' ? 'app-oauth' : 'direct-key',
    scopes: row.scopes,
    tokenRef: row.token_ref,
    externalAccountHash: row.external_account_hash,
    livemode: row.livemode ?? false,
    connectedBy: row.connected_by ?? '',
    connectedAt: row.connected_at ?? row.created_at,
    disconnectedAt: null,
  };
  const nowIso = new Date().toISOString();
  const outcome = await disconnectStripe({
    connection,
    secrets: new VaultSecretStore(db),
    config:
      e.STRIPE_CONNECT_CLIENT_ID && e.STRIPE_PLATFORM_SECRET_KEY
        ? { clientId: e.STRIPE_CONNECT_CLIENT_ID, platformKey: e.STRIPE_PLATFORM_SECRET_KEY }
        : undefined,
    fetch: globalThis.fetch as unknown as FetchLike,
    userId: session.user.id,
    nowIso,
  });
  await markStripeConnection(db, membership.company_id, { status: 'disconnected', atIso: nowIso });
  await logEvent(outcome.audit.action, {
    actorId: session.user.id,
    companyId: membership.company_id,
    details: { note: outcome.audit.note, revoked_at_stripe: outcome.revokedAtStripe },
  });
  return Response.json({
    ok: true,
    revokedAtStripe: outcome.revokedAtStripe,
    // A Stripe App connection ends at Stripe when the founder uninstalls the app there (ADR-0103).
    uninstallInStripe: connection.method === 'app-oauth',
  });
}
