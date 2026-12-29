import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const webUrl = z.url({ protocol: /^https?$/ });

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '*.md' }),
  schema: z.object({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    mediumUrl: webUrl.optional(),
    canonicalUrl: webUrl.optional(),
    tags: z.array(z.string().trim().min(1)).default([]),
    series: z.enum(['spring-ai-101', 'langchain4j-101', 'apache-flink']).optional(),
    seriesOrder: z.number().int().positive().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
