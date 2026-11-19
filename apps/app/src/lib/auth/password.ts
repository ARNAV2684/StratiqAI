/**
 * Password rules (S3.2.3). They match Supabase Auth's settings in `supabase/config.toml`
 * (`minimum_password_length = 10`, `password_requirements = "letters_digits"`), so a password
 * this accepts is one Supabase accepts.
 */
export const PASSWORD_MIN_LENGTH = 10;
/** bcrypt reads at most 72 bytes; anything longer would be silently cut. */
export const PASSWORD_MAX_BYTES = 72;

export interface PasswordRule {
  id: 'length' | 'letter' | 'digit';
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: 'length',
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (p) => p.length >= PASSWORD_MIN_LENGTH,
  },
  { id: 'letter', label: 'At least one letter', test: (p) => /[A-Za-z]/.test(p) },
  { id: 'digit', label: 'At least one number', test: (p) => /[0-9]/.test(p) },
];

/** The reasons a password is not acceptable, in plain English. Empty means it is fine. */
export function passwordProblems(password: string, confirmation?: string): string[] {
  const problems = PASSWORD_RULES.filter((r) => !r.test(password)).map((r) => r.label);
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES)
    problems.push(`No longer than ${PASSWORD_MAX_BYTES} characters`);
  if (confirmation !== undefined && confirmation !== password) problems.push('Both passwords must match');
  return problems;
}
