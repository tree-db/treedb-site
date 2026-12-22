import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CORE_PRODUCT_PAGES,
  buildSearchCorpus,
  exportSearchCorpus,
  parseArgs,
} from "../scripts/search/build-corpus.mjs";

function withTempDir(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function sha256(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

test("exportSearchCorpus produces byte-identical documents.jsonl, search.config.json, and manifest across runs", () => {
  withTempDir("treedb-search-corpus-", tmp => {
    const out1 = path.join(tmp, "run1");
    const out2 = path.join(tmp, "run2");
    const manifest1 = path.join(tmp, "manifest1.json");
    const manifest2 = path.join(tmp, "manifest2.json");

    exportSearchCorpus({ outDir: out1, manifestPath: manifest1 });
    exportSearchCorpus({ outDir: out2, manifestPath: manifest2 });

    const jsonl1 = fs.readFileSync(path.join(out1, "documents.jsonl"), "utf8");
    const jsonl2 = fs.readFileSync(path.join(out2, "documents.jsonl"), "utf8");
    const cfg1 = fs.readFileSync(path.join(out1, "search.config.json"), "utf8");
    const cfg2 = fs.readFileSync(path.join(out2, "search.config.json"), "utf8");
    const man1 = fs.readFileSync(manifest1, "utf8");
    const man2 = fs.readFileSync(manifest2, "utf8");

    assert.equal(jsonl1, jsonl2);
    assert.equal(cfg1, cfg2);
    assert.equal(man1, man2);
    assert.ok(jsonl1.endsWith("\n"));
    assert.ok(cfg1.endsWith("\n"));
    assert.ok(man1.endsWith("\n"));
  });
});

test("committed search-corpus-manifest.json matches freshly compiled corpus", () => {
  const manifestPath = path.resolve("src/data/search-corpus-manifest.json");
  const committed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const { manifest, jsonlContent, configContent } = buildSearchCorpus();

  assert.deepEqual(committed, manifest);
  assert.equal(committed.sha256.documentsJsonl, sha256(jsonlContent));
  assert.equal(committed.sha256.searchConfigJson, sha256(configContent));
  assert.equal(committed.corpus, "treedb-dev");
  assert.equal(committed.siteUrl, "https://treedb.dev");
  assert.equal(committed.corpusPrefix, "treedb-dev");
  assert.equal(committed.coverage.docsRoutesCovered, committed.coverage.docsRoutesTotal);
});

test("documents.jsonl covers treedb.dev only with valid schema, deep-link anchors, and facets", () => {
  const apiData = JSON.parse(fs.readFileSync(path.resolve("src/data/treedb-api.json"), "utf8"));
  const guidesData = JSON.parse(fs.readFileSync(path.resolve("src/data/treedb-guides.json"), "utf8"));
  const docsRoutes = JSON.parse(fs.readFileSync(path.resolve("src/data/docs-routes.json"), "utf8"));
  const blogIndex = JSON.parse(fs.readFileSync(path.resolve("src/data/blog-index.json"), "utf8"));

  const { documents } = buildSearchCorpus();
  const seenIds = new Set();
  const coveredUrls = new Set();

  for (const doc of documents) {
    assert.equal(typeof doc.id, "string");
    assert.ok(doc.id.length > 0);
    assert.equal(seenIds.has(doc.id), false, `duplicate id: ${doc.id}`);
    seenIds.add(doc.id);

    assert.equal(typeof doc.title, "string");
    assert.ok(doc.title.length > 0, `empty title for ${doc.id}`);
    assert.equal(typeof doc.section, "string");
    assert.equal(typeof doc.kind, "string");
    assert.equal(typeof doc.section_title, "string");
    assert.ok(doc.section_title.length > 0, `empty section_title for ${doc.id}`);
    assert.equal(typeof doc.summary, "string");
    assert.ok(doc.summary.length > 0, `empty summary for ${doc.id}`);
    assert.equal(typeof doc.body, "string");
    assert.ok(doc.body.length > 0, `empty body for ${doc.id}`);
    assert.equal(doc.body.includes("\r\n"), false, `CRLF found in ${doc.id}`);

    const parsed = new URL(doc.url);
    assert.equal(parsed.protocol, "https:", `non-https url for ${doc.id}`);
    assert.equal(parsed.hostname, "treedb.dev", `non-treedb.dev host for ${doc.id}`);
    coveredUrls.add(`${parsed.origin}${parsed.pathname}`);

    if (doc.markdown_url) {
      const mdParsed = new URL(doc.markdown_url);
      assert.equal(mdParsed.protocol, "https:");
      assert.equal(mdParsed.hostname, "treedb.dev");
    }

    assert.ok(Array.isArray(doc.tags) && doc.tags.length > 0, `missing tags for ${doc.id}`);
    assert.deepEqual(doc.tags, [...new Set(doc.tags)].sort());

    assert.ok(Array.isArray(doc.headings), `missing headings array for ${doc.id}`);
    for (const h of doc.headings) {
      assert.equal(typeof h.depth, "number");
      assert.equal(typeof h.text, "string");
      assert.equal(typeof h.id, "string");
      assert.ok(h.id.length > 0, `empty heading anchor in ${doc.id}`);
    }

    if (doc.kind === "api-func" || doc.kind === "api-type") {
      assert.ok(doc.anchor && doc.url.endsWith(`#${doc.anchor}`), `missing #anchor deep link for ${doc.id}`);
    }
    if (doc.kind === "blog-post") {
      assert.equal(doc.body.startsWith("---\n"), false, `frontmatter leaked in ${doc.id}`);
    }
  }

  // Every route in docs-routes.json must be present in documents.jsonl.
  for (const route of Object.keys(docsRoutes)) {
    assert.ok(coveredUrls.has(`https://treedb.dev${route}`), `missing docs route: ${route}`);
  }

  // Every core product page must be present with section headings.
  for (const page of CORE_PRODUCT_PAGES) {
    const doc = documents.find(d => d.id === `page:${page.slug}`);
    assert.ok(doc, `missing product page: ${page.slug}`);
    assert.equal(doc.url, `https://treedb.dev${page.route}`);
    assert.ok(doc.headings.length > 0, `product page ${page.slug} has no section headings`);
  }

  // Counts match upstream sources.
  assert.equal(
    documents.filter(d => d.kind === "api-package").length,
    apiData.packages.length,
  );
  assert.equal(
    documents.filter(d => d.kind === "guide").length,
    guidesData.guides.length,
  );
  assert.equal(
    documents.filter(d => d.kind === "blog-post").length,
    blogIndex.posts.length,
  );

  // Spot-check engine.astro dynamic heading resolution.
  const engineDoc = documents.find(d => d.id === "page:engine");
  assert.ok(engineDoc.headings.some(h => h.id === "search" && !h.text.includes("{")));
});

test("search.config.json uses Object-Storage Search metadata, facets, and tabs", () => {
  const { documents, searchConfig } = buildSearchCorpus();

  assert.equal(searchConfig.id, "treedb-dev");
  assert.equal(searchConfig.site_url, "https://treedb.dev");
  assert.equal(searchConfig.corpus_prefix, "treedb-dev");
  assert.equal(searchConfig.repo_url, "https://github.com/tree-db/treedb-site");
  assert.match(searchConfig.description, /Object-Storage Search/);

  const facetKeys = searchConfig.facets.map(f => f.key);
  assert.deepEqual(facetKeys, ["section", "kind", "tag"]);

  const sectionFacet = searchConfig.facets.find(f => f.key === "section");
  const totalFromSections = sectionFacet.values.reduce((acc, entry) => acc + entry.count, 0);
  assert.equal(totalFromSections, documents.length);

  assert.deepEqual(
    searchConfig.tabs.map(t => t.id),
    ["all", "api", "guides", "blog", "product"],
  );
});

test("CLI accepts --out and --no-manifest and validates flags", () => {
  assert.equal(parseArgs(["--out", "/tmp/demo"]).outDir, path.resolve("/tmp/demo"));
  assert.equal(parseArgs(["--out=/tmp/demo2"]).outDir, path.resolve("/tmp/demo2"));
  assert.equal(parseArgs(["--no-manifest"]).writeManifest, false);
  assert.throws(() => parseArgs(["--out"]), /Missing value for --out/);
  assert.throws(() => parseArgs(["--manifest"]), /Missing value for --manifest/);
  assert.throws(() => parseArgs(["--unknown"]), /Unknown argument/);

  withTempDir("treedb-search-corpus-cli-", tmp => {
    const outDir = path.join(tmp, "out");
    execFileSync(process.execPath, [
      path.resolve("scripts/search/build-corpus.mjs"),
      "--out",
      outDir,
      "--no-manifest",
    ]);
    assert.ok(fs.existsSync(path.join(outDir, "documents.jsonl")));
    assert.ok(fs.existsSync(path.join(outDir, "search.config.json")));
  });
});
