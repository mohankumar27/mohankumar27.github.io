import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getBlogItems } from '../data/blog';
import { pathTo, site } from '../data/site';

export async function GET(context: APIContext) {
  const posts = await getBlogItems();
  return rss({
    title: site.name,
    description: site.description,
    site: new URL(pathTo('/'), context.site),
    items: posts.map((post) => ({
      title: post.title,
      description: post.description,
      pubDate: post.pubDate,
      link: post.href,
    })),
  });
}
