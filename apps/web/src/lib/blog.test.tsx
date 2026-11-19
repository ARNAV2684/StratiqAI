import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { formatDate, getPost, getPosts, parsePost, readAllPosts } from './blog';
import { Markdown, parseBlocks } from './markdown';

const sample = `---
title: 'A post: with a colon'
date: 2025-07-31
category: "Runway & Cash Flow"
summary: 'One line.'
readingMinutes: 4
status: published
---

First paragraph.

## A heading
`;

describe('parsePost', () => {
  it('reads the front matter and the body', () => {
    const post = parsePost('a-post', sample);
    expect(post).toMatchObject({
      slug: 'a-post',
      title: 'A post: with a colon',
      date: '2025-07-31',
      category: 'Runway & Cash Flow',
      summary: 'One line.',
      readingMinutes: 4,
      author: 'StratiqAI',
      status: 'published',
    });
    expect(post.body.startsWith('First paragraph.')).toBe(true);
  });

  it('refuses a post with no front matter or a missing field', () => {
    expect(() => parsePost('x', 'Just text')).toThrow(/front matter/);
    expect(() => parsePost('x', sample.replace(/summary:.*\n/, ''))).toThrow(/summary/);
    expect(() => parsePost('x', sample.replace('2025-07-31', 'July 31'))).toThrow(/date/);
  });
});

describe('the migrated blog (content/blog)', () => {
  const all = readAllPosts();

  it('has all seven posts from the old site, under their original slugs', () => {
    expect(all.map((post) => post.slug).sort()).toEqual([
      'ai-native-finance-tools',
      'capital-efficiency-flywheel',
      'cash-flow-score',
      'five-metrics-youre-misusing',
      'modeling-first-10-hires',
      'runway-not-safety',
      'smart-funding-ai-capital-stack',
    ]);
  });

  it('publishes four and holds back the three that describe features outside version 1', () => {
    expect(getPosts().map((post) => post.slug)).toEqual([
      'modeling-first-10-hires',
      'capital-efficiency-flywheel',
      'five-metrics-youre-misusing',
      'runway-not-safety',
    ]);
    const held = all.filter((post) => post.status === 'held');
    expect(held).toHaveLength(3);
    for (const post of held) expect(post.heldReason).toBeTruthy();
    expect(getPost('ai-native-finance-tools')).toBeUndefined();
  });

  it('never publishes a claim the site may not make', () => {
    const banned = /twilio|phone line|plaid|risk radar|soc 2|google sheets/i;
    for (const post of getPosts()) expect(`${post.title} ${post.summary} ${post.body}`).not.toMatch(banned);
  });

  it('gives every post a body that renders', () => {
    for (const post of all) {
      expect(post.body.length).toBeGreaterThan(500);
      expect(renderToStaticMarkup(<Markdown source={post.body} />)).toContain('<h2>');
    }
  });
});

describe('formatDate', () => {
  it('formats an ISO date without shifting the day', () => {
    expect(formatDate('2025-07-31')).toBe('Jul 31, 2025');
  });
});

describe('Markdown', () => {
  const html = (source: string) => renderToStaticMarkup(<Markdown source={source} />);

  it('renders headings, paragraphs, bold, emphasis and links', () => {
    expect(html('## Title\n\nSome **bold** and *soft* text with [a link](/blog).')).toBe(
      '<h2>Title</h2><p>Some <strong>bold</strong> and <em>soft</em> text with <a href="/blog">a link</a>.</p>',
    );
  });

  it('keeps a list together when its items are separated by blank lines', () => {
    expect(html('- one\n\n- two\n\n- three\n\nAfter.')).toBe(
      '<ul><li>one</li><li>two</li><li>three</li></ul><p>After.</p>',
    );
  });

  it('renders numbered lists and quotes', () => {
    expect(html('1. first\n2. second\n\n> quoted')).toBe(
      '<ol><li>first</li><li>second</li></ol><blockquote>quoted</blockquote>',
    );
  });

  it('never emits raw HTML from the post text', () => {
    expect(html('<script>alert(1)</script>')).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  });

  it('drops unsafe link targets', () => {
    expect(html('[x](javascript:alert(1))')).not.toContain('javascript:');
  });

  it('leaves square brackets that are not links alone', () => {
    expect(parseBlocks('True Net Burn = [Cash In] − [Cash Out].')).toEqual([
      { kind: 'p', text: 'True Net Burn = [Cash In] − [Cash Out].' },
    ]);
  });
});
