import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseFrontmatter } from "./build-index.mjs";

export const DEFAULT_SITE_URL = "https://treedb.dev";
export const DEFAULT_BLOG_URL = `${DEFAULT_SITE_URL}/blog`;
export const DEFAULT_REPO_URL = "https://github.com/tree-db/treedb-site";
export const DEFAULT_URL_TEMPLATE = `${DEFAULT_BLOG_URL}/{slug}`;
export const DEFAULT_MANIFEST_URL = `${DEFAULT_BLOG_URL}/index.json`;
export const DEFAULT_INDEX_PATH = path.resolve("src/data/blog-index.json");
export const DEFAULT_POSTS_DIR = path.resolve("src/blog/posts");
export const DEFAULT_OUT_DIR = path.resolve("dist/blog-atlas");

function compareStrings(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function normalizeBody(markdown) {
  return markdown.replace(/\r\n/g, "\n").trim();
}

function countFacetValues(documents, getValues) {
  const counts = new Map();
  for (const doc of documents) {
    const rawValues = getValues(doc);
    const seen = new Set();
    for (const value of rawValues) {
      if (typeof value !== "string" || value.length === 0 || seen.has(value)) {
        continue;
      }
      seen.add(value);
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort(([a], [b]) => compareStrings(a, b))
    .map(([value, count]) => ({ value, count }));
}

function resolvePostFile(post, postsDir) {
  const candidates = [];
  if (typeof post.sourceFile === "string" && post.sourceFile.length > 0) {
    candidates.push(post.sourceFile);
  }
  candidates.push(`${post.slug}.md`);

  for (const fileName of candidates) {
    const fullPath = path.join(postsDir, fileName);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      return { fileName, fullPath };
    }
  }

  throw new Error(
    `Missing Markdown source for post "${post.slug}" in ${postsDir} (tried: ${candidates.join(", ")})`,
  );
}

export function buildBlogAtlas({
  index,
  postsDir = DEFAULT_POSTS_DIR,
} = {}) {
  if (!index || typeof index !== "object" || !Array.isArray(index.posts)) {
    throw new Error("Invalid blog index: expected object with a posts array");
  }

  const seenIds = new Set();
  for (const post of index.posts) {
    if (!post || typeof post !== "object") {
      throw new Error("Invalid blog index entry: expected object");
    }
    const id = String(post.slug ?? "").trim();
    if (!id) {
      throw new Error("Invalid blog index entry: missing slug");
    }
    if (seenIds.has(id)) {
      throw new Error(`Duplicate post slug "${id}" in blog index`);
    }
    seenIds.add(id);
  }

  const documents = index.posts.map(post => {
    const id = String(post.slug).trim();

    const { fileName, fullPath } = resolvePostFile(post, postsDir);
    const rawMarkdown = fs.readFileSync(fullPath, "utf8");
    const { data: frontmatter, body } = parseFrontmatter(rawMarkdown, fileName);

    if (frontmatter.draft === true) {
      throw new Error(`Refusing to export draft post "${id}" (${fileName})`);
    }
    const sourceSlug = typeof frontmatter.slug === "string" ? frontmatter.slug.trim() : "";
    if (sourceSlug !== id) {
      throw new Error(
        `Slug mismatch for post "${id}": source file "${fileName}" has slug "${sourceSlug}"`,
      );
    }

    const url =
      typeof post.canonical === "string" && post.canonical.trim().length > 0
        ? post.canonical.trim()
        : `${DEFAULT_BLOG_URL}/${id}`;

    const tags = Array.isArray(post.tags)
      ? [...new Set(post.tags.map(tag => String(tag).trim()).filter(Boolean))].sort(
          compareStrings,
        )
      : [];

    const headings = Array.isArray(post.headings)
      ? post.headings.map(heading => ({
          depth: heading.depth,
          text: heading.text,
          id: heading.id,
        }))
      : [];

    const backlinks = Array.isArray(post.backlinks)
      ? [...new Set(post.backlinks.map(slug => String(slug).trim()).filter(Boolean))].sort(
          compareStrings,
        )
      : [];

    return {
      id,
      title: post.title,
      url,
      date: post.date,
      author: post.author,
      tags,
      summary: post.summary,
      body: normalizeBody(body),
      headings,
      backlinks,
    };
  });

  documents.sort((a, b) => {
    const delta = Date.parse(b.date) - Date.parse(a.date);
    if (Number.isFinite(delta) && delta !== 0) return delta;
    return compareStrings(a.id, b.id);
  });

  const atlasConfig = {
    id: "treedb-blog",
    name: "TreeDB Engineering Blog",
    description:
      "Published engineering posts from treedb.dev covering static search indexes, object storage, and browser-side WebAssembly atlases.",
    site_url: DEFAULT_BLOG_URL,
    repo_url: DEFAULT_REPO_URL,
    url_template: DEFAULT_URL_TEMPLATE,
    manifest_url: DEFAULT_MANIFEST_URL,
    facets: [
      {
        key: "tag",
        label: "Tag",
        field: "tags",
        multi: true,
        values: countFacetValues(documents, doc => doc.tags),
      },
      {
        key: "author",
        label: "Author",
        field: "author",
        multi: false,
        values: countFacetValues(documents, doc => [doc.author]),
      },
    ],
    tabs: [
      {
        id: "all",
        label: "All Posts",
      },
      {
        id: "tags",
        label: "Tags",
        facet: "tag",
      },
      {
        id: "authors",
        label: "Authors",
        facet: "author",
      },
    ],
  };

  return { documents, atlasConfig };
}

export function exportBlogAtlas({
  indexPath = DEFAULT_INDEX_PATH,
  postsDir = DEFAULT_POSTS_DIR,
  outDir = DEFAULT_OUT_DIR,
} = {}) {
  const rawIndex = fs.readFileSync(indexPath, "utf8");
  const index = JSON.parse(rawIndex);
  const { documents, atlasConfig } = buildBlogAtlas({ index, postsDir });

  const resolvedOut = path.resolve(outDir);
  fs.mkdirSync(resolvedOut, { recursive: true });

  const jsonlPath = path.join(resolvedOut, "documents.jsonl");
  const configPath = path.join(resolvedOut, "search.config.json");

  const jsonlContent =
    documents.map(doc => JSON.stringify(doc)).join("\n") + (documents.length > 0 ? "\n" : "");
  const configContent = JSON.stringify(atlasConfig, null, 2) + "\n";

  fs.writeFileSync(jsonlPath, jsonlContent, "utf8");
  fs.writeFileSync(configPath, configContent, "utf8");

  return {
    outDir: resolvedOut,
    jsonlPath,
    configPath,
    documents,
    atlasConfig,
  };
}

export function parseArgs(argv) {
  let outDir = DEFAULT_OUT_DIR;
  let indexPath = DEFAULT_INDEX_PATH;
  let postsDir = DEFAULT_POSTS_DIR;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--out") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error("Missing value for --out");
      }
      outDir = path.resolve(next);
      i += 1;
    } else if (arg.startsWith("--out=")) {
      const value = arg.slice("--out=".length);
      if (!value) {
        throw new Error("Missing value for --out");
      }
      outDir = path.resolve(value);
    } else if (arg === "--index") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error("Missing value for --index");
      }
      indexPath = path.resolve(next);
      i += 1;
    } else if (arg.startsWith("--index=")) {
      const value = arg.slice("--index=".length);
      if (!value) {
        throw new Error("Missing value for --index");
      }
      indexPath = path.resolve(value);
    } else if (arg === "--posts-dir") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error("Missing value for --posts-dir");
      }
      postsDir = path.resolve(next);
      i += 1;
    } else if (arg.startsWith("--posts-dir=")) {
      const value = arg.slice("--posts-dir=".length);
      if (!value) {
        throw new Error("Missing value for --posts-dir");
      }
      postsDir = path.resolve(value);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { outDir, indexPath, postsDir, help };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      "Usage: node scripts/blog/export-treedb-jsonl.mjs [--out <dir>] [--index <path>] [--posts-dir <dir>]",
    );
    process.exit(0);
  }
  const result = exportBlogAtlas({
    outDir: args.outDir,
    indexPath: args.indexPath,
    postsDir: args.postsDir,
  });
  console.log(
    `Exported ${result.documents.length} blog documents to ${result.outDir} (documents.jsonl, search.config.json)`,
  );
}
