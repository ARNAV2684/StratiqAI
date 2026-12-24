import 'server-only';
import { roleAtLeast, type CompanyRole, type Db } from '@stratiq/db';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';

/** Who is asking, from `getSession()`. Never built from anything in the request. */
export interface CompanyCaller {
  user: { id: string };
  membership: { company_id: string; role: string } | null;
}

/** Someone reached code they shouldn't have. Its message names neither the person nor the company. */
export class CompanyAccessError extends Error {
  constructor(why: 'signed-out' | 'company' | 'role') {
    super(`company access refused: ${why}`);
    this.name = 'CompanyAccessError';
  }
}

/**
 * The one check before the server does anything for a signed-in person with its own key (SEC4.B): they are
 * working in this company, and their role there is `atLeast` or higher. It throws, so nothing after it runs.
 *
 * It is the last check, not the first: a page or route still answers a person who may not do something in
 * plain words before it gets here.
 */
export function assertCompanyAccess(
  session: CompanyCaller | null | undefined,
  companyId: string,
  atLeast: CompanyRole,
): asserts session is CompanyCaller {
  if (!session) throw new CompanyAccessError('signed-out');
  const { membership } = session;
  if (!membership || !companyId || membership.company_id !== companyId)
    throw new CompanyAccessError('company');
  if (!roleAtLeast(membership.role, atLeast)) throw new CompanyAccessError('role');
}

/**
 * The server's own client, for one company and for a person who passed the check. It skips row-level security,
 * so every query still names the company. The audit log records the person as the actor.
 *
 * This is the only way signed-in client code gets that key: the import walls refuse the plain one
 * (`packages/config/src/walls.mjs`, rule 7).
 */
export async function companyAdminClient(
  session: CompanyCaller | null | undefined,
  companyId: string,
  atLeast: CompanyRole,
): Promise<Db> {
  assertCompanyAccess(session, companyId, atLeast);
  return createAdminClient({ userId: session.user.id, context: await requestContext() });
}
