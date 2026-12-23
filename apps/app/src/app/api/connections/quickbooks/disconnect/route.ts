import {
  disconnectQuickBooks,
  intuitKeysFromEnv,
  type FetchLike,
  type QuickBooksConnectionRecord,
} from '@stratiq/connectors/quickbooks';
import { roleAtLeast } from '@stratiq/db';
import { getQuickBooksConnection, markQuickBooksConnection, VaultSecretStore } from '@stratiq/db/connectors';
import { quickBooksEnvironmentOf } from '@stratiq/jobs';
import { logEvent } from '@/lib/audit';
import { companyAdminClient } from '@/lib/auth/company-access';
import { getSession } from '@/lib/auth/session';

/**
 * `POST /api/connections/quickbooks/disconnect` · stop reading the company's QuickBooks (S7.1.4).
 * Owners and admins only. Revokes access at Intuit, deletes the tokens, and marks the connection
 * disconnected; our side disconnects even when Intuit can't be reached. The data already read is kept.
 * The page asks first (Arnav, 29 Nov 2026: "Same as Stripe").
 */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ ok: false, message: 'Sign in first.' }, { status: 401 });
  const membership = session.membership;
  if (!membership || !roleAtLeast(membership.role, 'admin'))
    return Response.json(
      { ok: false, message: 'Only an owner or admin can disconnect QuickBooks.' },
      { status: 403 },
    );

  const db = await companyAdminClient(session, membership.company_id, 'admin');
  const row = await getQuickBooksConnection(db, membership.company_id);
  if (!row || row.status === 'disconnected' || !row.token_ref)
    return Response.json({ ok: false, message: 'QuickBooks isn’t connected.' }, { status: 409 });

  const nowIso = new Date().toISOString();
  const connection: QuickBooksConnectionRecord = {
    companyId: membership.company_id,
    source: 'quickbooks',
    status: 'connected',
    scopes: row.scopes,
    tokenRef: row.token_ref,
    externalAccountHash: row.external_account_hash ?? '',
    environment: quickBooksEnvironmentOf(row),
    refreshTokenExpiresAt: row.refresh_token_expires_at ?? nowIso,
    connectedBy: row.connected_by ?? '',
    connectedAt: row.connected_at ?? row.created_at,
    disconnectedAt: null,
  };
  // The connection's own key pair, even while real companies are switched off: turning them off must
  // never stop a founder from disconnecting (ADR-0108).
  const config = intuitKeysFromEnv(process.env, connection.environment);
  const outcome = await disconnectQuickBooks({
    connection,
    secrets: new VaultSecretStore(db),
    // Without the Intuit keys nothing can be revoked at Intuit; the tokens are still deleted here.
    config: config ?? { clientId: '', clientSecret: '' },
    fetch: globalThis.fetch as unknown as FetchLike,
    userId: session.user.id,
    nowIso,
  });
  await markQuickBooksConnection(db, membership.company_id, { status: 'disconnected', atIso: nowIso });
  await logEvent(outcome.audit.action, {
    actorId: session.user.id,
    companyId: membership.company_id,
    details: { note: outcome.audit.note, revoked_at_intuit: outcome.revokedAtIntuit },
  });
  return Response.json({ ok: true, revokedAtIntuit: outcome.revokedAtIntuit });
}
