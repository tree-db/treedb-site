import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildBlogAtlas,
  exportBlogAtlas,
  parseArgs,
} from "../scripts/blog/export-treedb-jsonl.mjs";

const EXPECTED_DOC_KEYS = [
  "id",
  "title",
  "url",
  "date",
  "author",
  "tags",
  "summary",
  "body",
  "headings",
  "backlinks",
];

function withTempDir(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("exportBlogAtlas produces byte-identical documents.jsonl and search.config.json across runs", () => {
  withTempDir("treedb-blog-export-", tmp => {
    const out1 = path.join(tmp, "run1");
    const out2 = path.join(tmp, "run2");

    exportBlogAtlas({ outDir: out1 });
    exportBlogAtlas({ outDir: out2 });

    const jsonl1 = fs.readFileSync(path.join(out1, "documents.jsonl"), "utf8");
    const jsonl2 = fs.readFileSync(path.join(out2, "documents.jsonl"), "utf8");
    const cfg1 = fs.readFileSync(path.join(out1, "search.config.json"), "utf8");
    const cfg2 = fs.readFileSync(path.join(out2, "search.config.json"), "utf8");

    assert.equal(jsonl1, jsonl2);
    assert.equal(cfg1, cfg2);
    assert.ok(jsonl1.endsWith("\n"));
    assert.ok(cfg1.endsWith("\n"));
  });
});

test("documents.jsonl adheres to canonical schema for every published post", () => {
  withTempDir("treedb-blog-export-schema-", tmp => {
    const blogIndex = JSON.parse(fs.readFileSync(path.resolve("src/data/blog-index.json"), "utf8"));
    const { jsonlPath } = exportBlogAtlas({ outDir: tmp });
    const raw = fs.readFileSync(jsonlPath, "utf8");
    const lines = raw.trimEnd().split("\n");

    assert.equal(lines.length, blogIndex.posts.length);

    const parsed = lines.map(line => JSON.parse(line));
    const expectedIds = blogIndex.posts.map(post => post.slug);
    assert.deepEqual(
      parsed.map(doc => doc.id),
      expectedIds,
    );

    for (const doc of parsed) {
      assert.deepEqual(Object.keys(doc), EXPECTED_DOC_KEYS);
      assert.equal(typeof doc.id, "string");
      assert.ok(doc.id.length > 0);
      assert.equal(typeof doc.title, "string");
      assert.ok(doc.title.length > 0);
      assert.equal(doc.url, `https://treedb.dev/blog/${doc.id}`);
      assert.equal(typeof doc.date, "string");
      assert.ok(Number.isFinite(Date.parse(doc.date)));
      assert.equal(typeof doc.author, "string");
      assert.ok(doc.author.length > 0);
      assert.ok(Array.isArray(doc.tags) && doc.tags.length > 0);
      assert.deepEqual(doc.tags, [...doc.tags].sort());
      assert.equal(typeof doc.summary, "string");
      assert.ok(doc.summary.length > 0);
      assert.equal(typeof doc.body, "string");
      assert.ok(doc.body.length > 0);
      assert.equal(doc.body.startsWith("---\n"), false, `${doc.id} body must strip frontmatter`);
      assert.equal(doc.body.includes("\r\n"), false, `${doc.id} body must use LF newlines`);
      assert.ok(Array.isArray(doc.headings) && doc.headings.length > 0);
      for (const heading of doc.headings) {
        assert.deepEqual(Object.keys(heading), ["depth", "text", "id"]);
        assert.equal(typeof heading.depth, "number");
        assert.equal(typeof heading.text, "string");
        assert.equal(typeof heading.id, "string");
      }
      assert.ok(Array.isArray(doc.backlinks));
      assert.deepEqual(doc.backlinks, [...doc.backlinks].sort());
    }
  });
});

test("search.config.json matches Object-Storage Search metadata, facets, and tabs shape", () => {
  withTempDir("treedb-blog-export-config-", tmp => {
    const blogIndex = JSON.parse(fs.readFileSync(path.resolve("src/data/blog-index.json"), "utf8"));
    const { configPath } = exportBlogAtlas({ outDir: tmp });
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

    assert.equal(config.id, "treedb-blog");
    assert.equal(typeof config.name, "string");
    assert.ok(config.name.length > 0);
    assert.equal(typeof config.description, "string");
    assert.ok(config.description.length > 0);
    assert.equal(config.site_url, "https://treedb.dev/blog");
    assert.equal(config.repo_url, "https://github.com/tree-db/treedb-site");
    assert.equal(config.url_template, "https://treedb.dev/blog/{slug}");
    assert.equal(config.manifest_url, "https://treedb.dev/blog/index.json");

    assert.ok(Array.isArray(config.facets));
    const facetKeys = config.facets.map(f => f.key);
    assert.deepEqual(facetKeys, ["tag", "author"]);

    const tagFacet = config.facets.find(f => f.key === "tag");
    assert.equal(tagFacet.field, "tags");
    assert.equal(tagFacet.multi, true);
    assert.deepEqual(
      tagFacet.values,
      blogIndex.tags.map(entry => ({ value: entry.tag, count: entry.count })),
    );

    const authorFacet = config.facets.find(f => f.key === "author");
    assert.equal(authorFacet.field, "author");
    assert.equal(authorFacet.multi, false);
    assert.deepEqual(authorFacet.values, [
      { value: "TreeDB Engineering", count: blogIndex.posts.length },
    ]);

    assert.ok(Array.isArray(config.tabs) && config.tabs.length >= 2);
    assert.deepEqual(
      config.tabs.map(t => t.id),
      ["all", "tags", "authors"],
    );
  });
});

test("buildBlogAtlas fails closed on draft posts, duplicates, and missing source files", () => {
  withTempDir("treedb-blog-export-errors-", tmp => {
    const draftFile = path.join(tmp, "draft-post.md");
    fs.writeFileSync(
      draftFile,
      [
        "---",
        'title: "Draft"',
        'slug: "draft-post"',
        'date: "2026-12-01"',
        'author: "TreeDB Engineering"',
        'summary: "Not ready."',
        'tags: ["wip"]',
        "draft: true",
        "---",
        "",
        "Secret draft content.",
        "",
      ].join("\n"),
      "utf8",
    );

    assert.throws(
      () =>
        buildBlogAtlas({
          index: {
            version: 1,
            posts: [
              {
                slug: "draft-post",
                title: "Draft",
                date: "2026-12-01",
                author: "TreeDB Engineering",
                summary: "Not ready.",
                tags: ["wip"],
                headings: [],
                backlinks: [],
                sourceFile: "draft-post.md",
              },
            ],
          },
          postsDir: tmp,
        }),
      /Refusing to export draft post/,
    );

    assert.throws(
      () =>
        buildBlogAtlas({
          index: {
            version: 1,
            posts: [
              { slug: "missing", title: "Missing", date: "2026-12-01", author: "A", summary: "S", tags: ["t"] },
            ],
          },
          postsDir: tmp,
        }),
      /Missing Markdown source/,
    );

    assert.throws(
      () =>
        buildBlogAtlas({
          index: {
            version: 1,
            posts: [
              { slug: "dup", title: "A", date: "2026-12-01", author: "A", summary: "S", tags: ["t"] },
              { slug: "dup", title: "B", date: "2026-12-02", author: "A", summary: "S", tags: ["t"] },
            ],
          },
          postsDir: tmp,
        }),
      /Duplicate post slug/,
    );
  });
});

test("CLI accepts --out and validates flags", () => {
  assert.equal(parseArgs(["--out", "/tmp/demo"]).outDir, path.resolve("/tmp/demo"));
  assert.equal(parseArgs(["--out=/tmp/demo2"]).outDir, path.resolve("/tmp/demo2"));
  assert.throws(() => parseArgs(["--out"]), /Missing value for --out/);
  assert.throws(() => parseArgs(["--unknown"]), /Unknown argument/);

  withTempDir("treedb-blog-export-cli-", tmp => {
    const outDir = path.join(tmp, "atlas");
    execFileSync(process.execPath, [
      path.resolve("scripts/blog/export-treedb-jsonl.mjs"),
      "--out",
      outDir,
    ]);
    assert.ok(fs.existsSync(path.join(outDir, "documents.jsonl")));
    assert.ok(fs.existsSync(path.join(outDir, "search.config.json")));
  });
});
