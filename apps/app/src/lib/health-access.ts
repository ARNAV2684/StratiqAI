/**
 * Who may see the health details (stabilization ST1.B.4).
 *
 * The health table says which services and keys are configured. That's useful on a laptop and
 * in CI, but it shouldn't be public on staging or production. Details are shown only when the
 * request's host is a local one; anyone else gets just "ok" or "degraded" from `/api/health` and a
 * 404 from the `/health` page.
 */
export function isLocalHost(host: string | null | undefined): boolean {
  if (!host) return false;
  // Strip the port: "localhost:3000" -> "localhost", "[::1]:3000" -> "[::1]".
  const name = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0];
  const lower = (name ?? '').toLowerCase();
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '[::1]' || lower.endsWith('.localhost');
}
