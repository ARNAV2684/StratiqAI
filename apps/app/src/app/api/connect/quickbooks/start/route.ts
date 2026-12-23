import { randomBytes } from 'node:crypto';
import { quickBooksConfigFor, systemClock } from '@stratiq/connectors/quickbooks';
import { roleAtLeast } from '@stratiq/db';
import { quickBooksOAuthSettings } from '@stratiq/jobs';
import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/env';
import { getSession } from '@/lib/auth/session';
import { connectResultPath } from '@/lib/onboarding/connect';
import { NONCE_COOKIE, startQuickBooksConnect } from '@/lib/quickbooks/connect';

/**
 * `GET /api/connect/quickbooks/start` · "Connect to QuickBooks" (S7.1.1). Owners and admins only. Sends
 * the person to Intuit's sign-in page; Intuit brings them back to `/api/connect/quickbooks/callback`.
 * A problem shows on the onboarding step while onboarding is open, else on Connections (S4.2.4).
 *
 * Which Intuit keys (ADR-0108): `INTUIT_ENVIRONMENT` by default (empty: the sandbox keys, Arnav
 * 27 Nov 2026), or `?environment=sandbox|production`. Production works only while
 * `INTUIT_ALLOW_PRODUCTION=true` and its keys are set. The signed state carries the choice.
 */
export async function GET(request: NextRequest) {
  const e = env();
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL('/sign-in?next=%2Fconnections', e.APP_URL));
  const membership = session.membership;
  if (!membership || !roleAtLeast(membership.role, 'admin'))
    return NextResponse.redirect(
      new URL(connectResultPath(membership, 'quickbooks', 'not-allowed'), e.APP_URL),
    );
  const settings = quickBooksOAuthSettings();
  const asked = request.nextUrl.searchParams.get('environment');
  const environment = asked === 'sandbox' || asked === 'production' ? asked : settings.connectEnvironment;
  const chosen = quickBooksConfigFor(settings, environment);
  if (!chosen.enabled)
    return NextResponse.redirect(
      new URL(
        connectResultPath(
          membership,
          'quickbooks',
          environment === 'production' ? 'production-off' : 'not-set-up',
        ),
        e.APP_URL,
      ),
    );
  const config = chosen.config;

  const nonce = randomBytes(24).toString('base64url');
  const url = startQuickBooksConnect({
    config,
    companyId: membership.company_id,
    userId: session.user.id,
    nonce,
    clock: systemClock,
  });
  const response = NextResponse.redirect(url);
  response.cookies.set(NONCE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: 'lax',
    secure: e.APP_URL.startsWith('https://'),
    path: '/api/connect/quickbooks',
    maxAge: 600,
  });
  return response;
}
