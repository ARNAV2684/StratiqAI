/**
 * S13.3.1 · The morning email's reads and writes on Supabase, and its settings from the server's
 * environment. The logic is in `morning-email.ts`.
 */
import type { Db } from '@stratiq/db';
import { supabaseActionItems } from '@stratiq/db/action-items';
import { supabaseEngineReadSource } from '@stratiq/db/engine-runs';
import { createEmailSender } from '@stratiq/email';
import type { MorningCompany, MorningDeps, Recipient } from './morning-email';

/** Who gets the morning email until chunk F's settings (Arnav, 4 Dec 2026: "Owners and admins"). */
export const MORNING_ROLES = ['owner', 'admin'] as const;

const COMPANY_COLUMNS = 'id, name, timezone, status, deleted_at';

const company = (r: {
  id: string;
  name: string;
  timezone: string;
  status: string;
  deleted_at: string | null;
}): MorningCompany => ({
  id: r.id,
  name: r.name,
  timezone: r.timezone,
  status: r.status,
  deletedAt: r.deleted_at,
});

/** The test addresses the gate lets through, lower case: a comma-separated list. */
export function allowedRecipients(list: string | undefined): Set<string> {
  return new Set(
    (list ?? '')
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter((a) => a.includes('@')),
  );
}

export function morningDeps(db: Db, env: NodeJS.ProcessEnv = process.env): MorningDeps {
  const fail = (what: string, code: string | undefined): never => {
    throw new Error(`The morning email could not read ${what} (${code ?? 'no code'}).`);
  };
  return {
    companies: {
      async list() {
        const { data, error } = await db.from('companies').select(COMPANY_COLUMNS);
        if (error) fail('the companies', error.code);
        return (data ?? []).map(company);
      },
      async get(companyId) {
        const { data, error } = await db
          .from('companies')
          .select(COMPANY_COLUMNS)
          .eq('id', companyId)
          .maybeSingle();
        if (error) fail('the company', error.code);
        return data ? company(data) : null;
      },
    },
    async recipients(companyId) {
      const { data, error } = await db
        .from('memberships')
        .select('role, profiles(email, full_name)')
        .eq('company_id', companyId)
        .in('role', [...MORNING_ROLES]);
      if (error) fail('the recipients', error.code);
      return (data ?? []).flatMap((m): Recipient[] =>
        m.profiles ? [{ email: m.profiles.email, fullName: m.profiles.full_name }] : [],
      );
    },
    items: supabaseActionItems(db),
    engine: supabaseEngineReadSource(db),
    sender: createEmailSender({
      resendApiKey: env.RESEND_API_KEY || undefined,
      mailpitUrl: env.MAILPIT_URL || undefined,
      defaultFrom: env.EMAIL_FROM || 'StratiqAI <hello@stratiqai.local>',
    }),
    appUrl: (env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
    allowedTo: allowedRecipients(env.MORNING_EMAIL_TEST_RECIPIENTS),
    // S13.3.3 (chunk F) adds the founder's "daily summary anyway" switch; until then it is off.
    dailySummary: async () => false,
  };
}
