import Link from 'next/link';
import {
  COMPANY_ROLE_LABELS,
  effectiveInviteStatus,
  isCompanyRole,
  type InviteWithCompany,
} from '@stratiq/db';
import { ActionForm } from '@/components/action-form';
import { cancelInviteAction, resendInviteAction } from '@/app/admin/(console)/actions';
import { a, formatDate, StatusBadge } from './ui';

const STATUS_LABELS: Record<string, string> = {
  'not-sent': 'Not sent',
  pending: 'Waiting',
  accepted: 'Accepted',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

/** Invites with their status and, for staff who may, "Send again" and "Cancel" (S3.4.5). */
export function InvitesTable({
  invites,
  canManage,
  showCompany = true,
}: {
  invites: InviteWithCompany[];
  canManage: boolean;
  showCompany?: boolean;
}) {
  const now = new Date();
  if (invites.length === 0) return <p className={`mt-3 text-sm ${a.muted}`}>No invites yet.</p>;
  return (
    <table className="mt-3 w-full border-collapse" data-testid="invites-table">
      <thead>
        <tr>
          <th className={a.th}>Email</th>
          {showCompany ? <th className={a.th}>Company</th> : null}
          <th className={a.th}>Role</th>
          <th className={a.th}>Status</th>
          <th className={a.th}>Sent (UTC)</th>
          <th className={a.th}>Open until (UTC)</th>
          {canManage ? <th className={a.th}>Actions</th> : null}
        </tr>
      </thead>
      <tbody>
        {invites.map((invite) => {
          const status = effectiveInviteStatus(invite, now);
          const open = status === 'pending' || status === 'not-sent' || status === 'expired';
          return (
            <tr key={invite.id} data-invite-email={invite.email} data-invite-status={status}>
              <td className={a.td}>{invite.email}</td>
              {showCompany ? (
                <td className={a.td}>
                  {invite.company ? (
                    <Link href={`/admin/clients/${invite.company.id}`} className={a.link}>
                      {invite.company.name}
                    </Link>
                  ) : (
                    '—'
                  )}
                </td>
              ) : null}
              <td className={a.td}>
                {isCompanyRole(invite.role) ? COMPANY_ROLE_LABELS[invite.role] : invite.role}
              </td>
              <td className={a.td}>
                <StatusBadge status={status} label={STATUS_LABELS[status]} />
              </td>
              <td className={a.td}>
                {formatDate(invite.sent_at)}
                {invite.send_count > 1 ? (
                  <div className={`text-xs ${a.muted}`}>sent {invite.send_count} times</div>
                ) : null}
              </td>
              <td className={a.td}>{status === 'accepted' ? '—' : formatDate(invite.expires_at)}</td>
              {canManage ? (
                <td className={a.td}>
                  {open ? (
                    <div className="flex flex-wrap gap-2">
                      <ActionForm
                        action={resendInviteAction}
                        submitLabel={status === 'not-sent' ? 'Send' : 'Send again'}
                        pendingLabel="Sending…"
                        className="space-y-1"
                        buttonClassName={a.buttonQuiet}
                      >
                        <input type="hidden" name="invite_id" value={invite.id} />
                      </ActionForm>
                      <ActionForm
                        action={cancelInviteAction}
                        submitLabel="Cancel"
                        pendingLabel="Cancelling…"
                        className="space-y-1"
                        buttonClassName={a.buttonDanger}
                      >
                        <input type="hidden" name="invite_id" value={invite.id} />
                      </ActionForm>
                    </div>
                  ) : (
                    <span className={a.muted}>—</span>
                  )}
                </td>
              ) : null}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
