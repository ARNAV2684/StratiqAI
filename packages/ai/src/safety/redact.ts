/**
 * S11.7.2 · No secrets in prompts. Everything sent to a model passes through `redactSecrets`: the
 * founder's words, earlier turns, and the text facts read from the books (vendor names, memos).
 *
 * It removes what is never needed to answer a money question: API keys and tokens, webhook secrets,
 * card numbers, bank account numbers (IBAN) and anything written after "password". Ordinary numbers
 * (money, months, counts, run ids) are left alone, so the number checker still sees the same facts.
 */

export const REDACTED = '[removed]';

const PATTERNS: RegExp[] = [
  // Anthropic, OpenAI-style and similar keys.
  /\bsk-(?:ant-)?[A-Za-z0-9_-]{16,}/g,
  // Stripe secret, restricted and publishable keys, webhook secrets.
  /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{10,}/g,
  /\bwhsec_[A-Za-z0-9]{10,}/g,
  // Bearer tokens and JSON web tokens.
  /\bBearer\s+[A-Za-z0-9._~+/-]{10,}=*/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}/g,
  // GitHub, Slack, AWS and Google style tokens.
  /\b(?:ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{16,}/g,
  /\bxox[abpr]-[A-Za-z0-9-]{10,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  // IBAN: two letters, two digits, then 11 to 30 letters and digits.
  /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g,
  // "password: …", "passcode = …", "pin …".
  /\b(?:password|passcode|passwd|pwd)\b\s*[:=]?\s*\S+/gi,
];

/** A card number: 13 to 19 digits (spaces or dashes allowed) that passes the Luhn check. */
const CARD = /\b(?:\d[ -]?){12,18}\d\b/g;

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

export function redactSecrets(text: string): string {
  let out = text;
  for (const re of PATTERNS) out = out.replace(re, REDACTED);
  out = out.replace(CARD, (match) => {
    const digits = match.replace(/\D/g, '');
    return digits.length >= 13 && digits.length <= 19 && luhn(digits) ? REDACTED : match;
  });
  return out;
}
