import { deleteChat, openChat } from '@/lib/nova/chats';
import { memberChatsDeps, respond } from '@/lib/nova/chats-deps';
import { crossSite, refusedCrossSite } from '@/lib/nova/request-guard';

/**
 * `GET /api/nova/chats/:id` · Reopen a chat: its questions and saved answers (S11.4.1).
 * `DELETE /api/nova/chats/:id` · "Delete this chat": hidden at once, kept 30 days. Only the person's own.
 */
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  return respond(async () => openChat(await memberChatsDeps(), id));
}

export async function DELETE(request: Request, { params }: Ctx) {
  if (crossSite(request)) return refusedCrossSite();
  const { id } = await params;
  return respond(async () => deleteChat(await memberChatsDeps(), id));
}
