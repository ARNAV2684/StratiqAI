import { listChats } from '@/lib/nova/chats';
import { memberChatsDeps, respond } from '@/lib/nova/chats-deps';

/** `GET /api/nova/chats` · The signed-in person's own earlier chats, newest first (S11.4.1). */
export const dynamic = 'force-dynamic';

export async function GET() {
  return respond(async () => listChats(await memberChatsDeps()));
}
