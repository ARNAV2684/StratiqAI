import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Blog posts are markdown files in apps/web/content/blog/, one per post, named by slug.
 * Each starts with a small front matter block (key: value lines between --- lines).
 *
 * status: published   the post is listed, has a page and is in the sitemap
 * status: held        the text is saved, but the post is not built or listed. Its old address
 *                     redirects to /blog (next.config.ts). Used for posts that describe features
 *                     version 1 does not have, until the owner edits or retires them.
 */
export type PostMeta = {
  slug: string;
  title: string;
  /** ISO date, e.g. 2025-07-31. */
  date: string;
  category: string;
  summary: string;
  readingMinutes: number;
  author: string;
  status: 'published' | 'held';
  heldReason?: string;
};

export type Post = PostMeta & { body: string };

export const BLOG_DIR = path.join(process.cwd(), 'content', 'blog');

export function parsePost(slug: string, source: string): Post {
  const match = source.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(`Blog post "${slug}" has no front matter.`);
  const fields: Record<string, string> = {};
  for (const line of match[1]!.split('\n')) {
    const pair = line.match(/^([A-Za-z]+):\s*(.*)$/);
    if (!pair) continue;
    fields[pair[1]!] = pair[2]!.trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  for (const required of ['title', 'date', 'category', 'summary']) {
    if (!fields[required]) throw new Error(`Blog post "${slug}" is missing "${required}".`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date!)) throw new Error(`Blog post "${slug}" has a bad date.`);
  return {
    slug,
    title: fields.title!,
    date: fields.date!,
    category: fields.category!,
    summary: fields.summary!,
    readingMinutes: Number(fields.readingMinutes) || 3,
    author: fields.author || 'StratiqAI',
    status: fields.status === 'held' ? 'held' : 'published',
    heldReason: fields.heldReason || undefined,
    body: match[2]!.trim(),
  };
}

export function readAllPosts(dir: string = BLOG_DIR): Post[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .map((file) => parsePost(file.replace(/\.md$/, ''), readFileSync(path.join(dir, file), 'utf8')))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug)));
}

/** Published posts, newest first. */
export function getPosts(dir?: string): Post[] {
  return readAllPosts(dir).filter((post) => post.status === 'published');
}

export function getPost(slug: string, dir?: string): Post | undefined {
  return getPosts(dir).find((post) => post.slug === slug);
}

export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
