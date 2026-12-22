# TreeDB Blog Pipeline

This directory contains the Markdown source posts and strict frontmatter schema for the `treedb.dev` engineering blog. The pipeline uses zero extra npm dependencies and produces deterministic artifacts for both static site rendering and portable TreeDB search indexing (`atlascore`).

## Directory layout

- `src/blog/posts/*.md` — Source Markdown posts with YAML-style frontmatter.
- `src/blog/schema.ts` — TypeScript types and frontmatter validation contract.
- `scripts/blog/build-index.mjs` — Compiles published posts into `src/data/blog-index.json` and `public/blog/index.json`.
- `scripts/blog/export-treedb-jsonl.mjs` — Exports `documents.jsonl` and `search.config.json` for `tree-db/frontier-math`'s `tools/internal/atlascore` (Object-Storage Search).
- `test/blog-index.test.mjs` — Tests frontmatter validation, sorting, backlinks, and deterministic index output.
- `test/blog-export.test.mjs` — Tests deterministic JSONL export, record schema, and `search.config.json` structure.

## Authoring a post

Create a new Markdown file under `src/blog/posts/<slug>.md` with the required frontmatter fields:

```markdown
---
title: "Post title"
slug: "lowercase-kebab-case-slug"
date: "2026-12-20"
author: "TreeDB Engineering"
summary: "One-sentence summary used in listings, metadata, and search results."
tags: ["object-storage", "search-index"]
---

Opening paragraph...

## Section heading

Body text with an optional internal link to [another post](/blog/zero-server-atlases-on-r2-and-wasm).
```

### Frontmatter rules

Required fields:
- `title` — non-empty string
- `slug` — unique lowercase kebab-case identifier (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`)
- `date` — valid ISO-8601 date (e.g. `2026-12-20` or `2026-12-20T08:30:00Z`)
- `author` — non-empty string
- `summary` — non-empty string
- `tags` — non-empty array of unique non-empty strings

Optional fields:
- `draft` — boolean (`true` excludes the post from compiled indexes and JSONL export)
- `updated` — valid ISO-8601 date, must not be earlier than `date`
- `canonical` — valid `http://` or `https://` URL (defaults to `https://treedb.dev/blog/{slug}` during export)

Unknown frontmatter keys, duplicate keys, duplicate slugs, and invalid dates fail closed during compilation.

Internal links written as `/blog/<slug>` outside fenced code blocks and inline code spans are automatically extracted to compute bidirectional `linksTo` and `backlinks` arrays.

## Compiling the blog index

```bash
npm run blog:index
# or directly:
node scripts/blog/build-index.mjs
```

This writes two deterministic JSON files:
- `src/data/blog-index.json` — full index including `sourceFile` metadata (used by the exporter and site build)
- `public/blog/index.json` — public search manifest without `sourceFile`

Posts are ordered by `date` descending, with ties broken by `slug` ascending.

## Exporting to TreeDB JSONL / `atlascore`

```bash
node scripts/blog/export-treedb-jsonl.mjs --out dist/blog-atlas
```

Options:
- `--out <dir>` — output directory (default: `dist/blog-atlas`)
- `--index <path>` — path to compiled blog index (default: `src/data/blog-index.json`)
- `--posts-dir <dir>` — path to Markdown posts directory (default: `src/blog/posts`)

The exporter writes two byte-deterministic files:

1. `<out>/documents.jsonl` — one JSON object per published post with canonical fields:
   - `id` (post slug)
   - `title`
   - `url` (canonical URL or `https://treedb.dev/blog/{slug}`)
   - `date`
   - `author`
   - `tags` (deduplicated, sorted ascending)
   - `summary`
   - `body` (Markdown body with frontmatter stripped and `\n` line endings)
   - `headings` (`[{ depth, text, id }, ...]`)
   - `backlinks` (deduplicated, sorted ascending)

2. `<out>/search.config.json` — Object-Storage Search corpus metadata compatible with `tree-db/frontier-math`'s `tools/internal/atlascore`:
   - `id`, `name`, `description`
   - `site_url`, `repo_url`, `url_template`, `manifest_url`
   - `facets` definitions for `tag` (`multi: true`, field `tags`) and `author` (`multi: false`, field `author`) with sorted value counts
   - `tabs` definitions (`all`, `tags`, `authors`)

### Feeding exported output into `atlascore`

Point `atlascore` at the generated `<out>/search.config.json` and `<out>/documents.jsonl` directory (for example, after running `node scripts/blog/export-treedb-jsonl.mjs --out /tmp/treedb-blog-export`) to build or update a read-only TreeDB Object-Storage Search index with zero server runtime.

## Testing

Run the blog index and export tests with Node's built-in test runner:

```bash
node --test test/blog-index.test.mjs test/blog-export.test.mjs
```
