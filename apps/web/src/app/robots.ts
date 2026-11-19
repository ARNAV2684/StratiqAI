import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

// Keeping staging out of search results is a hosting setting for the launch sprint (W3), not this file.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
