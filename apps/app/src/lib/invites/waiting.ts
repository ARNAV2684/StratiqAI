import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

export interface WaitingInvite {
  id: string;
  role: string;
  company: { id: string; name: string } | null;
}

/**
 * The open invites sent to a signed-in person's own address, oldest first (SEC2.E). Read with the server's
 * key, because the person isn't in those companies yet: call it only with the verified session's user.
 */
export async function listWaitingInvites(user: { id: string; email: string }): Promise<WaitingInvite[]> {
  if (!user.email) return [];
  const { data, error } = await createAdminClient({ userId: user.id })
    .from('invites')
    .select('id, role, company:companies(id, name)')
    .eq('email', user.email.toLowerCase())
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: true });
  if (error) console.error(`invites: waiting invites could not be read (${error.code})`);
  return data ?? [];
}
