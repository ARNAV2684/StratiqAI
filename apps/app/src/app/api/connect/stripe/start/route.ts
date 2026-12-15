import { randomBytes } from 'node:crypto';
import { systemClock } from '@stratiq/connectors/stripe-data';
import { roleAtLeast } from '@stratiq/db';
import { stripeAppConfig } from '@stratiq/jobs';
import { NextResponse } from 'next/server';
import { env } from '@/env';
import { getSession } from '@/lib/auth/session';
import {
  STRIPE_CONNECT_COOKIE_PATH,
  STRIPE_NONCE_COOKIE,
  startStripeConnect,
} from '@/lib/stripe-data/connect';

/**
 * `GET /api/connect/stripe/start` · "Connect Stripe" (S6.1.1, ADR-0103). Owners and admins only.
 * Sends the person to the StratiqAI app's install page on Stripe; Stripe brings them back to
 * `/api/connect/stripe/callback`. `?next=onboarding` returns them to onboarding instead of Connections.
 */
export async function GET(request: Request) {
  const e = env();
  const next = new URL(request.url).searchParams.get('next') === 'onboarding' ? 'onboarding' : 'connections';
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL('/sign-in?next=%2Fconnections', e.APP_URL));
  const membership = session.membership;
  if (!membership || !roleAtLeast(membership.role, 'admin'))
    return NextResponse.redirect(new URL('/connections?stripe=not-allowed', e.APP_URL));
  const config = stripeAppConfig();
  if (!config) return NextResponse.redirect(new URL('/connections?stripe=not-set-up', e.APP_URL));

  const nonce = randomBytes(24).toString('base64url');
  const url = startStripeConnect({
    config,
    companyId: membership.company_id,
    userId: session.user.id,
    nonce,
    clock: systemClock,
  });
  const response = NextResponse.redirect(url);
  const cookie = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: e.APP_URL.startsWith('https://'),
    path: STRIPE_CONNECT_COOKIE_PATH,
    maxAge: 600,
  };
  response.cookies.set(STRIPE_NONCE_COOKIE, nonce, cookie);
  response.cookies.set(`${STRIPE_NONCE_COOKIE}-next`, next, cookie);
  return response;
}
