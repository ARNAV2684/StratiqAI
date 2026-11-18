/**
 * Runs once when the server starts. Validating here means a missing variable stops the app
 * at startup, with the variable named, instead of failing later inside a request (S1.3.4).
 */
export async function register() {
  const { env } = await import('./env');
  env();
}
