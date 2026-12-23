/** Security sprint SEC2.E · What the owner, an admin and the Advisor (CFO) each see on the Team page. */
import { renderToString } from 'react-dom/server';
import type { CompanyRole } from '@stratiq/db';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./actions', () => ({
  cancelTeamInviteAction: async () => {},
  inviteTeammateAction: async () => ({}),
  leaveCompanyAction: async () => {},
  removeAdvisorAction: async () => {},
}));
const { TeamView } = await import('./team-view');

const LINK = 'https://app.example/accept-invites';
const page = (myRole: CompanyRole) =>
  renderToString(
    <TeamView
      company="Acme"
      canInvite
      myRole={myRole}
      members={[
        { id: 'o', name: 'Olga', email: 'olga@acme.test', role: 'Owner', you: myRole === 'owner' },
        {
          id: 'c',
          name: 'Casey',
          email: 'casey@cfo.test',
          role: 'Advisor (CFO)',
          advisor: true,
          you: myRole === 'advisor',
        },
      ]}
      invites={[
        {
          id: 'i',
          email: 'pat@cfo.test',
          role: 'Advisor (CFO)',
          canCancel: myRole === 'owner',
          shareLink: LINK,
        },
      ]}
    />,
  );

describe('the Team page and the Advisor (CFO) (SEC2.E)', () => {
  it('the owner can invite, remove (asked first) and cancel, and gets the link when no email went out', () => {
    const html = page('owner');
    expect(html).toContain('value="advisor"');
    expect(html).toContain('Casey will stop seeing Acme at once. Remove them?');
    expect(html).toContain('Yes, remove');
    expect(html).toContain('Cancel invite');
    expect(html).toContain(LINK);
    expect(html).not.toContain('Leave this company');
  });

  it('the advisor can only leave, and is asked first', () => {
    const html = page('advisor');
    expect(html).toContain('Leave this company');
    expect(html).toContain('You will stop seeing Acme at once.');
    expect(html).not.toContain('Yes, remove');
    expect(html).not.toContain('value="advisor"');
    expect(html).not.toContain('Cancel invite');
  });

  it('an admin can do none of it', () => {
    const html = page('admin');
    for (const words of ['value="advisor"', 'Yes, remove', 'Leave this company', 'Cancel invite'])
      expect(html).not.toContain(words);
  });
});
