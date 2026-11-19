/**
 * Privacy-friendly analytics for the website (ADR-0027, docs/website/seo.md).
 *
 * - While NEXT_PUBLIC_POSTHOG_KEY is empty this is a no-op: nothing is loaded, stored or sent.
 * - When a key is set, nothing is sent until the visitor presses "Accept" on the cookie notice.
 * - Events carry a name, the page path and a random id that lives only in memory for this visit.
 *   No cookie is set by this module, and nothing typed into a form ever goes into an event.
 *
 * No PostHog library is loaded: events go straight to PostHog's capture endpoint with fetch,
 * which keeps the page light. This path has not been tried against a real PostHog project yet
 * (the account does not exist: plan block S14.4.4).
 */

export type AnalyticsEvent =
  'page_viewed' | 'early_access_form_started' | 'early_access_form_sent' | 'early_access_form_failed';

export type Consent = 'accepted' | 'declined' | 'unset';

export const CONSENT_KEY = 'sq-analytics-consent';

export type AnalyticsConfig = {
  key: string | undefined;
  host: string;
};

export function analyticsConfig(): AnalyticsConfig {
  return {
    // Next inlines NEXT_PUBLIC_* at build time, so these two must be read by their full names.
    key: process.env.NEXT_PUBLIC_POSTHOG_KEY || undefined,
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
  };
}

/** True only when a key is set. The cookie notice is rendered only when this is true. */
export function analyticsEnabled(config: AnalyticsConfig = analyticsConfig()): boolean {
  return Boolean(config.key);
}

export type Analytics = {
  enabled: boolean;
  track: (event: AnalyticsEvent, path: string) => void;
};

const noop: Analytics = { enabled: false, track: () => {} };

export function createAnalytics(options: {
  config: AnalyticsConfig;
  consent: () => Consent;
  fetchImpl?: typeof fetch;
  visitId?: string;
}): Analytics {
  const { config, consent, fetchImpl = fetch } = options;
  if (!config.key) return noop;
  const visitId = options.visitId ?? crypto.randomUUID();
  return {
    enabled: true,
    track(event, path) {
      if (consent() !== 'accepted') return;
      void fetchImpl(`${config.host.replace(/\/+$/, '')}/i/v0/e/`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          api_key: config.key,
          event,
          distinct_id: visitId,
          properties: { path, $process_person_profile: false },
        }),
      }).catch(() => {});
    },
  };
}

export function readConsent(): Consent {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'accepted' || value === 'declined' ? value : 'unset';
  } catch {
    return 'unset';
  }
}

let shared: Analytics | undefined;

/** The one adapter the browser uses. Safe to call anywhere; a no-op on the server and when off. */
export function track(event: AnalyticsEvent, path?: string): void {
  if (typeof window === 'undefined') return;
  shared ??= createAnalytics({ config: analyticsConfig(), consent: readConsent });
  shared.track(event, path ?? window.location.pathname);
}
