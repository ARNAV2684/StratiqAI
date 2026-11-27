import { randomBytes } from 'node:crypto';
import { systemClock } from '@stratiq/connectors/quickbooks';
import { roleAtLeast } from '@stratiq/db';
import { quickBooksOAuthConfig } from '@stratiq/jobs';
import { NextResponse } from 'next/server';
import { env } from '@/env';
import { getSession } from '@/lib/auth/session';
import { NONCE_COOKIE, startQuickBooksConnect } from '@/lib/quickbooks/connect';

/**
 * `GET /api/connect/quickbooks/start` · "Connect to QuickBooks" (S7.1.1). Owners and admins only. Sends
 * the person to Intuit's sign-in page; Intuit brings them back to `/api/connect/quickbooks/callback`.
 * The Intuit app currently uses its sandbox keys (Arnav, 27 Nov 2026).
 */
export async function GET() {
  const e = env();
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL('/sign-in?next=%2Fconnections', e.APP_URL));
  const membership = session.membership;
  if (!membership || !roleAtLeast(membership.role, 'admin'))
    return NextResponse.redirect(new URL('/connections?quickbooks=not-allowed', e.APP_URL));
  const config = quickBooksOAuthConfig();
  if (!config) return NextResponse.redirect(new URL('/connections?quickbooks=not-set-up', e.APP_URL));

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
