import Link from 'next/link';
import {
  COMPANY_ROLE_LABELS,
  effectiveInviteStatus,
  isCompanyRole,
  listCompanyMembers,
  listInvites,
  roleAtLeast,
} from '@stratiq/db';
import { ActionForm } from '@/components/action-form';
import { buttonPrimary, buttonQuiet, card, input, label, link, muted, td, th } from '@/components/styles';
import { requireOnboardedMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { cancelTeamInviteAction, inviteTeammateAction } from './actions';

export default async function TeamSettingsPage() {
  const session = await requireOnboardedMember();
  const supabase = await createClient();
  const canInvite = roleAtLeast(session.membership.role, 'admin');
  const companyId = session.membership.company_id;
  const [members, invites] = await Promise.all([
    listCompanyMembers(supabase, companyId),
    canInvite ? listInvites(supabase, { companyId }) : Promise.resolve([]),
  ]);
  const now = new Date();
  const open = invites.filter((i) => ['pending', 'not-sent'].includes(effectiveInviteStatus(i, now)));

  return (
    <main className="max-w-3xl p-8">
      <p className="text-sm">
        <Link href="/settings" className={link}>
          Settings
        </Link>{' '}
        / Team
      </p>
      <h1 className="mt-1 text-2xl font-semibold">Team</h1>
      <p className={`mt-1 ${muted}`}>
        The people who can open {session.membership.company.name} in StratiqAI.
      </p>

      <section className={`mt-6 ${card}`} aria-labelledby="members-heading">
        <h2 id="members-heading" className="font-semibold">
          Members
        </h2>
        <table className="mt-3 w-full border-collapse">
          <thead>
            <tr className="border-b border-rule">
              <th className={th}>Person</th>
              <th className={th}>Role</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.user_id} className="border-b border-rule" data-member={m.email}>
                <td className={td}>
                  {m.full_name ? `${m.full_name} · ` : ''}
                  {m.email}
                  {m.user_id === session.user.id ? ' (you)' : ''}
                </td>
                <td className={td}>{COMPANY_ROLE_LABELS[m.role]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {canInvite ? (
        <>
          <section className={`mt-6 ${card}`} aria-labelledby="invite-heading">
            <h2 id="invite-heading" className="font-semibold">
              Invite a teammate
            </h2>
            <p className={`mt-1 mb-4 text-sm ${muted}`}>
              They get an email with a link to choose their own password. Members can use everything; viewers
              can look but not change anything.
            </p>
            <ActionForm action={inviteTeammateAction} submitLabel="Send invite" pendingLabel="Sending…">
              <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
                <div>
                  <label htmlFor="invite-email" className={label}>
                    Work email
                  </label>
                  <input id="invite-email" name="email" type="email" required className={`mt-1 ${input}`} />
                </div>
                <div>
                  <label htmlFor="invite-role" className={label}>
                    Role
                  </label>
                  <select id="invite-role" name="role" defaultValue="member" className={`mt-1 ${input}`}>
                    <option value="member">Member</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
              </div>
            </ActionForm>
          </section>

          <section className={`mt-6 ${card}`} aria-labelledby="open-invites-heading">
            <h2 id="open-invites-heading" className="font-semibold">
              Open invites
            </h2>
            {open.length === 0 ? (
              <p className={`mt-2 text-sm ${muted}`}>No open invites.</p>
            ) : (
              <ul className="mt-2 divide-y divide-rule">
                {open.map((i) => (
                  <li key={i.id} className="flex items-center gap-4 py-2 text-sm" data-invite={i.email}>
                    <span className="flex-1">
                      {i.email} · {isCompanyRole(i.role) ? COMPANY_ROLE_LABELS[i.role] : i.role}
                    </span>
                    <form action={cancelTeamInviteAction}>
                      <input type="hidden" name="invite_id" value={i.id} />
                      <button type="submit" className={buttonQuiet}>
                        Cancel invite
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        // S9.1.1 (Arnav, 30 Nov 2026): Viewers and Members see the invite greyed out, with the note.
        <section className={`mt-6 ${card}`} aria-labelledby="invite-heading">
          <h2 id="invite-heading" className="font-semibold">
            Invite a teammate
          </h2>
          <fieldset disabled className="mt-4 opacity-60" aria-describedby="invite-read-only">
            <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
              <div>
                <label htmlFor="invite-email" className={label}>
                  Work email
                </label>
                <input id="invite-email" type="email" className={`mt-1 ${input}`} />
              </div>
              <div>
                <label htmlFor="invite-role" className={label}>
                  Role
                </label>
                <select id="invite-role" defaultValue="member" className={`mt-1 ${input}`}>
                  <option value="member">Member</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>
            </div>
            <button type="button" className={`mt-4 ${buttonPrimary}`}>
              Send invite
            </button>
          </fieldset>
          <p id="invite-read-only" className={`mt-3 text-sm ${muted}`}>
            Only an owner or admin can invite teammates.
          </p>
        </section>
      )}
    </main>
  );
}
