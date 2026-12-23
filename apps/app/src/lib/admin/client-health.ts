/**
 * "Client health" (Arnav, 24 Dec 2026): what our team sees about a client's QuickBooks and Stripe, and which
 * clients need help. Pure: status, times and reasons only, never a client's numbers.
 */
import { effectiveInviteStatus, readsByItself, type InviteWithCompany, type Row } from '@stratiq/db';
import { onboardingStage } from '@/lib/onboarding/summary';
import { progressLabel, type Progress } from '@/lib/onboarding/steps';
import { APPROVAL_WARNING_MS, matchLine, quickBooksStatusView } from '@/lib/quickbooks/status';
import { stripeStatusView } from '@/lib/stripe-data/status';

export const SOURCES = ['quickbooks', 'stripe'] as const;
export type Source = (typeof SOURCES)[number];
export const SOURCE_NAMES: Record<Source, string> = { quickbooks: 'QuickBooks', stripe: 'Stripe' };

export type ConnectionRow = Pick<
  Row<'connections'>,
  'company_id' | 'source' | 'status' | 'last_synced_at' | 'disconnected_at' | 'refresh_token_expires_at'
>;
export type SyncRow = Pick<
  Row<'sync_runs'>,
  'id' | 'company_id' | 'source' | 'kind' | 'status' | 'counts' | 'error' | 'started_at' | 'finished_at'
>;

export type Tone = 'neutral' | 'blue' | 'green' | 'amber' | 'red';

export interface SourceHealth {
  source: Source;
  label: string;
  tone: Tone;
  lastSyncedAt: string | null;
  /** What is wrong and what to do about it, or null when nothing is. */
  problem: string | null;
  canRefresh: boolean;
}

const HOUR_MS = 3600_000;
/** A sync still running after this long has almost surely died: the longest first load takes minutes. */
const STUCK_AFTER_MS = 3 * HOUR_MS;
/** How long an invite, a lead or an onboarding step may sit before it is worth a call. */
const QUIET_MS = 3 * 24 * HOUR_MS;

/** One source of one client, from its connection and its newest sync. */
export function sourceHealth(
  source: Source,
  connection: ConnectionRow | null,
  latestRun: SyncRow | null,
  nowMs: number,
): SourceHealth {
  const name = SOURCE_NAMES[source];
  const view = (source === 'quickbooks' ? quickBooksStatusView : stripeStatusView)(
    connection,
    latestRun,
    nowMs,
  );
  const base = { source, lastSyncedAt: view.lastSyncedAt, canRefresh: view.canRefresh };

  if (connection?.status === 'error')
    return {
      ...base,
      label: 'Needs reconnecting',
      tone: 'red',
      problem: `${name} stopped letting us read it. Only the client can fix this: ask them to connect ${name} again on their Connections page.`,
    };
  switch (view.state) {
    case 'not-connected':
      return { ...base, label: 'Not connected', tone: 'neutral', problem: null };
    case 'disconnected':
      return {
        ...base,
        label: 'Disconnected',
        tone: 'amber',
        problem: `${name} is disconnected, so it no longer updates. Only the client can connect it again.`,
      };
    case 'reading':
    case 'refreshing': {
      const stuck = latestRun && nowMs - Date.parse(latestRun.started_at) > STUCK_AFTER_MS;
      return {
        ...base,
        label: view.chip.label,
        tone: stuck ? 'red' : 'blue',
        problem: stuck ? `A ${name} sync is still running after 3 hours. It has probably stopped.` : null,
      };
    }
    case 'out-of-date':
      return {
        ...base,
        label: 'Out of date',
        tone: 'red',
        problem:
          latestRun?.status === 'failed'
            ? `The last ${name} sync failed. Try Refresh now.`
            : `${name} hasn’t been read for more than a day. Try Refresh now.`,
      };
    default: {
      const expires = source === 'quickbooks' && connection?.refresh_token_expires_at;
      const expiring = expires && Date.parse(expires) - nowMs < APPROVAL_WARNING_MS;
      const match = source === 'quickbooks' ? matchLine(latestRun?.counts) : null;
      const problem = expiring
        ? 'Intuit’s approval to read QuickBooks runs out soon. Ask the client to connect QuickBooks again.'
        : match && !match.startsWith('matches')
          ? match
          : null;
      return { ...base, label: 'Connected', tone: problem ? 'amber' : 'green', problem };
    }
  }
}

/** Both sources of one client. `runs` may hold every client's, in any order. */
export function clientHealth(
  companyId: string,
  connections: readonly ConnectionRow[],
  runs: readonly SyncRow[],
  nowMs: number,
): SourceHealth[] {
  return SOURCES.map((source) => {
    const mine = (row: { company_id: string; source: string }) =>
      row.company_id === companyId && row.source === source;
    const latest = runs
      .filter(mine)
      .reduce<SyncRow | null>((a, b) => (a && a.started_at >= b.started_at ? a : b), null);
    return sourceHealth(source, connections.find(mine) ?? null, latest, nowMs);
  });
}

export interface AttentionInput {
  companies: Pick<Row<'companies'>, 'id' | 'name' | 'status' | 'onboarding_completed_at'>[];
  connections: ConnectionRow[];
  runs: SyncRow[];
  invites: Pick<
    InviteWithCompany,
    'id' | 'email' | 'company_id' | 'status' | 'expires_at' | 'sent_at' | 'created_at' | 'company'
  >[];
  progress: (Progress & { company_id: string; updated_at: string })[];
  leads: Pick<Row<'leads'>, 'id' | 'name' | 'company' | 'status' | 'created_at'>[];
}

export interface AttentionItem {
  key: string;
  who: string;
  what: string;
  href: string;
  tone: 'red' | 'amber' | 'blue';
}

const ORDER = { red: 0, amber: 1, blue: 2 };

/** Who needs our team, worst first. A client we paused or closed is left out. */
export function attentionList(input: AttentionInput, nowMs: number): AttentionItem[] {
  const items: AttentionItem[] = [];
  const quiet = (iso: string) => nowMs - Date.parse(iso) > QUIET_MS;
  const open = input.companies.filter((c) => readsByItself(c.status));

  for (const company of open) {
    const at = { who: company.name, href: `/admin/clients/${company.id}` };
    const broken = clientHealth(company.id, input.connections, input.runs, nowMs).filter((h) => h.problem);
    for (const h of broken)
      items.push({
        ...at,
        key: `${company.id}:${h.source}`,
        what: h.problem ?? '',
        tone: h.tone === 'red' ? 'red' : 'amber',
      });

    const steps = input.progress.find((p) => p.company_id === company.id);
    if (broken.length === 0 && steps && onboardingStage(company) === 'in-progress' && quiet(steps.updated_at))
      items.push({
        ...at,
        key: `${company.id}:onboarding`,
        what: `Hasn’t moved in onboarding for 3 days. ${progressLabel(steps)}.`,
        tone: 'amber',
      });
  }

  const openIds = new Set(open.map((c) => c.id));
  for (const invite of input.invites) {
    const status = effectiveInviteStatus(invite, new Date(nowMs));
    if ((status !== 'expired' && status !== 'not-sent') || !openIds.has(invite.company_id)) continue;
    const replaced = input.invites.some(
      (other) =>
        other.company_id === invite.company_id &&
        other.email === invite.email &&
        other.created_at > invite.created_at,
    );
    if (replaced) continue;
    items.push({
      key: invite.id,
      who: invite.company?.name ?? invite.email,
      what:
        status === 'expired'
          ? `The invite to ${invite.email} ran out. Send it again or cancel it.`
          : `The invite to ${invite.email} wasn’t sent. Send it now.`,
      href: `/admin/clients/${invite.company_id}`,
      tone: 'amber',
    });
  }

  for (const lead of input.leads)
    if (lead.status === 'new' && quiet(lead.created_at))
      items.push({
        key: lead.id,
        who: lead.company,
        what: `${lead.name} asked for access more than 3 days ago and nobody has answered.`,
        href: `/admin/leads/${lead.id}`,
        tone: 'blue',
      });

  return items.sort((a, b) => ORDER[a.tone] - ORDER[b.tone]);
}
