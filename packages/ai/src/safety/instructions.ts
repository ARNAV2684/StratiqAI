/** SEC5.A · This many words in a row shared with the instructions is a recital, not a turn of phrase. */
const RUN = 12;

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];

/**
 * Whether a draft repeats Nova's instructions word for word, however it is laid out. The fixed rules refuse
 * a founder who asks for them (pipeline/scope.ts); this covers a model talked into it by words in the data.
 */
export function repeatsInstructions(text: string, instructions: string): boolean {
  const said = words(text);
  if (said.length < RUN) return false;
  const known = ` ${words(instructions).join(' ')} `;
  for (let i = 0; i + RUN <= said.length; i += 1)
    if (known.includes(` ${said.slice(i, i + RUN).join(' ')} `)) return true;
  return false;
}
