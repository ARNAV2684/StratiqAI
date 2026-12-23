import {
  COMPANY_ROLE_LABELS,
  effectiveInviteStatus,
  isCompanyRole,
  listCompanyMembers,
  listInvites,
  roleAtLeast,
} from '@stratiq/db';
import { requireOnboardedMember } from '@/lib/auth/session';
import { acceptInvitesUrl } from '@/lib/invites/send';
import { createClient } from '@/lib/supabase/server';
import { TeamView } from './team-view';

/** The company's team, read for the signed-in member (S3.2.6). Only an owner or admin sees the open invites. */
export async function Team({ heading }: { heading?: boolean }) {
  const session = await requireOnboardedMember();
  const supabase = await createClient();
  const canInvite = roleAtLeast(session.membership.role, 'admin');
  const companyId = session.membership.company_id;
  const [members, invites] = await Promise.all([
    listCompanyMembers(supabase, companyId),
    canInvite ? listInvites(supabase, { companyId }) : Promise.resolve([]),
  ]);
  const now = new Date();
  return (
    <TeamView
      heading={heading}
      company={session.membership.company.name}
      canInvite={canInvite}
      myRole={session.membership.role}
      members={members.map((m) => ({
        id: m.user_id,
        name: m.full_name,
        email: m.email,
        role: COMPANY_ROLE_LABELS[m.role],
        advisor: m.role === 'advisor',
        you: m.user_id === session.user.id,
      }))}
      invites={invites
        .filter((i) => ['pending', 'not-sent'].includes(effectiveInviteStatus(i, now)))
        .map((i) => ({
          id: i.id,
          email: i.email,
          role: isCompanyRole(i.role) ? COMPANY_ROLE_LABELS[i.role] : i.role,
          canCancel: i.role !== 'advisor' || session.membership.role === 'owner',
          // Someone with a login whose email couldn't go: the link is shared by hand (SEC2.E).
          shareLink: i.invited_user_id && !i.sent_at ? acceptInvitesUrl() : undefined,
        }))}
    />
  );
}
