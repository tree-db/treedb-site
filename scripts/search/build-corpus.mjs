import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseFrontmatter } from "../blog/build-index.mjs";
import { searchExample } from "../../src/data/product.mjs";
import { databaseCases } from "../../src/data/use-cases.mjs";
import {
  controlDecompositionRows,
  deploymentModes,
  distributedMeta,
  optimizationWaves,
  raftFeatures,
  waveMatrixRows,
} from "../../src/data/distributed.mjs";

export const DEFAULT_SITE_URL = "https://treedb.dev";
export const DEFAULT_CORPUS_ID = "treedb-dev";
export const DEFAULT_CORPUS_PREFIX = "treedb-dev";
export const DEFAULT_REPO_URL = "https://github.com/tree-db/treedb-site";
export const DEFAULT_MANIFEST_URL = `${DEFAULT_SITE_URL}/search/v1/manifest.json`;

export const DEFAULT_ROOT_DIR = path.resolve(".");
export const DEFAULT_OUT_DIR = path.resolve("dist/treedb-dev-search");
export const DEFAULT_MANIFEST_PATH = path.resolve("src/data/search-corpus-manifest.json");

export const CORE_PRODUCT_PAGES = [
  { slug: "engine", route: "/engine", markdownPath: "/engine.md", tags: ["engine", "kv", "indexes", "search"] },
  {
    slug: "object-storage",
    route: "/object-storage",
    markdownPath: "/object-storage.md",
    tags: ["object-storage", "s3", "r2", "wasm", "snapshots"],
  },
  {
    slug: "distributed",
    route: "/distributed",
    markdownPath: "/distributed.md",
    tags: ["distributed", "cluster", "raft", "consensus", "safekeeper", "virtuallog", "s3cas"],
  },
  {
    slug: "analytics",
    route: "/analytics",
    markdownPath: "/analytics.md",
    tags: ["analytics", "json", "column-store", "sql"],
  },
  {
    slug: "benchmarks",
    route: "/benchmarks",
    markdownPath: "/benchmarks.md",
    tags: ["benchmarks", "performance", "jsonbench", "searchbench"],
  },
  {
    slug: "use-cases",
    route: "/use-cases",
    markdownPath: "/use-cases.md",
    tags: ["use-cases", "examples", "documents", "search"],
  },
  {
    slug: "verification",
    route: "/verification",
    markdownPath: "/verification.md",
    tags: ["verification", "lean4", "crash-durability", "testing"],
  },
];

const SECTION_ORDER = new Map([
  ["product", 0],
  ["guides", 1],
  ["docs", 2],
  ["api", 3],
  ["blog", 4],
]);

function compareStrings(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sha256(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
}

function normalizeTags(tags) {
  const unique = new Set();
  for (const raw of tags) {
    const tag = String(raw ?? "")
      .trim()
      .toLowerCase();
    if (tag.length > 0) unique.add(tag);
  }
  return [...unique].sort(compareStrings);
}

function slugifyTag(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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

function countByField(documents, field) {
  const counts = new Map();
  for (const doc of documents) {
    const value = doc[field];
    if (typeof value !== "string" || value.length === 0) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const result = {};
  for (const [key, count] of [...counts.entries()].sort(([a], [b]) => compareStrings(a, b))) {
    result[key] = count;
  }
  return result;
}

function assertCanonicalTreeDbUrl(url, docId) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid canonical URL "${url}" for document "${docId}"`);
  }
  if (parsed.origin !== DEFAULT_SITE_URL) {
    throw new Error(
      `Document "${docId}" URL must be scoped strictly to ${DEFAULT_SITE_URL} (got "${url}")`,
    );
  }
}

function decodeHtmlEntities(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&middot;/g, "·")
    .replace(/&nbsp;/g, " ");
}

function stripTagsAndExpressions(raw) {
  return decodeHtmlEntities(
    String(raw ?? "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<pre[\s\S]*?<\/pre>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\{[^}]*\}/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

function extractAstroFrontmatterVar(frontmatter, name) {
  const constRe = new RegExp(`(?:const|let)\\s+${name}\\s*=\\s*"([^"]*)"`);
  const constMatch = frontmatter.match(constRe);
  if (constMatch) return constMatch[1];

  const jsonRe = new RegExp(`(?:"${name}"|${name})\\s*:\\s*"([^"]*)"`);
  const jsonMatch = frontmatter.match(jsonRe);
  if (jsonMatch) return jsonMatch[1];

  return "";
}

function loadRootProductData(resolvedRoot) {
  if (resolvedRoot === DEFAULT_ROOT_DIR) {
    return { searchExampleTitle: searchExample.title, cases: databaseCases };
  }
  let searchExampleTitle = searchExample.title;
  const productPath = path.join(resolvedRoot, "src/data/product.mjs");
  if (fs.existsSync(productPath)) {
    const src = fs.readFileSync(productPath, "utf8");
    const match = /export\s+const\s+searchExample\s*=\s*\{[\s\S]*?title\s*:\s*["']([^"']+)["']/.exec(src);
    if (match) searchExampleTitle = match[1];
  }
  let cases = [];
  const useCasesPath = path.join(resolvedRoot, "src/data/use-cases.mjs");
  if (fs.existsSync(useCasesPath)) {
    const src = fs.readFileSync(useCasesPath, "utf8");
    const blockMatch = /export\s+const\s+databaseCases\s*=\s*\[([\s\S]*?)\];/.exec(src);
    if (blockMatch) {
      const entryRe = /id\s*:\s*["']([^"']+)["']\s*,\s*title\s*:\s*(?:["']([^"']+)["']|searchExample\.title)(?:\s*,\s*summary\s*:\s*(?:["']([^"']+)["']|`([^`]*)`))?/g;
      for (const m of blockMatch[1].matchAll(entryRe)) {
        cases.push({
          id: m[1],
          title: m[2] ?? searchExampleTitle,
          summary: m[3] ?? m[4] ?? "",
        });
      }
    }
  }
  return { searchExampleTitle, cases };
}

function resolveHeadingExpression(raw, pageSlug, searchExampleTitle = searchExample.title) {
  let trimmed = String(raw ?? "").trim();
  if (pageSlug === "engine" && trimmed === "{searchExample.title}") {
    return searchExampleTitle;
  }
  if (trimmed.includes("{distributedMeta.")) {
    trimmed = trimmed.replace(/\{distributedMeta\.([A-Za-z0-9_]+)\}/g, (_, key) =>
      Object.prototype.hasOwnProperty.call(distributedMeta, key) ? String(distributedMeta[key]) : "",
    );
  }
  return stripTagsAndExpressions(trimmed);
}

function extractProductPage(pageDef, pagesDir, productData) {
  const filePath = path.join(pagesDir, `${pageDef.slug}.astro`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing product page source: ${filePath}`);
  }
  const source = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
  const fmMatch = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const frontmatter = fmMatch ? fmMatch[1] : "";
  const template = fmMatch ? fmMatch[2] : source;

  const title = extractAstroFrontmatterVar(frontmatter, "title");
  const description = extractAstroFrontmatterVar(frontmatter, "description");
  if (!title) {
    throw new Error(`Missing title metadata in ${filePath}`);
  }
  if (!description) {
    throw new Error(`Missing description metadata in ${filePath}`);
  }

  const headings = [];
  const seenAnchors = new Set();
  const bodyChunks = [];

  const heroMatch = template.match(/<Hero\b[^>]*title="([^"]+)"[^>]*>([\s\S]*?)<\/Hero>/);
  if (heroMatch) {
    bodyChunks.push(heroMatch[1].trim());
    const heroText = resolveHeadingExpression(heroMatch[2], pageDef.slug, productData?.searchExampleTitle ?? searchExample.title);
    if (heroText) bodyChunks.push(heroText);
  }

  const searchExampleTitle = productData?.searchExampleTitle ?? searchExample.title;
  const cases = productData?.cases ?? databaseCases;

  const sectionRe = /<Section\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)(?=<Section\b|<\/Page>|$)/g;
  for (const match of template.matchAll(sectionRe)) {
    const id = match[1];
    const sectionBody = match[2];
    const h2Match = sectionBody.match(/<h2[^>]*>([\s\S]*?)<\/h2>/);
    const headingText = h2Match ? resolveHeadingExpression(h2Match[1], pageDef.slug, searchExampleTitle) : "";
    if (headingText && !seenAnchors.has(id)) {
      seenAnchors.add(id);
      headings.push({ depth: 2, text: headingText, id });
    }
    const proseMatches = [...sectionBody.matchAll(/<(?:h2|h3|p|li)\b[^>]*>([\s\S]*?)<\/(?:h2|h3|p|li)>/g)];
    for (const proseMatch of proseMatches) {
      const text = resolveHeadingExpression(proseMatch[1], pageDef.slug, searchExampleTitle);
      if (text) bodyChunks.push(text);
    }
  }

  if (pageDef.slug === "use-cases") {
    for (const item of cases) {
      if (!seenAnchors.has(item.id)) {
        seenAnchors.add(item.id);
        headings.push({ depth: 3, text: item.title, id: item.id });
      }
      bodyChunks.push(`${item.title}: ${item.summary ?? item.description ?? ""}`.trim());
    }
  }

  if (pageDef.slug === "distributed") {
    bodyChunks.push(
      `Bare-metal qualification (main@${distributedMeta.revision}; Wave 0 ${distributedMeta.baselineRevision}, Wave 2 ${distributedMeta.wave2Revision}, Wave 3 ${distributedMeta.revision}): ${distributedMeta.totalRuns} runs (${distributedMeta.matrixRuns} full-matrix + ${distributedMeta.controlRuns} control runs), 0 errors.`,
    );
    for (const row of deploymentModes) {
      bodyChunks.push(`${row.mode} (${row.binary}): ${row.logTier}. ${row.objectStore}. ${row.bestFor}`);
    }
    for (const row of raftFeatures) {
      bodyChunks.push(`${row.area} (${row.components}): ${row.details}`);
    }
    for (const row of waveMatrixRows) {
      bodyChunks.push(`${row.workload}: Wave 0 ${row.w0}, Wave 2 ${row.w2}, Wave 3 ${row.w3} (${row.w3w2} vs Wave 2, ${row.w3w0} vs Wave 0).`);
    }
    for (const wave of optimizationWaves) {
      bodyChunks.push(`${wave.wave}: ${wave.changes}`);
    }
    for (const row of controlDecompositionRows) {
      bodyChunks.push(`${row.layer}: c=1 ${row.c1}, c=16 ${row.c16}, c=64 ${row.c64}, linearizable c=16 ${row.lin16}. ${row.takeaway}`);
    }
  }

  // Deduplicate adjacent identical chunks while preserving order.
  const dedupedBody = [];
  for (const chunk of bodyChunks) {
    if (chunk && dedupedBody[dedupedBody.length - 1] !== chunk) {
      dedupedBody.push(chunk);
    }
  }

  const url = `${DEFAULT_SITE_URL}${pageDef.route}`;
  const doc = {
    id: `page:${pageDef.slug}`,
    title,
    url,
    section: "product",
    kind: "product-page",
    section_title: "Product",
    summary: description,
    body: dedupedBody.join("\n\n") || description,
    tags: normalizeTags(["product", ...pageDef.tags]),
    headings,
    markdown_url: `${DEFAULT_SITE_URL}${pageDef.markdownPath}`,
  };
  return { doc, sourcePath: path.relative(path.dirname(path.dirname(pagesDir)), filePath) };
}

function buildGuideDocuments(guidesData, docsRoutes) {
  const docs = [];
  const coveredRoutes = new Set();

  for (const guide of guidesData.guides) {
    const route = String(guide.route ?? "").trim();
    if (!route.startsWith("/")) {
      throw new Error(`Invalid guide route "${route}" for "${guide.slug}"`);
    }
    coveredRoutes.add(route);

    const url = `${DEFAULT_SITE_URL}${route}`;
    const markdownPath = docsRoutes[route] ?? guide.markdownPath ?? "";
    const headings = Array.isArray(guide.headings)
      ? guide.headings.map(h => ({
          depth: Number(h.level ?? h.depth ?? 2),
          text: normalizeText(h.text),
          id: normalizeText(h.id),
        }))
      : [];

    const sectionTag = slugifyTag(guide.section);
    const slugTags = String(guide.slug ?? "")
      .split("/")
      .map(slugifyTag)
      .filter(Boolean);

    const doc = {
      id: `guide:${guide.slug}`,
      title: normalizeText(guide.title),
      url,
      section: "guides",
      kind: "guide",
      section_title: normalizeText(guide.section || "Guides"),
      summary: normalizeText(guide.summary),
      body: normalizeText(guide.body),
      tags: normalizeTags(["docs", "guide", sectionTag, ...slugTags]),
      headings,
    };
    if (markdownPath) {
      doc.markdown_url = `${DEFAULT_SITE_URL}${markdownPath}`;
    }
    docs.push(doc);
  }

  return { docs, coveredRoutes };
}

function formatDeclSummary(decl) {
  return normalizeText(decl).replace(/\s+/g, " ").slice(0, 240);
}

function buildApiDocuments(apiData, docsRoutes) {
  const docs = [];
  const coveredRoutes = new Set();
  let apiPackages = 0;
  let apiFuncs = 0;
  let apiTypes = 0;

  // Ensure the Go package index route (/docs/pkg) from docs-routes.json is covered.
  const pkgIndexRoute = "/docs/pkg";
  if (docsRoutes[pkgIndexRoute]) {
    coveredRoutes.add(pkgIndexRoute);
    const pkgGroups = [...new Set(apiData.packages.map(pkg => String(pkg.group ?? "").trim()).filter(Boolean))];
    docs.push({
      id: "docs:pkg",
      title: "Go API Reference — TreeDB Packages",
      url: `${DEFAULT_SITE_URL}${pkgIndexRoute}`,
      section: "docs",
      kind: "docs-index",
      section_title: "Go API Reference",
      summary: `Index of ${apiData.packages.length} Go packages in ${apiData.module} (${apiData.version}).`,
      body: apiData.packages
        .map(pkg => `${pkg.importPath} (${pkg.group}): ${pkg.synopsis || pkg.name}`)
        .join("\n"),
      tags: normalizeTags(["docs", "api", "go", "reference"]),
      headings: pkgGroups.map(groupName => ({
        depth: 2,
        text: groupName,
        id: `group-${groupName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      })),
      markdown_url: `${DEFAULT_SITE_URL}${docsRoutes[pkgIndexRoute]}`,
    });
  }

  for (const pkg of apiData.packages) {
    apiPackages += 1;
    const route = `/docs/pkg/${pkg.slug}`;
    coveredRoutes.add(route);
    const pkgUrl = `${DEFAULT_SITE_URL}${route}`;
    const markdownPath = docsRoutes[route] ?? `${route}.md`;
    const groupTag = slugifyTag(pkg.group);
    const pkgNameTag = slugifyTag(pkg.name);

    const pkgHeadings = [];
    if (pkg.doc) {
      pkgHeadings.push({ depth: 2, text: "Overview", id: "pkg-overview" });
    }
    if ((pkg.consts ?? []).length > 0) {
      pkgHeadings.push({ depth: 2, text: "Constants", id: "pkg-constants" });
    }
    if ((pkg.vars ?? []).length > 0) {
      pkgHeadings.push({ depth: 2, text: "Variables", id: "pkg-variables" });
    }
    for (const fn of pkg.funcs ?? []) {
      pkgHeadings.push({ depth: 3, text: fn.name, id: fn.name });
    }
    for (const t of pkg.types ?? []) {
      pkgHeadings.push({ depth: 3, text: `type ${t.name}`, id: t.name });
      for (const fn of t.funcs ?? []) {
        pkgHeadings.push({ depth: 4, text: fn.name, id: fn.name });
      }
      for (const m of t.methods ?? []) {
        pkgHeadings.push({ depth: 4, text: `${t.name}.${m.name}`, id: `${t.name}.${m.name}` });
      }
    }

    const bodyParts = [
      `package ${pkg.name} — import "${pkg.importPath}"`,
      pkg.synopsis ? normalizeText(pkg.synopsis) : "",
      pkg.doc ? normalizeText(pkg.doc) : "",
    ];
    for (const c of pkg.consts ?? []) {
      bodyParts.push([formatDeclSummary(c.decl), normalizeText(c.doc)].filter(Boolean).join("\n"));
    }
    for (const v of pkg.vars ?? []) {
      bodyParts.push([formatDeclSummary(v.decl), normalizeText(v.doc)].filter(Boolean).join("\n"));
    }

    const pkgDoc = {
      id: `api:${pkg.slug}`,
      title: `package ${pkg.name} (${pkg.importPath})`,
      url: pkgUrl,
      section: "api",
      kind: "api-package",
      section_title: normalizeText(pkg.group || "Go API"),
      summary: normalizeText(pkg.synopsis || `Go API reference for ${pkg.importPath}.`),
      body: bodyParts.filter(Boolean).join("\n\n"),
      tags: normalizeTags(["api", "go", "package", groupTag, pkgNameTag]),
      headings: pkgHeadings,
      package: pkg.importPath,
    };
    if (markdownPath) {
      pkgDoc.markdown_url = `${DEFAULT_SITE_URL}${markdownPath}`;
    }
    docs.push(pkgDoc);

    for (const fn of pkg.funcs ?? []) {
      apiFuncs += 1;
      const anchor = String(fn.name).trim();
      const fnSummary = normalizeText(fn.doc).split("\n")[0] || formatDeclSummary(fn.decl);
      const fnDoc = {
        id: `api:${pkg.slug}:func:${anchor}`,
        title: `${pkg.name}.${anchor}`,
        url: `${pkgUrl}#${anchor}`,
        anchor,
        section: "api",
        kind: "api-func",
        section_title: pkg.importPath,
        summary: fnSummary.slice(0, 320),
        body: [normalizeText(fn.decl), normalizeText(fn.doc)].filter(Boolean).join("\n\n"),
        tags: normalizeTags(["api", "go", "func", groupTag, pkgNameTag]),
        headings: [{ depth: 3, text: anchor, id: anchor }],
        package: pkg.importPath,
      };
      if (markdownPath) {
        fnDoc.markdown_url = `${DEFAULT_SITE_URL}${markdownPath}`;
      }
      docs.push(fnDoc);
    }

    for (const t of pkg.types ?? []) {
      apiTypes += 1;
      const anchor = String(t.name).trim();
      const typeHeadings = [{ depth: 3, text: `type ${anchor}`, id: anchor }];
      const typeBody = [normalizeText(t.decl), normalizeText(t.doc)].filter(Boolean);

      for (const fn of t.funcs ?? []) {
        typeHeadings.push({ depth: 4, text: fn.name, id: fn.name });
        typeBody.push([normalizeText(fn.decl), normalizeText(fn.doc)].filter(Boolean).join("\n"));
      }
      for (const m of t.methods ?? []) {
        typeHeadings.push({ depth: 4, text: `${anchor}.${m.name}`, id: `${anchor}.${m.name}` });
        typeBody.push([normalizeText(m.decl), normalizeText(m.doc)].filter(Boolean).join("\n"));
      }
      for (const c of t.consts ?? []) {
        typeBody.push([normalizeText(c.decl), normalizeText(c.doc)].filter(Boolean).join("\n"));
      }

      const typeSummary = normalizeText(t.doc).split("\n")[0] || formatDeclSummary(t.decl);
      const typeDoc = {
        id: `api:${pkg.slug}:type:${anchor}`,
        title: `type ${pkg.name}.${anchor}`,
        url: `${pkgUrl}#${anchor}`,
        anchor,
        section: "api",
        kind: "api-type",
        section_title: pkg.importPath,
        summary: typeSummary.slice(0, 320),
        body: typeBody.filter(Boolean).join("\n\n"),
        tags: normalizeTags(["api", "go", "type", groupTag, pkgNameTag]),
        headings: typeHeadings,
        package: pkg.importPath,
      };
      if (markdownPath) {
        typeDoc.markdown_url = `${DEFAULT_SITE_URL}${markdownPath}`;
      }
      docs.push(typeDoc);
    }
  }

  return { docs, coveredRoutes, apiPackages, apiFuncs, apiTypes };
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

function buildBlogDocuments(blogIndex, postsDir, rootDir) {
  const docs = [];
  const postFiles = [];

  for (const post of blogIndex.posts) {
    const slug = String(post.slug ?? "").trim();
    if (!slug) {
      throw new Error("Invalid blog index entry: missing slug");
    }
    const { fileName, fullPath } = resolvePostFile(post, postsDir);
    const rawMarkdown = fs.readFileSync(fullPath, "utf8");
    const { data: frontmatter, body } = parseFrontmatter(rawMarkdown, fileName);

    if (frontmatter.draft === true) {
      throw new Error(`Refusing to include draft post "${slug}" (${fileName})`);
    }

    const url =
      typeof post.canonical === "string" && post.canonical.trim().length > 0
        ? post.canonical.trim()
        : `${DEFAULT_SITE_URL}/blog/${slug}`;

    const headings = Array.isArray(post.headings)
      ? post.headings.map(heading => ({
          depth: Number(heading.depth ?? 2),
          text: normalizeText(heading.text),
          id: normalizeText(heading.id),
        }))
      : [];

    const backlinks = Array.isArray(post.backlinks)
      ? [...new Set(post.backlinks.map(item => String(item).trim()).filter(Boolean))].sort(
          compareStrings,
        )
      : [];

    docs.push({
      id: `blog:${slug}`,
      title: normalizeText(post.title),
      url,
      section: "blog",
      kind: "blog-post",
      section_title: "Blog",
      summary: normalizeText(post.summary),
      body: normalizeText(body),
      tags: normalizeTags(["blog", ...(Array.isArray(post.tags) ? post.tags : [])]),
      headings,
      date: normalizeText(post.date),
      author: normalizeText(post.author),
      backlinks,
    });
    postFiles.push(path.relative(rootDir, fullPath));
  }

  return { docs, postFiles: postFiles.sort(compareStrings) };
}

export function buildSearchCorpus({ rootDir = DEFAULT_ROOT_DIR } = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const apiPath = path.join(resolvedRoot, "src/data/treedb-api.json");
  const guidesPath = path.join(resolvedRoot, "src/data/treedb-guides.json");
  const docsRoutesPath = path.join(resolvedRoot, "src/data/docs-routes.json");
  const blogIndexPath = path.join(resolvedRoot, "src/data/blog-index.json");
  const postsDir = path.join(resolvedRoot, "src/blog/posts");
  const pagesDir = path.join(resolvedRoot, "src/pages");

  const apiData = JSON.parse(fs.readFileSync(apiPath, "utf8"));
  const guidesData = JSON.parse(fs.readFileSync(guidesPath, "utf8"));
  const docsRoutes = JSON.parse(fs.readFileSync(docsRoutesPath, "utf8"));
  const blogIndex = JSON.parse(fs.readFileSync(blogIndexPath, "utf8"));

  const productData = loadRootProductData(resolvedRoot);
  const productResults = CORE_PRODUCT_PAGES.map(pageDef => extractProductPage(pageDef, pagesDir, productData));
  const productDocs = productResults.map(r => r.doc);
  const guideResult = buildGuideDocuments(guidesData, docsRoutes);
  const apiResult = buildApiDocuments(apiData, docsRoutes);
  const blogResult = buildBlogDocuments(blogIndex, postsDir, resolvedRoot);

  const coveredRoutes = new Set([...guideResult.coveredRoutes, ...apiResult.coveredRoutes]);
  const allDocsRoutes = Object.keys(docsRoutes).sort(compareStrings);
  const missingRoutes = allDocsRoutes.filter(route => !coveredRoutes.has(route));
  if (missingRoutes.length > 0) {
    throw new Error(`Uncovered docs-routes.json entries: ${missingRoutes.join(", ")}`);
  }

  const documents = [
    ...productDocs,
    ...guideResult.docs,
    ...apiResult.docs,
    ...blogResult.docs,
  ];

  // Enforce unique IDs and strict treedb.dev scope.
  const seenIds = new Set();
  for (const doc of documents) {
    if (!doc.id) throw new Error("Document is missing id");
    if (seenIds.has(doc.id)) {
      throw new Error(`Duplicate document id "${doc.id}"`);
    }
    seenIds.add(doc.id);
    assertCanonicalTreeDbUrl(doc.url, doc.id);
    if (doc.markdown_url) {
      assertCanonicalTreeDbUrl(doc.markdown_url, `${doc.id} (markdown_url)`);
    }
  }

  documents.sort((a, b) => {
    const sectionDelta = (SECTION_ORDER.get(a.section) ?? 99) - (SECTION_ORDER.get(b.section) ?? 99);
    if (sectionDelta !== 0) return sectionDelta;
    return compareStrings(a.id, b.id);
  });

  const searchConfig = {
    id: DEFAULT_CORPUS_ID,
    name: "TreeDB Documentation & Reference Search",
    description:
      "Object-Storage Search corpus covering treedb.dev Go API reference, guides, docs routes, engineering blog posts, and core product pages.",
    site_url: DEFAULT_SITE_URL,
    corpus_prefix: DEFAULT_CORPUS_PREFIX,
    repo_url: DEFAULT_REPO_URL,
    manifest_url: DEFAULT_MANIFEST_URL,
    facets: [
      {
        key: "section",
        label: "Section",
        field: "section",
        multi: false,
        values: countFacetValues(documents, doc => [doc.section]),
      },
      {
        key: "kind",
        label: "Kind",
        field: "kind",
        multi: false,
        values: countFacetValues(documents, doc => [doc.kind]),
      },
      {
        key: "tag",
        label: "Tag",
        field: "tags",
        multi: true,
        values: countFacetValues(documents, doc => doc.tags),
      },
    ],
    tabs: [
      { id: "all", label: "All" },
      { id: "api", label: "Go API", facet: "section", value: "api" },
      { id: "guides", label: "Guides", facet: "section", value: "guides" },
      { id: "blog", label: "Blog", facet: "section", value: "blog" },
      { id: "product", label: "Product", facet: "section", value: "product" },
    ],
  };

  const jsonlContent =
    documents.map(doc => JSON.stringify(doc)).join("\n") + (documents.length > 0 ? "\n" : "");
  const configContent = JSON.stringify(searchConfig, null, 2) + "\n";

  const sourceFilePaths = [
    "src/data/blog-index.json",
    "src/data/docs-routes.json",
    "src/data/treedb-api.json",
    "src/data/treedb-guides.json",
    ...CORE_PRODUCT_PAGES.map(p => `src/pages/${p.slug}.astro`),
    ...blogResult.postFiles,
  ].sort(compareStrings);

  const sourceFiles = sourceFilePaths.map(relPath => {
    const absPath = path.join(resolvedRoot, relPath);
    const bytes = fs.readFileSync(absPath);
    return {
      path: relPath,
      sha256: sha256(bytes),
    };
  });

  const manifest = {
    schemaVersion: 1,
    corpus: DEFAULT_CORPUS_ID,
    siteUrl: DEFAULT_SITE_URL,
    corpusPrefix: DEFAULT_CORPUS_PREFIX,
    documentCount: documents.length,
    bytes: {
      documentsJsonl: Buffer.byteLength(jsonlContent, "utf8"),
      searchConfigJson: Buffer.byteLength(configContent, "utf8"),
    },
    sha256: {
      documentsJsonl: sha256(jsonlContent),
      searchConfigJson: sha256(configContent),
    },
    countsBySection: countByField(documents, "section"),
    countsByKind: countByField(documents, "kind"),
    coverage: {
      docsRoutesTotal: allDocsRoutes.length,
      docsRoutesCovered: allDocsRoutes.length - missingRoutes.length,
      apiPackages: apiResult.apiPackages,
      apiFuncs: apiResult.apiFuncs,
      apiTypes: apiResult.apiTypes,
      guides: guideResult.docs.length,
      blogPosts: blogResult.docs.length,
      productPages: productDocs.length,
    },
    sourceFiles,
  };

  return { documents, searchConfig, manifest, jsonlContent, configContent };
}

export function exportSearchCorpus({
  rootDir = DEFAULT_ROOT_DIR,
  outDir = DEFAULT_OUT_DIR,
  manifestPath = DEFAULT_MANIFEST_PATH,
  writeManifest = true,
} = {}) {
  const result = buildSearchCorpus({ rootDir });
  const resolvedOut = path.resolve(outDir);
  fs.mkdirSync(resolvedOut, { recursive: true });

  const jsonlPath = path.join(resolvedOut, "documents.jsonl");
  const configPath = path.join(resolvedOut, "search.config.json");
  fs.writeFileSync(jsonlPath, result.jsonlContent, "utf8");
  fs.writeFileSync(configPath, result.configContent, "utf8");

  let resolvedManifestPath = null;
  if (writeManifest && manifestPath) {
    resolvedManifestPath = path.resolve(manifestPath);
    fs.mkdirSync(path.dirname(resolvedManifestPath), { recursive: true });
    fs.writeFileSync(resolvedManifestPath, JSON.stringify(result.manifest, null, 2) + "\n", "utf8");
  }

  return {
    outDir: resolvedOut,
    jsonlPath,
    configPath,
    manifestPath: resolvedManifestPath,
    ...result,
  };
}

export function parseArgs(argv) {
  let outDir = DEFAULT_OUT_DIR;
  let manifestPath = DEFAULT_MANIFEST_PATH;
  let writeManifest = true;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--no-manifest") {
      writeManifest = false;
    } else if (arg === "--out") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error("Missing value for --out");
      }
      outDir = path.resolve(next);
      i += 1;
    } else if (arg.startsWith("--out=")) {
      const value = arg.slice("--out=".length);
      if (!value) throw new Error("Missing value for --out");
      outDir = path.resolve(value);
    } else if (arg === "--manifest") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error("Missing value for --manifest");
      }
      manifestPath = path.resolve(next);
      i += 1;
    } else if (arg.startsWith("--manifest=")) {
      const value = arg.slice("--manifest=".length);
      if (!value) throw new Error("Missing value for --manifest");
      manifestPath = path.resolve(value);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { outDir, manifestPath, writeManifest, help };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      "Usage: node scripts/search/build-corpus.mjs [--out <dir>] [--manifest <path> | --no-manifest]",
    );
    process.exit(0);
  }
  const result = exportSearchCorpus({
    outDir: args.outDir,
    manifestPath: args.manifestPath,
    writeManifest: args.writeManifest,
  });
  console.log(
    `Compiled ${result.documents.length} treedb.dev search documents to ${result.outDir} (documents.jsonl, search.config.json)`,
  );
  if (result.manifestPath) {
    console.log(`Wrote manifest to ${result.manifestPath}`);
  }
}
