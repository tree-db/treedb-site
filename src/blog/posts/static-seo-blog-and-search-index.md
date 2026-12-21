---
title: "How this blog compiles into a static SEO site and portable search index"
slug: static-seo-blog-and-search-index
date: "2026-12-18"
author: "TreeDB Engineering"
summary: "A zero-dependency build pipeline that validates Markdown frontmatter strictly, strips drafts from published outputs, and emits deterministic JSON indexes with backlinks."
tags: [static-site, seo, search-index]
canonical: "https://treedb.dev/blog/static-seo-blog-and-search-index"
---

Documentation and engineering blogs rarely need a runtime CMS. What they do need is strict validation so broken metadata never reaches production, predictable build artifacts, and a portable search payload that works anywhere static files can be served. This repository compiles `src/blog/posts/*.md` into static JSON indexes with zero new npm dependencies.

## Strict frontmatter validation

The schema in `src/blog/schema.ts` and compiler in `scripts/blog/build-index.mjs` require six fields on every post: `title`, `slug`, `date`, `author`, `summary`, and `tags`. Optional fields are limited to `draft`, `updated`, and `canonical`. Unknown fields fail closed so typos cannot silently disappear.

Validation enforces concrete rules before any output is written:

- **Kebab-case unique slugs**: duplicates fail the build across all Markdown files, including drafts.
- **Calendar-valid ISO dates**: strings must match `YYYY-MM-DD` or ISO-8601 timestamps and round-trip through UTC calendar checks, rejecting impossible dates such as `2026-02-30`.
- **Ordered updates and valid URLs**: `updated` cannot precede `date`, and `canonical` must be an `http` or `https` URL.
- **Non-empty unique tags**: duplicate tags within a single post are rejected case-insensitively.

Draft posts (`draft: true`) are parsed and validated in the same pass, but excluded from the published post list, tag summaries, outgoing `linksTo` edges, and incoming `backlinks`.

## Deterministic JSON artifacts

Running `node scripts/blog/build-index.mjs` (or `npm run blog:index`) produces two deterministic JSON files without wall-clock build timestamps:

- **`src/data/blog-index.json`**: build-time metadata for static Astro routes, including `sourceFile`, `headings`, `excerpt`, `wordCount`, `readingTimeMinutes`, `tags`, `linksTo`, and `backlinks`.
- **`public/blog/index.json`**: the same portable schema without `sourceFile`, served directly as a static search index.

Posts are ordered newest-first by `date` with `slug` ascending as the tie-breaker. Heading outlines skip fenced code blocks and generate deduplicated slug IDs. Reading time divides word count by 220 words per minute with a 1-minute floor.

## Bidirectional backlinks from Markdown

Rather than maintaining hand-edited "related posts" lists in frontmatter, the compiler scans prose outside fenced code blocks and inline code spans for internal `/blog/<slug>` links. After filtering to published non-self targets, it derives the reverse `backlinks` array for every post and sorts both directions lexicographically.

That keeps the engineering notes connected as a small, verifiable link graph—for example connecting [zero-server atlases on R2, HTTP 206 Range, and WebAssembly](/blog/zero-server-atlases-on-r2-and-wasm) with [crash-safe snapshot publishing and mark-and-sweep GC](/blog/crash-safe-snapshot-publishing-and-gc).
