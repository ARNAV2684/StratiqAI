/**
 * The company details form (S4.2.2): reads and checks what was typed. Pure, so every rule has a test.
 */
import { LEAD_STAGES } from '@stratiq/db';
import { text } from '@/lib/form-state';

export interface CompanyDetails {
  name: string;
  legal_name: string | null;
  website: string | null;
  stage: string | null;
  team_size: number | null;
  fiscal_year_start_month: number;
  timezone: string;
}

const WEBSITE = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?([/?#]\S*)?$/i;

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function readCompanyDetails(
  formData: FormData,
): { details: CompanyDetails } | { fieldErrors: Record<string, string> } {
  const name = text(formData, 'name', 160);
  const website = text(formData, 'website', 300);
  const stage = text(formData, 'stage', 20);
  const teamSize = text(formData, 'team_size', 7);
  const fiscal = Number(text(formData, 'fiscal_year_start_month', 2));
  const timezone = text(formData, 'timezone', 64);
  const team = teamSize ? Number(teamSize) : null;

  const fieldErrors: Record<string, string> = {};
  if (!name) fieldErrors.name = 'Enter your company name.';
  if (website && !WEBSITE.test(website)) fieldErrors.website = 'That doesn’t look like a web address.';
  if (stage && !(LEAD_STAGES as readonly string[]).includes(stage)) fieldErrors.stage = 'Choose a stage.';
  if (team !== null && (!Number.isInteger(team) || team < 1 || team > 100_000))
    fieldErrors.team_size = 'Enter the number of people, for example 12.';
  if (!Number.isInteger(fiscal) || fiscal < 1 || fiscal > 12)
    fieldErrors.fiscal_year_start_month = 'Choose a month.';
  if (!timezone || !isTimeZone(timezone)) fieldErrors.timezone = 'Choose a time zone.';
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  return {
    details: {
      name,
      legal_name: text(formData, 'legal_name', 200) || null,
      website: website || null,
      stage: stage || null,
      team_size: team,
      fiscal_year_start_month: fiscal,
      timezone,
    },
  };
}
