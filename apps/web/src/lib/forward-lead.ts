/**
 * Sends a checked lead to the app's POST {APP_URL}/api/leads, server to server, and turns
 * whatever comes back into one of four answers the form knows how to show.
 *
 * The app's endpoint is built by another lane and may not exist yet. A 404, a 5xx, a timeout
 * or a refused connection all become "unavailable": the form then asks the visitor to email us.
 */
import type { LeadErrors, LeadPayload } from './lead';

export type ForwardResult =
  | { status: 201; body: { ok: true } }
  | { status: 400; body: { ok: false; errors: LeadErrors } }
  | { status: 429; body: { ok: false; error: 'Too many requests' } }
  | { status: 502; body: { ok: false; error: 'unavailable' } };

export type ForwardOptions = {
  appUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /**
   * Headers that pass the visitor's signed address on, so the app can rate-limit per visitor and
   * not per website server (ST3; see `visitor-signature.ts`).
   */
  visitorHeaders?: Record<string, string>;
};

const UNAVAILABLE: ForwardResult = { status: 502, body: { ok: false, error: 'unavailable' } };

export function leadsEndpoint(appUrl: string): string {
  return `${appUrl.replace(/\/+$/, '')}/api/leads`;
}

export async function forwardLead(lead: LeadPayload, options: ForwardOptions): Promise<ForwardResult> {
  const { appUrl, fetchImpl = fetch, timeoutMs = 8000, visitorHeaders = {} } = options;
  const headers: Record<string, string> = {
    ...visitorHeaders,
    'content-type': 'application/json',
    accept: 'application/json',
  };

  let response: Response;
  try {
    response = await fetchImpl(leadsEndpoint(appUrl), {
      method: 'POST',
      headers,
      body: JSON.stringify(lead),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return UNAVAILABLE;
  }

  if (response.status === 201) return { status: 201, body: { ok: true } };

  if (response.status === 429) return { status: 429, body: { ok: false, error: 'Too many requests' } };

  if (response.status === 400) {
    let errors: LeadErrors = {};
    try {
      const data: unknown = await response.json();
      if (typeof data === 'object' && data !== null) {
        const raw = (data as { errors?: unknown }).errors;
        if (typeof raw === 'object' && raw !== null) {
          for (const [field, message] of Object.entries(raw)) {
            if (typeof message === 'string') (errors as Record<string, string>)[field] = message;
          }
        }
      }
    } catch {
      errors = {};
    }
    return { status: 400, body: { ok: false, errors } };
  }

  return UNAVAILABLE;
}
