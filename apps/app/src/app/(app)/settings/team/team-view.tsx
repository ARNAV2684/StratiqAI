import type { CompanyRole } from '@stratiq/db';
import { StatusChip } from '@stratiq/ui/nova';
import { ActionForm } from '@/components/action-form';
import { ConfirmAction } from '@/components/confirm-action';
import { CopyLink } from '@/components/copy-link';
import { buttonPrimary, buttonQuiet, input, label } from '@/components/styles';
import {
  cancelTeamInviteAction,
  inviteTeammateAction,
  leaveCompanyAction,
  removeAdvisorAction,
} from './actions';

export interface TeamMember {
  id: string;
  name: string | null;
  email: string;
  role: string;
  you: boolean;
  /** An Advisor (CFO): the owner may remove them, and they may leave (SEC2.E). */
  advisor?: boolean;
}

export interface TeamInvite {
  id: string;
  email: string;
  role: string;
  /** Only the owner cancels an Advisor (CFO) invite. */
  canCancel?: boolean;
  /** Set when no email went out: the link the inviter shares by hand. It opens nothing for anyone else. */
  shareLink?: string;
}

/** The team (S3.2.6): who can open the company, the invite form, and the invites still open. */
export function TeamView({
  company,
  members,
  invites,
  canInvite,
  myRole,
  heading = true,
}: {
  company: string;
  members: TeamMember[];
  invites: TeamInvite[];
  /** Owners and admins invite; everyone else sees the form greyed out, with the note (S9.1.1). */
  canInvite: boolean;
  /** The signed-in person's role here: the owner invites and removes an Advisor (CFO); an advisor can leave. */
  myRole?: CompanyRole;
  /** The "Team" heading, when the page's title isn't already "Team". */
  heading?: boolean;
}) {
  return (
    <>
      <div className="sec">
        {heading && <h2>Team</h2>}
        <p className="sub">The people who can open {company} in StratiqAI.</p>
      </div>
      <div className="row" style={{ ['--c' as string]: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <section className="panel card" aria-labelledby="members-heading">
          <h2 id="members-heading">Members</h2>
          <ul className="lines mt-2xs">
            {members.map((m) => (
              <li key={m.id} className="flex-wrap sm:flex-nowrap" data-member={m.email}>
                <span className="who" aria-hidden="true">
                  {(m.name || m.email).charAt(0).toUpperCase()}
                </span>
                <span className="name">
                  {m.name || m.email}
                  {m.you ? ' (you)' : ''}
                  {m.name && <small>{m.email}</small>}
                </span>
                <StatusChip>{m.role}</StatusChip>
                {m.advisor && myRole === 'owner' && !m.you && (
                  <ConfirmAction
                    label="Remove"
                    question={`${m.name ?? m.email} will stop seeing ${company} at once. Remove them?`}
                    confirm="Yes, remove"
                    action={removeAdvisorAction}
                    fields={{ user_id: m.id }}
                  />
                )}
                {m.advisor && m.you && (
                  <ConfirmAction
                    label="Leave this company"
                    question={`You will stop seeing ${company} at once. To come back, the owner has to invite you again.`}
                    confirm="Yes, leave"
                    action={leaveCompanyAction}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel card" aria-labelledby="invite-heading">
          <h2 id="invite-heading">Invite a teammate</h2>
          {canInvite ? (
            <>
              <p className="sub mb-sm">
                They get an email with a link to choose their own password. Members can use everything;
                viewers can look but not change anything.
              </p>
              <ActionForm action={inviteTeammateAction} submitLabel="Send invite" pendingLabel="Sending…">
                <InviteFields advisor={myRole === 'owner'} />
              </ActionForm>
              {myRole === 'owner' && (
                <p className="sub mt-sm" data-slot="advisor-note">
                  Working with a fractional CFO? Invite them as Advisor (CFO). They can do what an admin can,
                  but can&apos;t change the owner or the plan. Only you can invite one, and either of you can
                  end it here.
                </p>
              )}
              <h3 className="mt-lg text-md font-semibold">Open invites</h3>
              {invites.length === 0 ? (
                <p className="sub mt-2xs">No open invites.</p>
              ) : (
                <ul className="lines">
                  {invites.map((i) => (
                    <li key={i.id} data-invite={i.email}>
                      <span className="name">
                        {i.email}
                        <small>{i.role}</small>
                        {i.shareLink && (
                          <small data-slot="share-invite">
                            No email was sent. Send them this link: they sign in with their usual login to
                            accept. <CopyLink url={i.shareLink} />
                          </small>
                        )}
                      </span>
                      {i.canCancel !== false && (
                        <form action={cancelTeamInviteAction}>
                          <input type="hidden" name="invite_id" value={i.id} />
                          <button type="submit" className={buttonQuiet}>
                            Cancel invite
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            // S9.1.1 (Arnav, 30 Nov 2026): Viewers and Members see the invite greyed out, with the note.
            <>
              <fieldset disabled className="mt-sm opacity-60" aria-describedby="invite-read-only">
                <InviteFields />
                <button type="button" className={`mt-4 ${buttonPrimary}`}>
                  Send invite
                </button>
              </fieldset>
              <p id="invite-read-only" className="sub mt-sm">
                Only an owner or admin can invite teammates.
              </p>
            </>
          )}
        </section>
      </div>
    </>
  );
}

function InviteFields({ advisor = false }: { advisor?: boolean }) {
  return (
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
          {advisor && <option value="advisor">Advisor (CFO)</option>}
        </select>
      </div>
    </div>
  );
}
