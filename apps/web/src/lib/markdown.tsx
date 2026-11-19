import { Fragment, type ReactNode } from 'react';

/**
 * A small markdown renderer for blog posts. It covers what the posts use and nothing more:
 * ## and ### headings, paragraphs, bullet and numbered lists, > quotes, **bold**, *emphasis*
 * and [links](url). It builds React elements, so post text is never injected as raw HTML.
 */

type Block = { kind: 'h2' | 'h3' | 'p' | 'quote'; text: string } | { kind: 'ul' | 'ol'; items: string[] };

export function parseBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null;
  let quote: string[] = [];
  let listGap = false;

  const flush = () => {
    if (paragraph.length) blocks.push({ kind: 'p', text: paragraph.join(' ') });
    if (list) blocks.push(list);
    if (quote.length) blocks.push({ kind: 'quote', text: quote.join(' ') });
    paragraph = [];
    list = null;
    quote = [];
  };

  for (const rawLine of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trimEnd();
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+\.\s+(.*)$/);

    if (line.trim() === '') {
      // A blank line ends a paragraph or quote, but a list may carry on after it ("loose" lists).
      if (list && !paragraph.length && !quote.length) listGap = true;
      else flush();
      continue;
    }
    if (listGap) {
      listGap = false;
      const sameList = list && ((bullet && list.kind === 'ul') || (numbered && list.kind === 'ol'));
      if (!sameList) flush();
    }

    if (line.startsWith('### ')) {
      flush();
      blocks.push({ kind: 'h3', text: line.slice(4).trim() });
    } else if (line.startsWith('## ')) {
      flush();
      blocks.push({ kind: 'h2', text: line.slice(3).trim() });
    } else if (line.startsWith('> ')) {
      if (paragraph.length || list) flush();
      quote.push(line.slice(2).trim());
    } else if (bullet || numbered) {
      const kind = bullet ? 'ul' : 'ol';
      if (paragraph.length || quote.length || (list && list.kind !== kind)) flush();
      list ??= { kind, items: [] };
      list.items.push((bullet ?? numbered)![1]!.trim());
    } else if (list && /^\s+\S/.test(rawLine)) {
      // An indented line continues the list item above it.
      list.items[list.items.length - 1] += ` ${line.trim()}`;
    } else {
      if (list || quote.length) flush();
      paragraph.push(line.trim());
    }
  }
  flush();
  return blocks;
}

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;

const safeHref = (href: string) => (/^(https?:\/\/|\/|mailto:)/.test(href) ? href : '#');

export function renderInline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const href = safeHref(link[2]!);
      return (
        <a key={index} href={href} rel={href.startsWith('http') ? 'noopener' : undefined}>
          {link[1]}
        </a>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function Markdown({ source }: { source: string }) {
  return (
    <>
      {parseBlocks(source).map((block, index) => {
        switch (block.kind) {
          case 'h2':
            return <h2 key={index}>{renderInline(block.text)}</h2>;
          case 'h3':
            return <h3 key={index}>{renderInline(block.text)}</h3>;
          case 'quote':
            return <blockquote key={index}>{renderInline(block.text)}</blockquote>;
          case 'ul':
            return (
              <ul key={index}>
                {block.items.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={index}>
                {block.items.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </ol>
            );
          default:
            return <p key={index}>{renderInline(block.text)}</p>;
        }
      })}
    </>
  );
}
