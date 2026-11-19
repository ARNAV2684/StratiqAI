import type { MetadataRoute } from 'next';
import { getPosts } from '@/lib/blog';
import { indexedPaths, siteUrl } from '@/lib/site';

/**
 * Pages that answer 200 and are meant to be found. Left out on purpose:
 * the DRAFT legal pages and blog posts that are held back.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = indexedPaths.map((path) => ({ url: `${siteUrl}${path === '/' ? '' : path}` }));
  const posts = getPosts().map((post) => ({
    url: `${siteUrl}/blog/${post.slug}`,
    lastModified: new Date(`${post.date}T00:00:00Z`),
  }));
  return [...pages, ...posts];
}
