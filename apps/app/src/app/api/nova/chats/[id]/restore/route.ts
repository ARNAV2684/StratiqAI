import { restoreChat } from '@/lib/nova/chats';
import { memberChatsDeps, respond } from '@/lib/nova/chats-deps';
import { crossSite, refusedCrossSite } from '@/lib/nova/request-guard';

/** `POST /api/nova/chats/:id/restore` · Bring back a deleted chat within its 30 days (S11.4.1). */
export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (crossSite(request)) return refusedCrossSite();
  const { id } = await params;
  return respond(async () => restoreChat(await memberChatsDeps(), id));
}
