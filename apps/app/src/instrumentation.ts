/**
 * Runs once when the server starts. Validating here means a missing variable stops the app
 * at startup, with the variable named, instead of failing later inside a request (S1.3.4).
 */
export async function register() {
  const { env } = await import('./env');
  env();
}

/** Server errors go to error monitoring. It does nothing while SENTRY_DSN is empty (S1.5.4). */
export async function onRequestError(error: unknown, request: { path: string; method: string }) {
  const { env } = await import('./env');
  const { createErrorReporter } = await import('./lib/monitoring');
  createErrorReporter(env().SENTRY_DSN).capture(error, { path: request.path, method: request.method });
}
