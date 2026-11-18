/**
 * Redaction for anything a connector logs (S6.1.2, S7.1.2). Tokens, keys, one-time codes, connected
 * account IDs and QuickBooks company IDs (realm IDs) never reach a log line.
 *
 * Two layers: (1) values under a sensitive field name are replaced whatever they look like;
 * (2) anything shaped like a known secret is replaced wherever it appears, including inside URLs and
 * error messages. Callers can also register exact values (for example a freshly issued token).
 */
export const REDACTED = '[redacted]';

const SENSITIVE_KEYS =
  /^(authorization|access_?token|refresh_?token|id_?token|token|code|client_?secret|secret|api_?key|key|platform_?key|password|verifier_?token|stripe_user_id|account_?id|stripe-account|realm_?id|intuit_tid_secret|state|signature|intuit-signature|stripe-signature)$/i;

const SECRET_SHAPES: RegExp[] = [
  /\b(?:sk|rk|pk)_(?:test|live)_[0-9A-Za-z]{8,}\b/g, // Stripe keys
  /\bwhsec_[0-9A-Za-z_]{8,}\b/g, // Stripe webhook signing secrets
  /\bacct_[0-9A-Za-z]{6,}\b/g, // connected account IDs
  /\bac_[0-9A-Za-z]{12,}\b/g, // Stripe OAuth one-time codes
  /\bBearer\s+[0-9A-Za-z._~+/=-]{8,}/gi, // bearer tokens
  /\bBasic\s+[0-9A-Za-z+/=]{8,}/gi, // basic auth
  /\beyJ[0-9A-Za-z_-]{8,}\.[0-9A-Za-z_-]{8,}(?:\.[0-9A-Za-z_-]{8,})?/g, // JWTs (Intuit access tokens)
  /\b(?:AB|RT|Q0|L0)1{0,2}[0-9A-Za-z]{30,}\b/g, // Intuit refresh tokens and auth codes
  /([?&](?:code|access_token|refresh_token|token|state|client_secret|realmId)=)[^&#\s"']+/gi, // query values
];

function redactString(text: string, exact: readonly string[]): string {
  let out = text;
  for (const secret of exact) if (secret.length >= 6) out = out.split(secret).join(REDACTED);
  for (const shape of SECRET_SHAPES) {
    out = out.replace(shape, (_match, prefix?: unknown) =>
      typeof prefix === 'string' ? `${prefix}${REDACTED}` : REDACTED,
    );
  }
  return out;
}

/** A deep copy of `value` that is safe to log. */
export function redact(value: unknown, exactSecrets: readonly string[] = []): unknown {
  const seen = new WeakSet<object>();
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return redactString(v, exactSecrets);
    if (v instanceof Error) return { name: v.name, message: redactString(v.message, exactSecrets) };
    if (Array.isArray(v)) return v.map(walk);
    if (typeof v === 'object' && v !== null) {
      if (seen.has(v)) return '[circular]';
      seen.add(v);
      const out: Record<string, unknown> = {};
      for (const [k, inner] of Object.entries(v)) {
        out[k] = SENSITIVE_KEYS.test(k) && inner !== null && inner !== undefined ? REDACTED : walk(inner);
      }
      return out;
    }
    return v;
  };
  return walk(value);
}

export type LogLevel = 'info' | 'warn' | 'error';
export type LogSink = (level: LogLevel, message: string, meta?: unknown) => void;

export interface ConnectorLogger {
  info(message: string, meta?: unknown): void;
  warn(message: string, meta?: unknown): void;
  error(message: string, meta?: unknown): void;
  /** A logger that also hides these exact values (a token just issued, a company's realm ID …). */
  withSecrets(values: readonly (string | null | undefined)[]): ConnectorLogger;
}

/** Wrap any sink (console, Sentry, the sync log) so that nothing sensitive can pass through it. */
export function createRedactingLogger(sink: LogSink, exactSecrets: readonly string[] = []): ConnectorLogger {
  const write = (level: LogLevel) => (message: string, meta?: unknown) =>
    meta === undefined
      ? sink(level, redactString(message, exactSecrets))
      : sink(level, redactString(message, exactSecrets), redact(meta, exactSecrets));
  return {
    info: write('info'),
    warn: write('warn'),
    error: write('error'),
    withSecrets: (values) =>
      createRedactingLogger(sink, [
        ...exactSecrets,
        ...values.filter((v): v is string => typeof v === 'string' && v.length > 0),
      ]),
  };
}

/** A logger that drops everything. The default when the caller passes none. */
export const silentLogger: ConnectorLogger = createRedactingLogger(() => {});
