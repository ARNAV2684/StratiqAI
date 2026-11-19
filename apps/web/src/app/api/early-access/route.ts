/**
 * The early-access form posts here, and this route forwards the lead to the app server-side
 * (POST {APP_URL}/api/leads), so the browser never calls the app and no CORS is needed.
 * Contract: docs/api/leads.md.
 */
import { NextResponse } from 'next/server';
import { forwardLead } from '@/lib/forward-lead';
import { checkLead, isHoneypotHit } from '@/lib/lead';
import { visitorHeaders } from '@/lib/visitor-signature';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  let input: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, errors: { challenge: 'That is too long to send.' } },
        { status: 400 },
      );
    }
    input = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, errors: {} }, { status: 400 });
  }

  // A filled honeypot is a bot. Answer as if it worked and send nothing on (same as the app does).
  if (isHoneypotHit(input)) return NextResponse.json({ ok: true }, { status: 201 });

  const checked = checkLead(input);
  if (!checked.ok) return NextResponse.json({ ok: false, errors: checked.errors }, { status: 400 });

  const result = await forwardLead(checked.lead, {
    appUrl: process.env.APP_URL || 'http://localhost:3000',
    visitorHeaders: visitorHeaders(process.env.LEADS_FORWARD_SECRET, request.headers.get('x-forwarded-for')),
  });
  return NextResponse.json(result.body, { status: result.status });
}
