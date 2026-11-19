import 'server-only';
import type { Json } from '@stratiq/db';
import { createAdminClient } from '@/lib/supabase/admin';
import { requestContext } from '@/lib/request-context';

/**
 * Writes an event that is not a row change to the audit log (S3.1.7): a sign-in, a password set,
 * an email sent. Row changes log themselves through database triggers.
 *
 * `details` must never hold names, emails, passwords or money. A failure to log is reported to
 * the server console and does not break the person's action.
 */
export async function logEvent(
  action: string,
  options: {
    actorId?: string;
    table?: string;
    rowId?: string;
    companyId?: string;
    details?: Record<string, Json>;
  } = {},
): Promise<void> {
  try {
    const context = await requestContext();
    const admin = createAdminClient({ userId: options.actorId, context });
    const { error } = await admin.rpc('audit_event', {
      p_action: action,
      p_table_name: options.table,
      p_row_id: options.rowId,
      p_company_id: options.companyId,
      p_details: options.details ?? {},
    });
    if (error) console.error(`audit: could not log "${action}" (${error.code ?? 'error'})`);
  } catch {
    console.error(`audit: could not log "${action}"`);
  }
}
