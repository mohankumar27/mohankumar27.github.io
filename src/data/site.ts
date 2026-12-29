export const site = {
  name: 'Mohan Kumar Sagadevan',
  description: 'Mohan Kumar Sagadevan is a software engineer who writes about large language models, AI agents, and what he learns building applications.',
  github: 'https://github.com/mohankumar27',
  medium: 'https://medium.com/@mohankumarsagadevan',
  linkedin: 'https://www.linkedin.com/in/mohan-kumar-sagadevan',
  x: 'https://www.x.com/pandas_6',
  leetcode: 'https://leetcode.com/u/mohankumar27197/',
};

export const socialLinks = [
  { label: 'GitHub', href: site.github },
  { label: 'LinkedIn', href: site.linkedin },
  { label: 'X', href: site.x },
  { label: 'LeetCode', href: site.leetcode },
];

export const series = [
  {
    slug: 'spring-ai-101',
    title: 'Spring AI 101',
    subject: 'Spring Boot',
    description: 'Build AI features in Spring Boot, from your first model call to tools, retrieval, and evaluation.',
    repository: 'https://github.com/mohankumar27/spring_ai_101',
  },
  {
    slug: 'langchain4j-101',
    title: 'LangChain4j 101',
    subject: 'AI in Java',
    description: 'Build Java assistants with chat memory, tools, retrieval, guardrails, and agent workflows.',
    repository: 'https://github.com/mohankumar27/langchain4j_101',
  },
  {
    slug: 'apache-flink',
    title: 'Apache Flink',
    subject: 'Stream processing',
    description: 'Learn to process streams in Java, from DataStreams and windowing to event time, state, and connectors.',
  },
] as const;

export const topics = [
  {
    slug: 'ai-agents',
    title: 'AI agents',
    description: 'Articles about giving AI applications tools and coordinating agents in a workflow.',
  },
] as const;

export function pathTo(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return base + path;
}
