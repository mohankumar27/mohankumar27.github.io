import { getCollection, type CollectionEntry } from 'astro:content';
import { pathTo } from './site';

type Entry = CollectionEntry<'blog'>;
type Series = NonNullable<Entry['data']['series']>;

export interface BlogItem {
  title: string;
  description: string;
  href: string;
  pubDate: Date;
  series?: Series;
  seriesOrder?: number;
  tags: string[];
}

export function getPublishedPosts(): Promise<Entry[]> {
  return getCollection('blog', ({ data }) => !data.draft);
}

export function postPath(slug: string): string {
  return pathTo(`/blog/${slug}/`);
}

export function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}

export async function getBlogItems(): Promise<BlogItem[]> {
  const posts = await getPublishedPosts();
  return posts
    .map(({ data, id }) => ({ ...data, href: postPath(id) }))
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime() || a.title.localeCompare(b.title));
}

export function inSeries(items: BlogItem[], slug: string): BlogItem[] {
  return items.filter((item) => item.series === slug)
    .sort((a, b) => (a.seriesOrder ?? Number.MAX_SAFE_INTEGER) - (b.seriesOrder ?? Number.MAX_SAFE_INTEGER));
}

export function inTopic(items: BlogItem[], slug: string): BlogItem[] {
  return items.filter((item) => item.tags.some((tag) =>
    tag.trim().toLowerCase().replace(/\s+/g, '-') === slug));
}
