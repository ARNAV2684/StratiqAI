'use client';

import { Button, Card, Page, PageHeader, StatusPill, formatDate, useToast } from '@stratiq/ui';
import { invites } from '../../mock-data';

const tone = { Sent: 'info', Accepted: 'good', Expired: 'neutral' } as const;

export default function InvitesPage() {
  const { toast } = useToast();
  return (
    <Page>
      <PageHeader
        title="Invites"
        description="Invite links sent to new clients. A link lasts 7 days; the founder sets their own password."
      />
      <Card>
        <div className="sq-table">
          <div className="sq-table__scroll" role="region" aria-label="Invites table" tabIndex={0}>
            <table>
              <caption className="sq-sr-only">Invites</caption>
              <thead>
                <tr>
                  <th scope="col">Email</th>
                  <th scope="col">Company</th>
                  <th scope="col">Sent</th>
                  <th scope="col">Expires</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invites.map((invite) => (
                  <tr key={invite.id}>
                    <td>{invite.email}</td>
                    <td>{invite.company}</td>
                    <td>{formatDate(invite.sent)}</td>
                    <td>{formatDate(invite.expires)}</td>
                    <td>
                      <StatusPill tone={tone[invite.status]}>{invite.status}</StatusPill>
                    </td>
                    <td>
                      {invite.status === 'Accepted' ? (
                        <span className="sq-muted">None</span>
                      ) : (
                        <span className="flex gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => toast(`A new invite was sent to ${invite.email}.`)}
                          >
                            Resend<span className="sq-sr-only"> to {invite.email}</span>
                          </Button>
                          {invite.status === 'Sent' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                toast(`The invite for ${invite.email} no longer works.`, { tone: 'info' })
                              }
                            >
                              Revoke<span className="sq-sr-only"> the invite for {invite.email}</span>
                            </Button>
                          ) : null}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </Page>
  );
}
