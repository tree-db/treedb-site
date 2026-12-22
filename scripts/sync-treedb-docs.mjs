#!/usr/bin/env node
// Sync canonical Markdown guides & concepts from a local tree-db/treedb
// checkout into src/data/treedb-guides.json so treedb.dev/docs/* renders them
// without needing GitHub access at build time.
//
// Usage:
//   node scripts/sync-treedb-docs.mjs /path/to/treedb [commit-sha]

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const repoDir = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve("../treedb");
let commit = process.argv[3];
if (!commit) {
  try {
    commit = execFileSync("git", ["-C", repoDir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    commit = "main";
  }
}

const GUIDE_SPECS = [
  // Concepts
  {
    src: "docs/architecture.md",
    slug: "concepts/architecture",
    section: "Concepts",
    shortTitle: "Architecture",
    order: 1,
  },
  {
    src: "docs/verification.md",
    slug: "concepts/verification",
    section: "Concepts",
    shortTitle: "Verification & durability",
    order: 2,
  },
  // Guides
  {
    src: "docs/guides/collections-quickstart.md",
    slug: "guides/collections-quickstart",
    section: "Guides",
    shortTitle: "Collections quickstart",
    order: 1,
  },
  {
    src: "docs/guides/sql-quickstart.md",
    slug: "guides/sql-quickstart",
    section: "Guides",
    shortTitle: "Pure-Go SQL",
    order: 2,
  },
  {
    src: "docs/guides/pgwire-quickstart.md",
    slug: "guides/pgwire-quickstart",
    section: "Guides",
    shortTitle: "PostgreSQL wire server",
    order: 3,
  },
  {
    src: "docs/guides/hybrid-search.md",
    slug: "guides/hybrid-search",
    section: "Guides",
    shortTitle: "Hybrid search",
    order: 4,
  },
  {
    src: "docs/guides/vector-search-typed-column.md",
    slug: "guides/vector-search-typed-column",
    section: "Guides",
    shortTitle: "Vector search (typed column)",
    order: 5,
  },
  {
    src: "docs/guides/vector-search-high-qps-collection-api.md",
    slug: "guides/vector-search-high-qps-collection-api",
    section: "Guides",
    shortTitle: "High-QPS vector search",
    order: 6,
  },
  {
    src: "docs/guides/typed-row-store.md",
    slug: "guides/typed-row-store",
    section: "Guides",
    shortTitle: "Typed row store",
    order: 7,
  },
  {
    src: "docs/guides/document-ingestion.md",
    slug: "guides/document-ingestion",
    section: "Guides",
    shortTitle: "Document ingestion",
    order: 8,
  },
  {
    src: "docs/guides/document-chunking.md",
    slug: "guides/document-chunking",
    section: "Guides",
    shortTitle: "Document chunking",
    order: 9,
  },
  {
    src: "docs/guides/document-embedding.md",
    slug: "guides/document-embedding",
    section: "Guides",
    shortTitle: "Document embedding",
    order: 10,
  },
  {
    src: "docs/guides/jsonl-migration.md",
    slug: "guides/jsonl-migration",
    section: "Guides",
    shortTitle: "JSONL migration",
    order: 11,
  },
  {
    src: "docs/guides/embedded-bindings.md",
    slug: "guides/embedded-bindings",
    section: "Guides",
    shortTitle: "Embedded bindings (Rust & Python)",
    order: 12,
  },
];

const SRC_TO_ROUTE = new Map(GUIDE_SPECS.map((g) => [g.src, `/docs/${g.slug}`]));
const GH_BASE = "https://github.com/tree-db/treedb/blob/main/";

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s/g, "-");
}

function sanitizeHeadingText(text) {
  // BRAND_GUIDE.md requires declarative headings without question marks.
  return text.replace(/[?？]+/g, "").trim();
}

function rewriteLinks(markdown, srcPath) {
  const srcDir = path.posix.dirname(srcPath);
  return markdown.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (full, label, href) => {
    if (/^(?:https?:|mailto:|#)/.test(href)) return full;
    const [targetPath, hash] = href.split("#");
    if (!targetPath) return full;
    const resolved = path.posix.normalize(path.posix.join(srcDir, targetPath));
    const internalRoute = SRC_TO_ROUTE.get(resolved);
    if (internalRoute) {
      return `[${label}](${internalRoute}${hash ? "#" + hash : ""})`;
    }
    return `[${label}](${GH_BASE}${resolved}${hash ? "#" + hash : ""})`;
  });
}

function extractLeadParagraph(body) {
  const lines = body.split("\n");
  const para = [];
  let inCode = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (!line) {
      if (para.length) break;
      continue;
    }
    if (line.startsWith("#") || line.startsWith(">") || line.startsWith("|") || line.startsWith("- ")) {
      if (para.length) break;
      continue;
    }
    para.push(line);
  }
  return para
    .join(" ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_]/g, "")
    .trim();
}

const guides = GUIDE_SPECS.map((spec) => {
  const fullPath = path.join(repoDir, spec.src);
  const raw = readFileSync(fullPath, "utf8").replace(/\r\n/g, "\n");
  const lines = raw.split("\n");
  let title = spec.shortTitle;
  let startIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^#\s+(.+)$/);
    if (m) {
      title = sanitizeHeadingText(m[1]);
      startIdx = i + 1;
      break;
    }
  }

  let body = lines.slice(startIdx).join("\n").trim();
  body = rewriteLinks(body, spec.src);

  // Extract H2/H3 headings for TOC and ensure unique IDs + no question marks.
  const usedIds = new Map();
  const headings = [];
  let inFence = false;
  const cleanedLines = body.split("\n").map((line) => {
    if (line.trim().startsWith("```")) {
      inFence = !inFence;
      return line;
    }
    if (inFence) return line;
    const m = line.match(/^(#{2,4})\s+(.+)$/);
    if (!m) return line;
    const level = m[1].length;
    const cleanText = sanitizeHeadingText(m[2]);
    let baseId = slugifyHeading(cleanText) || "section";
    const count = usedIds.get(baseId) ?? 0;
    usedIds.set(baseId, count + 1);
    const id = count === 0 ? baseId : `${baseId}-${count + 1}`;
    if (level === 2 || level === 3) {
      headings.push({ level, id, text: cleanText.replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") });
    }
    return `${m[1]} ${cleanText}`;
  });
  body = cleanedLines.join("\n");

  const summary = extractLeadParagraph(body) || `${title} for TreeDB.`;

  return {
    slug: spec.slug,
    route: `/docs/${spec.slug}`,
    markdownPath: `/docs/${spec.slug}.md`,
    section: spec.section,
    shortTitle: spec.shortTitle,
    order: spec.order,
    title,
    summary,
    sourcePath: spec.src,
    githubUrl: `${GH_BASE}${spec.src}`,
    headings,
    body,
  };
});

const out = {
  repo: "tree-db/treedb",
  commit,
  guides,
};

const outPath = path.resolve("src/data/treedb-guides.json");
writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`wrote ${guides.length} guides to ${outPath}`);
