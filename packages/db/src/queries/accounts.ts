import type { CompanyRole, Db, Insert, LeadStatus, Row, StaffRole, Update } from '../types';
import { isCompanyRole, isStaffRole } from '../types';

/** A database call failed. The message never includes row values. */
export class DbError extends Error {
  constructor(
    public readonly operation: string,
    public readonly code: string | undefined,
    message: string,
  ) {
    super(`${operation}: ${message}`);
    this.name = 'DbError';
  }
}

type Result<T> = { data: T; error: { message: string; code?: string } | null };

/** Returns the data or throws a `DbError` that names the operation. */
export function unwrap<T>(operation: string, result: Result<T>): T {
  if (result.error) throw new DbError(operation, result.error.code, result.error.message);
  return result.data;
}

/** Like `unwrap`, for calls that must return a row. */
export function unwrapOne<T>(operation: string, result: Result<T>): NonNullable<T> {
  const data = unwrap(operation, result);
  if (data === null || data === undefined) throw new DbError(operation, undefined, 'no row returned');
  return data;
}

// ----- People --------------------------------------------------------------------------------

export async function getProfile(db: Db, userId: string): Promise<Row<'profiles'> | null> {
  return unwrap('getProfile', await db.from('profiles').select('*').eq('id', userId).maybeSingle());
}

/** The caller's admin-console role, or null when they are not active staff. */
export async function getStaffRole(db: Db, userId: string): Promise<StaffRole | null> {
  const row = unwrap('getStaffRole', await db.from('staff').select('*').eq('user_id', userId).maybeSingle());
  if (!row || !row.active) return null;
  const role: string = row.role;
  return isStaffRole(role) ? role : null;
}

export interface MembershipWithCompany {
  company_id: string;
  role: CompanyRole;
  company: Row<'companies'>;
}

/** The companies a person belongs to, oldest membership first. */
export async function listMembershipsForUser(db: Db, userId: string): Promise<MembershipWithCompany[]> {
  const rows = unwrap(
    'listMembershipsForUser',
    await db
      .from('memberships')
      .select('company_id, role, created_at, company:companies(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
  );
  return (rows ?? []).flatMap((r) =>
    r.company && isCompanyRole(r.role)
      ? [{ company_id: r.company_id, role: r.role, company: r.company }]
      : [],
  );
}

export interface TeamMember {
  user_id: string;
  role: CompanyRole;
  email: string;
  full_name: string | null;
}

export async function listCompanyMembers(db: Db, companyId: string): Promise<TeamMember[]> {
  const rows = unwrap(
    'listCompanyMembers',
    await db
      .from('memberships')
      .select('user_id, role, created_at, profile:profiles(email, full_name)')
      .eq('company_id', companyId)
      .order('created_at', { ascending: true }),
  );
  return (rows ?? []).flatMap((r) =>
    isCompanyRole(r.role)
      ? [
          {
            user_id: r.user_id,
            role: r.role,
            email: r.profile?.email ?? '',
            full_name: r.profile?.full_name ?? null,
          },
        ]
      : [],
  );
}

// ----- Companies -----------------------------------------------------------------------------

export async function getCompany(db: Db, companyId: string): Promise<Row<'companies'> | null> {
  return unwrap('getCompany', await db.from('companies').select('*').eq('id', companyId).maybeSingle());
}

export async function listCompanies(db: Db): Promise<Row<'companies'>[]> {
  return (
    unwrap(
      'listCompanies',
      await db.from('companies').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    ) ?? []
  );
}

/** Each company's onboarding steps (S4.1.3). Staff read every company's; members read their own. */
export async function listOnboardingProgress(db: Db): Promise<Row<'onboarding_progress'>[]> {
  return unwrap('listOnboardingProgress', await db.from('onboarding_progress').select('*')) ?? [];
}

/** One company's onboarding steps. Every company has its row from the moment it is created. */
export async function getOnboardingProgress(
  db: Db,
  companyId: string,
): Promise<Row<'onboarding_progress'> | null> {
  return unwrap(
    'getOnboardingProgress',
    await db.from('onboarding_progress').select('*').eq('company_id', companyId).maybeSingle(),
  );
}

export async function updateCompany(db: Db, companyId: string, patch: Update<'companies'>): Promise<void> {
  unwrap('updateCompany', await db.from('companies').update(patch).eq('id', companyId).select('id').single());
}

// ----- Connections and syncs, for the admin console: status only, never a client's numbers ------------

/** Every QuickBooks and Stripe connection, or one company's. */
export async function listConnections(db: Db, companyId?: string) {
  let query = db
    .from('connections')
    .select('company_id, source, status, last_synced_at, disconnected_at, refresh_token_expires_at');
  if (companyId) query = query.eq('company_id', companyId);
  return unwrap('listConnections', await query) ?? [];
}

/** Syncs, newest first: one company's, or everyone's since a moment. */
export async function listSyncRuns(
  db: Db,
  filter: { companyId?: string; sinceIso?: string; limit?: number },
) {
  let query = db
    .from('sync_runs')
    .select('id, company_id, source, kind, status, counts, error, started_at, finished_at')
    .in('source', ['quickbooks', 'stripe'])
    .order('started_at', { ascending: false })
    .limit(filter.limit ?? 1000);
  if (filter.companyId) query = query.eq('company_id', filter.companyId);
  if (filter.sinceIso) query = query.gte('started_at', filter.sinceIso);
  return unwrap('listSyncRuns', await query) ?? [];
}

// ----- Leads ---------------------------------------------------------------------------------

export interface LeadFilter {
  status?: LeadStatus;
  /** Free text matched against name, email and company. */
  search?: string;
  stage?: string;
  plan?: string;
}

/** Strips the characters that have a meaning in a PostgREST `or` filter or a LIKE pattern. */
export function safeSearchTerm(search: string): string {
  return search
    .replace(/[%_,()*\\"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export async function listLeads(db: Db, filter: LeadFilter = {}): Promise<Row<'leads'>[]> {
  let query = db.from('leads').select('*').order('created_at', { ascending: false }).limit(500);
  if (filter.status) query = query.eq('status', filter.status);
  if (filter.stage) query = query.eq('stage', filter.stage);
  if (filter.plan) query = query.eq('plan_interest', filter.plan);
  const term = filter.search ? safeSearchTerm(filter.search) : '';
  if (term) query = query.or(`name.ilike.%${term}%,work_email.ilike.%${term}%,company.ilike.%${term}%`);
  return unwrap('listLeads', await query) ?? [];
}

/** Exact counts per status, counted by the database (no row limit). */
export async function countLeadsByStatus(db: Db): Promise<Record<LeadStatus, number>> {
  const statuses: LeadStatus[] = ['new', 'contacted', 'closed-won', 'lost'];
  const results = await Promise.all(
    statuses.map((status) =>
      db.from('leads').select('id', { count: 'exact', head: true }).eq('status', status),
    ),
  );
  const counts = { new: 0, contacted: 0, 'closed-won': 0, lost: 0 } as Record<LeadStatus, number>;
  results.forEach(({ count, error }, i) => {
    if (error) throw new Error(`countLeadsByStatus: ${error.code ?? 'error'}`);
    counts[statuses[i]!] = count ?? 0;
  });
  return counts;
}

/** Open invites (pending and not past their date), counted by the database. */
export async function countOpenInvites(db: Db, now: Date): Promise<number> {
  const { count, error } = await db
    .from('invites')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')
    .gt('expires_at', now.toISOString());
  if (error) throw new Error(`countOpenInvites: ${error.code ?? 'error'}`);
  return count ?? 0;
}

export async function getLead(db: Db, leadId: string): Promise<Row<'leads'> | null> {
  return unwrap('getLead', await db.from('leads').select('*').eq('id', leadId).maybeSingle());
}

export async function insertLead(db: Db, lead: Insert<'leads'>): Promise<{ id: string }> {
  return unwrapOne('insertLead', await db.from('leads').insert(lead).select('id').single());
}

export async function updateLead(
  db: Db,
  leadId: string,
  patch: Pick<Update<'leads'>, 'status' | 'notes'>,
): Promise<void> {
  unwrap('updateLead', await db.from('leads').update(patch).eq('id', leadId).select('id').single());
}

// ----- Invites -------------------------------------------------------------------------------

export interface InviteWithCompany extends Row<'invites'> {
  company: Pick<Row<'companies'>, 'id' | 'name'> | null;
}

export async function listInvites(db: Db, filter: { companyId?: string } = {}): Promise<InviteWithCompany[]> {
  let query = db
    .from('invites')
    .select('*, company:companies(id, name)')
    .order('created_at', { ascending: false })
    .limit(500);
  if (filter.companyId) query = query.eq('company_id', filter.companyId);
  return unwrap('listInvites', await query) ?? [];
}

export async function getInvite(db: Db, inviteId: string): Promise<Row<'invites'> | null> {
  return unwrap('getInvite', await db.from('invites').select('*').eq('id', inviteId).maybeSingle());
}

/** An invite's status as people see it: a pending invite past its date reads as expired. */
export function effectiveInviteStatus(
  invite: Pick<Row<'invites'>, 'status' | 'expires_at' | 'sent_at'>,
  now: Date,
): 'not-sent' | 'pending' | 'accepted' | 'cancelled' | 'expired' {
  if (invite.status === 'accepted' || invite.status === 'cancelled' || invite.status === 'expired')
    return invite.status;
  if (new Date(invite.expires_at).getTime() <= now.getTime()) return 'expired';
  return invite.sent_at ? 'pending' : 'not-sent';
}

// ----- Audit log -----------------------------------------------------------------------------

export async function listAuditForRow(
  db: Db,
  tableName: string,
  rowId: string,
  limit = 50,
): Promise<Row<'audit_log'>[]> {
  return (
    unwrap(
      'listAuditForRow',
      await db
        .from('audit_log')
        .select('*')
        .eq('table_name', tableName)
        .eq('row_id', rowId)
        .order('occurred_at', { ascending: false })
        .limit(limit),
    ) ?? []
  );
}
