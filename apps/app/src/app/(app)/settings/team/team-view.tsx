import { StatusChip } from '@stratiq/ui/nova';
import { ActionForm } from '@/components/action-form';
import { buttonPrimary, buttonQuiet, input, label } from '@/components/styles';
import { cancelTeamInviteAction, inviteTeammateAction } from './actions';

export interface TeamMember {
  id: string;
  name: string | null;
  email: string;
  role: string;
  you: boolean;
}

export interface TeamInvite {
  id: string;
  email: string;
  role: string;
}

/** The team (S3.2.6): who can open the company, the invite form, and the invites still open. */
export function TeamView({
  company,
  members,
  invites,
  canInvite,
  heading = true,
}: {
  company: string;
  members: TeamMember[];
  invites: TeamInvite[];
  /** Owners and admins invite; everyone else sees the form greyed out, with the note (S9.1.1). */
  canInvite: boolean;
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
              <li key={m.id} data-member={m.email}>
                <span className="who" aria-hidden="true">
                  {(m.name || m.email).charAt(0).toUpperCase()}
                </span>
                <span className="name">
                  {m.name || m.email}
                  {m.you ? ' (you)' : ''}
                  {m.name && <small>{m.email}</small>}
                </span>
                <StatusChip>{m.role}</StatusChip>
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
                <InviteFields />
              </ActionForm>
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

function InviteFields() {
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
        </select>
      </div>
    </div>
  );
}
