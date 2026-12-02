import 'server-only';
/**
 * S11.4.5 (chunk J) · The feedback route's wiring for the signed-in person: their own client checks the
 * answer is in one of their shown chats (the database's policies decide what they can see); the server's
 * client acting for them (`x-sq-actor`) saves the thumb, and the database checks it all again (pgTAP 0021).
 */
import { reviewWrites } from '@stratiq/db';
import { getSession } from '@/lib/auth/session';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { FeedbackDeps } from './feedback';

const unreachable = (): never => {
  throw new Error('nova-feedback: the database was used before the person was checked');
};

export async function memberFeedbackDeps(): Promise<FeedbackDeps> {
  const session = await getSession();
  const companyId = session?.membership?.company_id ?? null;
  const member = session ? { userId: session.user.id, companyId } : null;
  // Refused before any database client is made (feedback.ts checks the person first).
  if (!member || !companyId) return { member, ownsAnswer: unreachable, save: unreachable };

  const userDb = await createClient();
  const serverDb = createAdminClient({ userId: member.userId, context: await requestContext() });
  const writes = reviewWrites(serverDb);
  return {
    member,
    async ownsAnswer(c, { userId, messageId }) {
      const m = await userDb
        .from('conversation_messages')
        .select('id, conversation_id')
        .eq('company_id', c)
        .eq('id', messageId)
        .eq('role', 'assistant')
        .maybeSingle();
      if (m.error) throw new Error('The answer could not be read');
      if (!m.data) return false;
      const chat = await userDb
        .from('conversations')
        .select('id')
        .eq('company_id', c)
        .eq('id', m.data.conversation_id)
        .eq('user_id', userId)
        .is('hidden_at', null)
        .maybeSingle();
      if (chat.error) throw new Error('The chat could not be read');
      return !!chat.data;
    },
    save: (input) => writes.saveFeedback(input),
  };
}
