import 'server-only';
/**
 * S11.4.1 · The earlier-chats routes' wiring for the signed-in person: their own client for reads (the
 * database's policies decide), the server's client acting for them for delete and bring back.
 */
import { reviewReads } from '@stratiq/db';
import { conversationReads, conversationWrites } from '@stratiq/db/conversations';
import { getSession } from '@/lib/auth/session';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { ChatsDeps, ChatsResult } from './chats';

const signedOut: ChatsDeps['reads'] & ChatsDeps['writes'] = new Proxy({} as never, {
  get() {
    throw new Error('nova-chats: the database was used before the person was checked');
  },
});

export async function memberChatsDeps(): Promise<ChatsDeps> {
  const session = await getSession();
  const companyId = session?.membership?.company_id ?? null;
  const member = session ? { userId: session.user.id, companyId } : null;
  // Refused before any database client is made (chats.ts checks the person first).
  if (!member || !companyId) return { member, reads: signedOut, writes: signedOut };

  const userDb = await createClient();
  const serverDb = createAdminClient({ userId: member.userId, context: await requestContext() });
  const reads = conversationReads(userDb);
  const writes = conversationWrites(serverDb);
  return {
    member,
    reads: {
      conversations: (c, o) => reads.conversations(c, o),
      messages: (c, id) => reads.messages(c, id),
      ratings: (c, u, ids) =>
        reviewReads(userDb)
          .ratings(c, u, ids)
          .catch((e: unknown) => {
            // The chat still opens without its thumbs (chats.ts); the failure is logged without detail.
            console.error('nova-chats: the thumbs on a chat could not be read');
            throw e;
          }),
      async isOwn(c, o) {
        let q = userDb
          .from('conversations')
          .select('id')
          .eq('company_id', c)
          .eq('id', o.conversationId)
          .eq('user_id', o.userId);
        q = o.hidden ? q.not('hidden_at', 'is', null) : q.is('hidden_at', null);
        const { data, error } = await q.maybeSingle();
        if (error) throw new Error('The chat could not be read');
        return !!data;
      },
    },
    writes: {
      hideConversation: (i) => writes.hideConversation(i),
      restoreConversation: (i) => writes.restoreConversation(i),
    },
  };
}

/** A result as a JSON response. Database failures become a plain 500 with no detail. */
export async function respond<T>(run: () => Promise<ChatsResult<T>>): Promise<Response> {
  try {
    const r = await run();
    return Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    console.error('nova-chats: a chat read or write failed');
    return Response.json(
      {
        ok: false,
        code: 'internal',
        message: 'Your chats couldn’t be loaded. Please try again in a moment.',
      },
      { status: 500 },
    );
  }
}
