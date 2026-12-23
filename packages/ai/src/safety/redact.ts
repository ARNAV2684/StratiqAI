/**
 * S11.7.2 · No secrets in prompts. Everything sent to a model passes through `redactSecrets`: the
 * founder's words, earlier turns, and the text facts read from the books (vendor names, memos).
 *
 * It removes what is never needed to answer a money question: API keys and tokens, webhook secrets,
 * card numbers, bank account numbers (IBAN, checked), and the value after "password:" or "PIN:".
 * Ordinary numbers (money, months, counts, run ids) and ordinary words ("Password manager
 * subscription") are left alone, so the number checker still sees the same facts.
 */

export const REDACTED = '[removed]';

const PATTERNS: RegExp[] = [
  // Anthropic, OpenAI-style and similar keys.
  /\bsk-(?:ant-)?[A-Za-z0-9_-]{16,}/g,
  // Stripe secret, restricted and publishable keys, webhook secrets.
  /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{10,}/g,
  /\bwhsec_[A-Za-z0-9]{10,}/g,
  // Supabase secret and publishable keys; Resend keys.
  /\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{10,}/g,
  /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{12,}/g,
  // Bearer tokens and JSON web tokens.
  /\bBearer\s+[A-Za-z0-9._~+/-]{10,}=*/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}/g,
  // GitHub, Slack, AWS and Google style tokens.
  /\b(?:ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{16,}/g,
  /\bxox[abpr]-[A-Za-z0-9-]{10,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  // "password: …", "passcode = …", "password is …", "PIN: 1234": the value only, never the word alone.
  /\b(?:password|passcode|passwd|pwd)\s*(?:[:=]|\bis\b)\s*[^\s"',;]+/gi,
  /\bpin(?:\s+(?:code|number))?\s*(?:[:=]|\bis\b)\s*\d{4,8}\b/gi,
];

/**
 * A card number: one unbroken run of 13 to 19 digits, or groups of four split by spaces or dashes
 * (4111 1111 1111 1111), that passes the Luhn check. Two ordinary numbers side by side are not one.
 */
const CARD = /\b(?:\d{13,19}|\d{4}(?:[ -]\d{4}){2,3}(?:[ -]\d{1,3})?)\b/g;

function luhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** IBAN: a country that issues them, two check digits, and the mod-97 check (ISO 13616). */
const IBAN = /\b([A-Z]{2})(\d{2})([A-Z0-9]{11,30})\b/g;
const IBAN_COUNTRIES = new Set(
  'AD AE AL AT AZ BA BE BG BH BR CH CR CY CZ DE DK DO EE ES FI FO FR GB GE GI GL GR GT HR HU IE IL IS IT JO KW KZ LB LI LT LU LV MC MD ME MK MR MT MU NL NO PK PL PS PT QA RO RS SA SE SI SK SM TN TR UA VG XK'.split(
    ' ',
  ),
);

function ibanChecks(country: string, check: string, rest: string): boolean {
  if (!IBAN_COUNTRIES.has(country)) return false;
  const moved = `${rest}${country}${check}`;
  let remainder = 0;
  for (const ch of moved) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of v) remainder = (remainder * 10 + Number(d)) % 97;
  }
  return remainder === 1;
}

export function redactSecrets(text: string): string {
  let out = text;
  for (const re of PATTERNS) out = out.replace(re, REDACTED);
  out = out.replace(IBAN, (match, country: string, check: string, rest: string) =>
    ibanChecks(country, check, rest) ? REDACTED : match,
  );
  out = out.replace(CARD, (match) => {
    const digits = match.replace(/\D/g, '');
    return digits.length >= 13 && digits.length <= 19 && luhn(digits) ? REDACTED : match;
  });
  return out;
}

export const LINK_REMOVED = '[link removed]';

/**
 * What a link starts with: a scheme, "www.", or a host followed by a path ("a-bank.example/login"). Every
 * repeat has a limit, so a very long planted memo can't slow Nova down.
 */
const LINK =
  /(?:\b[a-z][a-z0-9+.-]{0,30}:\/\/|\b(?:javascript|data):(?=\S)|\bwww\.|(?<![\w@./-])(?:[a-z0-9-]{1,63}\.){1,8}[a-z]{2,24}\/(?=\S))\S*?(?=[.,;:!?)\]}"'”’]{0,8}(?:\s|$))/gi;

/**
 * SEC5.A · Words from the books or from Stripe, as Nova may see them: secrets out, and web addresses out. Nova
 * never needs a link to answer a money question, and one planted in a memo could only send the founder
 * somewhere. Names such as "Booking.com" and email addresses stay.
 */
export function cleanDataText(text: string): string {
  return redactSecrets(text).replace(LINK, LINK_REMOVED);
}
