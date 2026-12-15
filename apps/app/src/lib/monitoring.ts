/**
 * Error monitoring (DEC-14) and product analytics (DEC-13), behind two tiny interfaces.
 * Both do nothing while their keys are empty, which is the local default (S1.5.4).
 *
 * Rules that hold whichever provider is plugged in later:
 *   - never send a financial value, a token, an email body or a person's name;
 *   - events carry names and counts only.
 */
export interface ErrorReporter {
  readonly enabled: boolean;
  capture(error: unknown, context?: Record<string, string | number | boolean>): void;
}

export interface Analytics {
  readonly enabled: boolean;
  track(event: string, properties?: Record<string, string | number | boolean>): void;
}

type Transport = (url: string, body: unknown) => void;

const send: Transport = (url, body) => {
  // Fire and forget: monitoring must never break or slow a request.
  void fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => undefined);
};

/** Sentry DSN "https://<key>@<host>/<project>" → the store endpoint. */
export function sentryEndpoint(dsn: string): string | null {
  const m = dsn.match(/^https:\/\/([^@]+)@([^/]+)\/(\d+)$/);
  return m ? `https://${m[2]}/api/${m[3]}/store/?sentry_key=${m[1]}&sentry_version=7` : null;
}

const SECRET =
  /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]+|\b(?:whsec|sb_secret|sb_publishable|re|ghp|gho|github_pat)_[A-Za-z0-9_]{8,}|\bsk-ant-[A-Za-z0-9_-]+|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|\b[A-Za-z0-9+/_-]{32,}={0,2}/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Money and anything that looks like it: a currency sign, grouped digits, decimals, or 4+ digits in a row.
const AMOUNT = /[$€£₹]\s?-?\d[\d,]*(?:\.\d+)?|-?\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b|-?\b\d+\.\d+\b|\b\d{4,}\b/g;

/**
 * Makes a message safe for error monitoring (security sprint SEC1.F): no token, email or amount leaves the
 * server, and the text stays short. Error codes and step numbers under four digits survive.
 */
export function scrubText(text: string): string {
  const scrubbed = text.replace(SECRET, '[secret]').replace(EMAIL, '[email]').replace(AMOUNT, '[amount]');
  return scrubbed.length > 300 ? `${scrubbed.slice(0, 297)}...` : scrubbed;
}

/** Tags for error monitoring: financial or personal names dropped, values scrubbed, a path without its query. */
function safeTags(context: Record<string, string | number | boolean> = {}) {
  return Object.fromEntries(
    Object.entries(safeProperties(context)).map(([key, value]) => {
      if (typeof value !== 'string') return [key, value];
      const text = key === 'path' ? (value.split('?')[0] ?? '') : value;
      return [key, scrubText(text)];
    }),
  );
}

export function createErrorReporter(dsn: string | undefined, transport: Transport = send): ErrorReporter {
  const endpoint = dsn ? sentryEndpoint(dsn) : null;
  if (!endpoint) return { enabled: false, capture: () => undefined };
  return {
    enabled: true,
    capture(error, context) {
      const e = error instanceof Error ? error : new Error(String(error));
      transport(endpoint, {
        platform: 'node',
        level: 'error',
        timestamp: Date.now() / 1000,
        exception: { values: [{ type: e.name, value: scrubText(e.message) }] },
        tags: safeTags(context),
      });
    },
  };
}

const FORBIDDEN =
  /amount|balance|cash|revenue|mrr|arr|burn|runway|salary|price|total|token|secret|email|name/i;

/** Drops any property whose name suggests a financial value or personal data. */
export function safeProperties(properties: Record<string, string | number | boolean> = {}) {
  return Object.fromEntries(Object.entries(properties).filter(([k]) => !FORBIDDEN.test(k)));
}

export function createAnalytics(
  key: string | undefined,
  distinctId: () => string,
  transport: Transport = send,
  host = 'https://us.i.posthog.com',
): Analytics {
  if (!key) return { enabled: false, track: () => undefined };
  return {
    enabled: true,
    track(event, properties) {
      transport(`${host}/capture/`, {
        api_key: key,
        event,
        distinct_id: distinctId(),
        properties: { ...safeProperties(properties), $process_person_profile: false },
      });
    },
  };
}
