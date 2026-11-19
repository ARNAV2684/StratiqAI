import { listInvites } from '@stratiq/db';
import { InvitesTable } from '@/components/admin/invites-table';
import { a } from '@/components/admin/ui';
import { requireStaff } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

/** Invite management (S3.4.5): every invite, its status, send again, cancel. */
export default async function InvitesPage() {
  const session = await requireStaff();
  const invites = await listInvites(await createClient());
  return (
    <main>
      <h1 className={a.h1}>Invites</h1>
      <p className={`mt-1 ${a.muted}`}>
        An invite stays open for 7 days. The link in each email works once and for 24 hours; &quot;Send
        again&quot; sends a fresh link and restarts the 7 days.
      </p>
      <InvitesTable invites={invites} canManage={session.staffRole !== 'support'} />
    </main>
  );
}
