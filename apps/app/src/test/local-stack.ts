import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * CI's throwaway Supabase, for the tests that create logins. Null unless STRATIQ_AUTH_DB=1, and it refuses any
 * address that isn't this machine's, so they can never reach the cloud project.
 */
export function localStack() {
  if (process.env.STRATIQ_AUTH_DB !== '1') return null;
  const file = fileURLToPath(new URL('../../../../.env.local', import.meta.url));
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/) : [];
  const read = (name: string) =>
    process.env[name] ??
    lines
      .find((l) => l.startsWith(`${name}=`))
      ?.slice(name.length + 1)
      .replace(/^["']|["']$/g, '');
  const url = read('NEXT_PUBLIC_SUPABASE_URL');
  const publishable = read('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  const secret = read('SUPABASE_SECRET_KEY');
  if (!url || !publishable || !secret)
    throw new Error('STRATIQ_AUTH_DB=1 needs the local stack in .env.local');
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname))
    throw new Error('Refusing to run: these tests run only on CI’s local stack.');
  return { url, publishable, secret };
}
