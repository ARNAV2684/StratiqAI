import { Figures } from '@stratiq/ui/nova';

/** "What these words mean": a page's money words in plain English, one click away (the redesign, step 4). */
export function Words({ words }: { words: [word: string, meaning: string][] }) {
  return (
    <details className="gloss px-[4px]">
      <summary>What these words mean</summary>
      <dl>
        {words.map(([word, meaning]) => (
          <div key={word} className="contents">
            <dt>{word}</dt>
            <dd>
              <Figures text={meaning} />
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
