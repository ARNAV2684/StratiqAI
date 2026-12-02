import { giveFeedback } from '@/lib/nova/feedback';
import { memberFeedbackDeps } from '@/lib/nova/feedback-deps';
import { crossSite, isJson, refusedCrossSite } from '@/lib/nova/request-guard';

/**
 * `POST /api/nova/feedback` · A thumb up or down on one of Nova's answers, with an optional note (S11.4.5;
 * docs/ai/wiring.md). Body: `{ "messageId": "<uuid>", "rating": "up" | "down", "note"?: "…" }`.
 *
 * Only the person who asked, on an answer in their own shown chat; a second thumb replaces the first. The
 * practice tour never calls it (nothing there is saved).
 */
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (crossSite(request)) return refusedCrossSite();
  if (!isJson(request))
    return Response.json(
      { ok: false, code: 'bad_request', message: 'Send the feedback as JSON.' },
      { status: 415 },
    );
  const raw = await request.json().catch(() => null);
  try {
    const r = await giveFeedback(await memberFeedbackDeps(), raw);
    return Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    console.error('nova-feedback: saving a thumb failed');
    return Response.json(
      { ok: false, code: 'internal', message: 'That didn’t save. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
