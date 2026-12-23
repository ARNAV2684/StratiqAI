import type { Env } from '@/env';

export type ServiceState = 'up' | 'down' | 'off';
export interface ServiceHealth {
  name: string;
  state: ServiceState;
  detail: string;
  /** Where to look, when there is a page for it. */
  url?: string;
}

async function probe(
  url: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number | null; error?: string }> {
  try {
    const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(2500) });
    return { ok: res.ok, status: res.status };
  } catch (e) {
    return {
      ok: false,
      status: null,
      error: (e as Error).name === 'TimeoutError' ? 'timed out' : 'not reachable',
    };
  }
}

const upDown = (ok: boolean): ServiceState => (ok ? 'up' : 'down');
const configured = (
  value: string | undefined,
  onDetail: string,
  offDetail: string,
): Pick<ServiceHealth, 'state' | 'detail'> =>
  value ? { state: 'up', detail: onDetail } : { state: 'off', detail: offDetail };

/** Real QuickBooks companies (ADR-0108): on only with the switch and the production keys. */
export function quickBooksProductionHealth(
  env: Partial<Pick<Env, 'INTUIT_ALLOW_PRODUCTION' | 'INTUIT_PROD_CLIENT_ID' | 'INTUIT_PROD_CLIENT_SECRET'>>,
): Pick<ServiceHealth, 'state' | 'detail'> {
  const keys = Boolean(env.INTUIT_PROD_CLIENT_ID && env.INTUIT_PROD_CLIENT_SECRET);
  if (env.INTUIT_ALLOW_PRODUCTION === 'true')
    return keys
      ? { state: 'up', detail: 'on: production keys set' }
      : { state: 'down', detail: 'switched on, but the production keys are missing' };
  return {
    state: 'off',
    detail: keys
      ? 'off: production keys set, INTUIT_ALLOW_PRODUCTION not "true"'
      : 'off: no production keys yet',
  };
}

/** Checks every local service the app depends on (S1.3.5). "off" means an adapter with no key yet. */
export async function checkHealth(env: Env): Promise<ServiceHealth[]> {
  const supabase = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // In the cloud (staging, production) the jobs run on Inngest Cloud, not the local dev server, so the row
  // checks its two keys instead of probing 127.0.0.1, which can never answer there.
  const cloud = env.STRATIQ_ENV !== 'local';
  const [auth, rest, mail, jobs, web] = await Promise.all([
    probe(`${supabase}/auth/v1/health`, { headers: { apikey: key } }),
    probe(`${supabase}/rest/v1/`, { headers: { apikey: key } }),
    env.MAILPIT_URL ? probe(`${env.MAILPIT_URL}/api/v1/info`) : Promise.resolve(null),
    cloud ? Promise.resolve(null) : probe(`${env.INNGEST_DEV_URL}/health`),
    probe(env.WEB_URL),
  ]);
  const restAnswering = rest.status !== null && rest.status < 500;
  return [
    { name: 'Client app', state: 'up', detail: 'this page rendered', url: env.APP_URL },
    {
      name: 'Website',
      state: upDown(web.ok),
      detail: web.ok ? 'answering' : (web.error ?? `status ${web.status}`),
      url: env.WEB_URL,
    },
    {
      name: 'Supabase Auth',
      state: upDown(auth.ok),
      detail: auth.ok ? 'answering' : (auth.error ?? `status ${auth.status}`),
    },
    {
      name: 'Supabase database API',
      // The cloud answers a publishable key at the API's root with 401 ("secret key required"):
      // that is the API answering. Only no reply or a server error (5xx) means it is down.
      state: upDown(restAnswering),
      detail: restAnswering ? 'answering' : (rest.error ?? `status ${rest.status}`),
    },
    // Only CI's throwaway database has a mail catcher. On Arnav's machine there is none (emails
    // print to the server log, as the Resend row says), so the row is left out there.
    ...(mail
      ? [
          {
            name: 'Email catcher',
            state: upDown(mail.ok),
            detail: mail.ok ? 'catching local email' : (mail.error ?? `status ${mail.status}`),
            url: env.MAILPIT_URL,
          },
        ]
      : []),
    jobs
      ? {
          name: 'Job runner (Inngest dev)',
          state: upDown(jobs.ok),
          detail: jobs.ok ? 'answering' : (jobs.error ?? `status ${jobs.status}`),
          url: env.INNGEST_DEV_URL,
        }
      : {
          name: 'Job runner (Inngest Cloud)',
          // Without both keys no sync or nightly run can start, so this is "down", not "off".
          state: upDown(Boolean(env.INNGEST_EVENT_KEY && env.INNGEST_SIGNING_KEY)),
          detail:
            env.INNGEST_EVENT_KEY && env.INNGEST_SIGNING_KEY
              ? 'event and signing keys set'
              : 'INNGEST_EVENT_KEY or INNGEST_SIGNING_KEY is missing: syncs and nightly runs cannot start',
        },
    {
      name: 'Webhook route: billing',
      ...configured(
        env.STRIPE_BILLING_WEBHOOK_SECRET,
        '/api/webhooks/billing has its signing secret',
        'no billing signing secret',
      ),
    },
    {
      name: 'Webhook route: stripe-data',
      ...configured(
        env.STRIPE_DATA_WEBHOOK_SECRET,
        '/api/webhooks/stripe-data has its signing secret',
        'no stripe-data signing secret',
      ),
    },
    {
      name: 'Stripe data (practice sandbox)',
      ...configured(env.STRIPE_DATA_SANDBOX_KEY, 'read-only test key set', 'no key'),
    },
    {
      name: 'Stripe one-click (Stripe App)',
      ...configured(
        env.STRIPE_APP_ENABLED === 'true' ? env.STRIPE_APP_AUTHORIZE_URL : undefined,
        `on: ${env.STRIPE_APP_MODE ?? 'sandbox'} install link set${env.STRIPE_APP_ALLOW_LIVE === 'true' ? '; LIVE allowed' : ''}`,
        'off: STRIPE_APP_ENABLED is not "true"',
      ),
    },
    {
      name: 'Stripe one-click (Connect)',
      ...configured(env.STRIPE_CONNECT_CLIENT_ID, 'platform client ID set', 'off: no platform account yet'),
    },
    {
      name: 'Stripe billing',
      ...configured(
        env.STRIPE_BILLING_SECRET_KEY,
        'billing key set',
        'off: no billing account yet (stripe-mock in tests)',
      ),
    },
    {
      name: 'QuickBooks',
      ...configured(env.INTUIT_CLIENT_ID, 'Intuit keys set', 'off: no Intuit app yet (fixtures)'),
    },
    { name: 'QuickBooks real companies', ...quickBooksProductionHealth(env) },
    {
      name: 'AI model',
      ...configured(env.ANTHROPIC_API_KEY, 'Anthropic key set', 'off: no key yet (stand-in model)'),
    },
    {
      name: 'Email provider (Resend)',
      ...configured(
        env.RESEND_API_KEY,
        'Resend key set',
        'off: emails print to the server log (CI: its mail catcher)',
      ),
    },
    { name: 'Error monitoring (Sentry)', ...configured(env.SENTRY_DSN, 'DSN set', 'off') },
    { name: 'Analytics (PostHog)', ...configured(env.NEXT_PUBLIC_POSTHOG_KEY, 'key set', 'off') },
  ];
}

/** Local services that must be up for the product to run. Adapters that are "off" don't count. */
export function overall(services: ServiceHealth[]): 'ok' | 'degraded' {
  return services.some((s) => s.state === 'down') ? 'degraded' : 'ok';
}
