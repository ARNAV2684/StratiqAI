/** A sentence whose `*starred*` words are bold, its figures marked so "Hide numbers" blurs them. */
import { Figures } from '@stratiq/ui/nova';

export function Say({ text }: { text: string }) {
  return text.split('*').map((part, i) =>
    i % 2 === 1 ? (
      <b key={i}>
        <Figures text={part} />
      </b>
    ) : (
      <Figures key={i} text={part} />
    ),
  );
}
