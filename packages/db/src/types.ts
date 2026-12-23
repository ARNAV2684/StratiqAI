import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/** A Supabase client typed against our schema. */
export type Db = SupabaseClient<Database>;

type PublicTables = Database['public']['Tables'];
export type TableName = keyof PublicTables;
export type Row<T extends TableName> = PublicTables[T]['Row'];
export type Insert<T extends TableName> = PublicTables[T]['Insert'];
export type Update<T extends TableName> = PublicTables[T]['Update'];

// The database stores these as text with a check constraint. The lists here mirror those checks.
// `advisor`: a fractional CFO working for the company, ranked with an admin (SEC2.D, ADR-0107).
export const COMPANY_ROLES = ['owner', 'advisor', 'admin', 'member', 'viewer'] as const;
export type CompanyRole = (typeof COMPANY_ROLES)[number];

export const STAFF_ROLES = ['admin', 'sales', 'support'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const LEAD_STAGES = ['pre-seed', 'seed', 'series-a', 'series-b-plus', 'other'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_STATUSES = ['new', 'contacted', 'closed-won', 'lost'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const PLAN_CODES = ['design-partner', 'early-bird', 'standard'] as const;
export type PlanCode = (typeof PLAN_CODES)[number];

export const INVITE_STATUSES = ['pending', 'accepted', 'cancelled', 'expired'] as const;
export type InviteStatus = (typeof INVITE_STATUSES)[number];

export const COMPANY_STATUSES = ['invited', 'onboarding', 'active', 'paused', 'closed'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

/**
 * Whether StratiqAI may read this company's books without being asked (the nightly sync, a change QuickBooks
 * or Stripe tells us about). Our team turns it off by pausing or closing a client (24 Dec 2026).
 */
export const readsByItself = (status: string | null | undefined): boolean =>
  status !== 'paused' && status !== 'closed';

const ROLE_RANK: Record<CompanyRole, number> = { owner: 4, advisor: 3, admin: 3, member: 2, viewer: 1 };

/** True when `role` is `atLeast` or higher (owner > advisor = admin > member > viewer). Mirrors `private.has_role`. */
export function roleAtLeast(role: string | null | undefined, atLeast: CompanyRole): boolean {
  const rank = ROLE_RANK[role as CompanyRole] ?? 0;
  return rank >= ROLE_RANK[atLeast];
}

const isOneOf =
  <T extends string>(list: readonly T[]) =>
  (value: unknown): value is T =>
    typeof value === 'string' && (list as readonly string[]).includes(value);

export const isCompanyRole = isOneOf(COMPANY_ROLES);
export const isStaffRole = isOneOf(STAFF_ROLES);
export const isLeadStage = isOneOf(LEAD_STAGES);
export const isLeadStatus = isOneOf(LEAD_STATUSES);
export const isPlanCode = isOneOf(PLAN_CODES);

/** Plain-English labels, used by the admin console and emails. */
export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  'pre-seed': 'Pre-seed',
  seed: 'Seed',
  'series-a': 'Series A',
  'series-b-plus': 'Series B or later',
  other: 'Other',
};
export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  'closed-won': 'Closed (won)',
  lost: 'Lost',
};
export const PLAN_LABELS: Record<PlanCode, string> = {
  'design-partner': 'Design Partner',
  'early-bird': 'Early Bird',
  standard: 'Standard',
};
export const COMPANY_ROLE_LABELS: Record<CompanyRole, string> = {
  owner: 'Owner',
  advisor: 'Advisor (CFO)',
  admin: 'Admin',
  member: 'Member',
  viewer: 'Viewer',
};
