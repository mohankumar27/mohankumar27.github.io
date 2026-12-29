# Mohan Kumar Sagadevan

A static Astro site for Mohan’s writing about Java AI, stream processing, and practical automation.

## Run locally

Use Node.js 24 and npm. From the `personal-site` directory, run:

```sh
npm ci
npm run dev
```

Open [http://localhost:4321](http://localhost:4321). Build the static files into `dist/` with `npm run build`, then use `npm run preview` to see the production build locally.

## Pages

| Route | Content |
| --- | --- |
| `/` | Introduction, reading series, and recent posts |
| `/about/` | Bio and GitHub examples |
| `/blog/` | Writing archive |
| `/blog/series/<series>/` | Spring AI 101, LangChain4j 101, and Apache Flink tutorials in reading order |
| `/blog/topics/ai-agents/` | Posts about AI agents |
| `/blog/<slug>/` | An article whose Markdown source is in the site |
| `/rss.xml` | Feed for following the blog |

## Medium archive

The 28 published stories are in `src/content/blog/`, and their images are in `public/images/medium/`. Astro generates the archive, reading paths, and feed from the Markdown. Each article links to its Medium original. The original GitHub Gist and YouTube embeds are links in the imported articles.

To download a fresh account export, follow these steps.

1. Sign in to Medium in your browser. Open your profile menu and select **Settings**.
2. Go to **Security and apps → Download your information → Export**.
3. Download the ZIP from Medium’s email within 24 hours. It contains your stories as HTML and may also contain private account data.
4. Put the ZIP in `personal-site/medium-import/`. This folder is ignored by Git. Keep the original archive there and add only the stories and assets you intend to publish to the site.

[Medium export instructions](https://help.medium.com/hc/en-us/articles/115004745787-Export-your-account-data)

## Add a post

Convert the story HTML to Markdown and save it as `src/content/blog/<slug>.md`. The filename determines the article path, so keep it stable after publication.

```yaml
---
title: "Title from the original Medium story"
description: "A short summary for the archive."
pubDate: 2026-06-01
mediumUrl: "https://medium.com/@mohankumarsagadevan/replace-with-original-story"
tags: [Java, AI agents]
series: langchain4j-101
seriesOrder: 1
draft: true
---
```

Use the original publication date and story URL for an import. Omit `mediumUrl` for an original site post. Include `series` and `seriesOrder` only for a tutorial in an ordered series. Add a `java`, `yaml`, `xml`, or `bash` language label to fenced blocks as appropriate.

Use `public/images/` for public assets. In Markdown, prefix public asset paths with the deployed base path when using a GitHub project site. For instance, `/images/flink-state.png` becomes `/personal-site/images/flink-state.png` if published under `/personal-site/`.

Preview the article to check the text, links, code blocks, and image captions. Set `draft: false` when it is ready to publish. The visible source link points to `mediumUrl`. The site article uses its own canonical URL by default. Set `canonicalUrl` to the original Medium URL if the Medium copy remains primary. If this site is primary, update the Medium canonical link to the site article after it goes live. [Medium canonical link instructions](https://help.medium.com/hc/en-us/articles/360033930293-Set-a-canonical-link)

## Publish on GitHub Pages

1. Use the contents of `personal-site/` as the root of a dedicated GitHub repository. Name it `mohankumar27.github.io` for a site at the root of that domain, if the user site is available.
2. In the repository’s **Settings → Pages**, choose **GitHub Actions** as the source.
3. Push to `main` or manually run **Deploy Astro to GitHub Pages**. The workflow reads the configured Pages origin and base path, then builds and publishes `dist/`.

To preview a project site build locally, use the same base path GitHub Pages will serve.

```sh
BASE_PATH=/personal-site SITE_URL=https://mohankumar27.github.io npm run build
BASE_PATH=/personal-site SITE_URL=https://mohankumar27.github.io npm run preview
```

[Astro’s GitHub Pages guide](https://docs.astro.build/en/guides/deploy/github/)
