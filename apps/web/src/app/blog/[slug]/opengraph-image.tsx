import { getPost, getPosts } from '@/lib/blog';
import { ogContentType, ogImage, ogSize } from '@/lib/og';
import { site } from '@/lib/site';

export const alt = `A post on the ${site.name} blog`;
export const size = ogSize;
export const contentType = ogContentType;

export function generateStaticParams() {
  return getPosts().map((post) => ({ slug: post.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  return ogImage({ eyebrow: post?.category ?? 'Blog', headline: post?.title ?? site.headline });
}
