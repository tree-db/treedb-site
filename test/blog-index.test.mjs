import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  compileBlogIndex,
  extractHeadings,
  extractInternalBlogLinks,
  isValidISODate,
  parseFrontmatter,
  validateFrontmatter,
} from "../scripts/blog/build-index.mjs";

function withTempPosts(files, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "treedb-blog-test-"));
  try {
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), content, "utf8");
    }
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function makePost(overrides = {}, body = "Opening paragraph with details.\n\n## Section One\n\nBody text.") {
  const fm = {
    title: "Test Post",
    slug: "test-post",
    date: "2026-12-01",
    author: "TreeDB Engineering",
    summary: "Summary line for test post.",
    tags: ["engineering"],
    ...overrides,
  };
  const lines = ["---"];
  for (const [key, value] of Object.entries(fm)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      lines.push(`${key}: [${value.map(v => JSON.stringify(v)).join(", ")}]`);
    } else if (typeof value === "boolean") {
      lines.push(`${key}: ${value}`);
    } else {
      lines.push(`${key}: ${JSON.stringify(value)}`);
    }
  }
  lines.push("---", "", body, "");
  return lines.join("\n");
}

test("checked-in blog indexes match deterministic compilation of seed posts", () => {
  const { siteIndex, searchIndex } = compileBlogIndex({
    postsDir: path.resolve("src/blog/posts"),
  });
  const second = compileBlogIndex({
    postsDir: path.resolve("src/blog/posts"),
  });

  assert.equal(JSON.stringify(siteIndex, null, 2), JSON.stringify(second.siteIndex, null, 2));
  assert.equal(JSON.stringify(searchIndex, null, 2), JSON.stringify(second.searchIndex, null, 2));

  const diskSite = fs.readFileSync(path.resolve("src/data/blog-index.json"), "utf8");
  const diskPublic = fs.readFileSync(path.resolve("public/blog/index.json"), "utf8");
  assert.equal(diskSite, JSON.stringify(siteIndex, null, 2) + "\n");
  assert.equal(diskPublic, JSON.stringify(searchIndex, null, 2) + "\n");

  assert.equal(siteIndex.version, 1);
  assert.equal(siteIndex.posts.length, 18);
  assert.deepEqual(
    siteIndex.posts.map(p => p.slug),
    [
      "sub-400ms-clickbench-10m-in-pure-go",
      "seven-pprof-waves-distributed-treedb-oltp",
      "borrowing-vortex-columnar-ideas-for-treedb",
      "cutting-python-arrow-export-5x-and-compaction-rss-in-half",
      "benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench",
      "embedding-treedb-in-rust-and-python-via-go-c-shared",
      "profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal",
      "proving-distributed-correctness-with-go-dst-and-jepsen-elle",
      "running-standalone-treedb-distributed-on-bare-metal",
      "single-cut-distributed-treedb-architecture",
      "mixing-strict-serializable-raft-and-field-level-crdts",
      "multi-region-active-active-wal-witnesses-and-r2-dr",
      "one-rtt-distributed-transactions-and-s3-branching",
      "zero-copy-btree-range-splits-and-r2-seeding",
      "sub-millisecond-follower-reads-pure-go-raft",
      "static-seo-blog-and-search-index",
      "crash-safe-snapshot-publishing-and-gc",
      "zero-server-atlases-on-r2-and-wasm",
    ],
  );

  const crdtsPost = siteIndex.posts.find(
    p => p.slug === "mixing-strict-serializable-raft-and-field-level-crdts",
  );
  assert.ok(crdtsPost, "expected mixing-strict-serializable-raft-and-field-level-crdts post");
  assert.equal(crdtsPost.author, "TreeDB Engineering");
  assert.deepEqual(crdtsPost.tags, ["distributed", "crdt", "consistency", "multi-region"]);
  assert.ok(
    crdtsPost.linksTo.includes("sub-millisecond-follower-reads-pure-go-raft"),
    "expected internal link to sub-millisecond-follower-reads-pure-go-raft",
  );
  assert.ok(
    crdtsPost.linksTo.includes("zero-copy-btree-range-splits-and-r2-seeding"),
    "expected internal link to zero-copy-btree-range-splits-and-r2-seeding",
  );
  assert.ok(
    crdtsPost.linksTo.includes("one-rtt-distributed-transactions-and-s3-branching"),
    "expected internal link to one-rtt-distributed-transactions-and-s3-branching",
  );
  assert.ok(
    crdtsPost.linksTo.includes("multi-region-active-active-wal-witnesses-and-r2-dr"),
    "expected internal link to multi-region-active-active-wal-witnesses-and-r2-dr",
  );

  const multiRegionPost = siteIndex.posts.find(
    p => p.slug === "multi-region-active-active-wal-witnesses-and-r2-dr",
  );
  assert.ok(multiRegionPost, "expected multi-region-active-active-wal-witnesses-and-r2-dr post");
  assert.equal(multiRegionPost.author, "TreeDB Engineering");
  assert.deepEqual(multiRegionPost.tags, ["distributed", "multi-region", "replication", "reliability"]);
  assert.ok(
    multiRegionPost.linksTo.includes("sub-millisecond-follower-reads-pure-go-raft"),
    "expected internal link to sub-millisecond-follower-reads-pure-go-raft",
  );
  assert.ok(
    multiRegionPost.linksTo.includes("zero-copy-btree-range-splits-and-r2-seeding"),
    "expected internal link to zero-copy-btree-range-splits-and-r2-seeding",
  );
  assert.ok(
    multiRegionPost.linksTo.includes("one-rtt-distributed-transactions-and-s3-branching"),
    "expected internal link to one-rtt-distributed-transactions-and-s3-branching",
  );

  const txnsPost = siteIndex.posts.find(
    p => p.slug === "one-rtt-distributed-transactions-and-s3-branching",
  );
  assert.ok(txnsPost, "expected one-rtt-distributed-transactions-and-s3-branching post");
  assert.equal(txnsPost.author, "TreeDB Engineering");
  assert.deepEqual(txnsPost.tags, ["distributed", "transactions", "storage", "performance"]);
  assert.ok(
    txnsPost.linksTo.includes("sub-millisecond-follower-reads-pure-go-raft"),
    "expected internal link to sub-millisecond-follower-reads-pure-go-raft",
  );
  assert.ok(
    txnsPost.linksTo.includes("zero-copy-btree-range-splits-and-r2-seeding"),
    "expected internal link to zero-copy-btree-range-splits-and-r2-seeding",
  );

  const splitsPost = siteIndex.posts.find(
    p => p.slug === "zero-copy-btree-range-splits-and-r2-seeding",
  );
  assert.ok(splitsPost, "expected zero-copy-btree-range-splits-and-r2-seeding post");
  assert.equal(splitsPost.author, "TreeDB Engineering");
  assert.deepEqual(splitsPost.tags, ["distributed", "sharding", "storage", "performance"]);
  assert.ok(
    splitsPost.linksTo.includes("sub-millisecond-follower-reads-pure-go-raft"),
    "expected internal link to sub-millisecond-follower-reads-pure-go-raft",
  );
  assert.ok(
    splitsPost.linksTo.includes("crash-safe-snapshot-publishing-and-gc"),
    "expected internal link to crash-safe-snapshot-publishing-and-gc",
  );

  const raftPost = siteIndex.posts.find(
    p => p.slug === "sub-millisecond-follower-reads-pure-go-raft",
  );
  assert.ok(raftPost, "expected sub-millisecond-follower-reads-pure-go-raft post");
  assert.equal(raftPost.author, "TreeDB Engineering");
  assert.deepEqual(raftPost.tags, ["distributed", "raft", "consensus", "performance"]);
  assert.ok(
    raftPost.linksTo.includes("crash-safe-snapshot-publishing-and-gc"),
    "expected internal link to crash-safe-snapshot-publishing-and-gc",
  );

  for (const post of searchIndex.posts) {
    assert.equal("sourceFile" in post, false);
    assert.equal(post.url, `/blog/${post.slug}`);
    assert.ok(post.wordCount > 100, post.slug);
    assert.ok(post.readingTimeMinutes >= 1, post.slug);
    assert.ok(post.excerpt.length > 20, post.slug);
    assert.ok(post.headings.length >= 2, post.slug);
  }

  assert.deepEqual(siteIndex.backlinks["multi-region-active-active-wal-witnesses-and-r2-dr"], [
    "mixing-strict-serializable-raft-and-field-level-crdts",
    "single-cut-distributed-treedb-architecture",
  ]);
  assert.deepEqual(siteIndex.backlinks["one-rtt-distributed-transactions-and-s3-branching"], [
    "mixing-strict-serializable-raft-and-field-level-crdts",
    "multi-region-active-active-wal-witnesses-and-r2-dr",
    "seven-pprof-waves-distributed-treedb-oltp",
    "single-cut-distributed-treedb-architecture",
  ]);
  assert.deepEqual(siteIndex.backlinks["zero-copy-btree-range-splits-and-r2-seeding"], [
    "mixing-strict-serializable-raft-and-field-level-crdts",
    "multi-region-active-active-wal-witnesses-and-r2-dr",
    "one-rtt-distributed-transactions-and-s3-branching",
    "single-cut-distributed-treedb-architecture",
  ]);
  assert.deepEqual(siteIndex.backlinks["sub-millisecond-follower-reads-pure-go-raft"], [
    "mixing-strict-serializable-raft-and-field-level-crdts",
    "multi-region-active-active-wal-witnesses-and-r2-dr",
    "one-rtt-distributed-transactions-and-s3-branching",
    "single-cut-distributed-treedb-architecture",
    "zero-copy-btree-range-splits-and-r2-seeding",
  ]);
  assert.deepEqual(siteIndex.backlinks["single-cut-distributed-treedb-architecture"], [
    "running-standalone-treedb-distributed-on-bare-metal",
  ]);
  assert.deepEqual(siteIndex.backlinks["profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal"], [
    "seven-pprof-waves-distributed-treedb-oltp",
    "single-cut-distributed-treedb-architecture",
  ]);
  assert.deepEqual(siteIndex.backlinks["zero-server-atlases-on-r2-and-wasm"], [
    "crash-safe-snapshot-publishing-and-gc",
    "static-seo-blog-and-search-index",
  ]);
  assert.deepEqual(siteIndex.backlinks["crash-safe-snapshot-publishing-and-gc"], [
    "static-seo-blog-and-search-index",
    "sub-millisecond-follower-reads-pure-go-raft",
    "zero-copy-btree-range-splits-and-r2-seeding",
    "zero-server-atlases-on-r2-and-wasm",
  ]);
  assert.deepEqual(siteIndex.backlinks["static-seo-blog-and-search-index"], [
    "zero-server-atlases-on-r2-and-wasm",
  ]);
});

test("sorting breaks date ties by slug ascending", () => {
  withTempPosts(
    {
      "z.md": makePost({ slug: "zeta", date: "2026-12-10" }),
      "a.md": makePost({ slug: "alpha", date: "2026-12-10" }),
      "m.md": makePost({ slug: "middle", date: "2026-12-11" }),
    },
    postsDir => {
      const { siteIndex } = compileBlogIndex({ postsDir });
      assert.deepEqual(
        siteIndex.posts.map(p => p.slug),
        ["middle", "alpha", "zeta"],
      );
    },
  );
});

test("frontmatter validation fails closed on invalid inputs and duplicate slugs", () => {
  assert.equal(isValidISODate("2026-12-12"), true);
  assert.equal(isValidISODate("2026-12-12T08:30:00Z"), true);
  assert.equal(isValidISODate("2026-02-30"), false);
  assert.equal(isValidISODate("2026-13-01"), false);
  assert.equal(isValidISODate("not-a-date"), false);

  for (const field of ["title", "slug", "date", "author", "summary", "tags"]) {
    assert.throws(
      () => {
        const { data } = parseFrontmatter(makePost({ [field]: undefined }), "missing.md");
        validateFrontmatter(data, "missing.md");
      },
      new RegExp(`missing required frontmatter field "${field}"`),
    );
  }

  assert.throws(() => {
    const { data } = parseFrontmatter(makePost({ date: "2026-02-30" }), "bad-date.md");
    validateFrontmatter(data, "bad-date.md");
  }, /valid ISO-8601 date/);

  assert.throws(() => {
    const { data } = parseFrontmatter(
      makePost({ date: "2026-12-10", updated: "2026-12-09" }),
      "bad-order.md",
    );
    validateFrontmatter(data, "bad-order.md");
  }, /cannot be earlier/);

  assert.throws(() => {
    const { data } = parseFrontmatter(makePost({ canonical: "ftp://example.com/p" }), "bad-url.md");
    validateFrontmatter(data, "bad-url.md");
  }, /http or https/);

  assert.throws(() => {
    const { data } = parseFrontmatter(makePost({ tags: ["SEO", "seo"] }), "dup-tag.md");
    validateFrontmatter(data, "dup-tag.md");
  }, /duplicate tag/);

  assert.throws(() => {
    const { data } = parseFrontmatter(makePost({ extraField: "nope" }), "unknown.md");
    validateFrontmatter(data, "unknown.md");
  }, /unknown frontmatter field "extraField"/);

  withTempPosts(
    {
      "first.md": makePost({ slug: "same-slug" }),
      "second.md": makePost({ slug: "same-slug", draft: true }),
    },
    postsDir => {
      assert.throws(() => compileBlogIndex({ postsDir }), /duplicate slug "same-slug"/);
    },
  );
});

test("draft posts are validated but never leak into published index or backlinks", () => {
  withTempPosts(
    {
      "pub-a.md": makePost(
        { slug: "pub-a", date: "2026-12-10", tags: ["public"] },
        "Read [draft](/blog/secret-draft) and [pub-b](/blog/pub-b#top).",
      ),
      "pub-b.md": makePost(
        { slug: "pub-b", date: "2026-12-09", tags: ["public"] },
        "Back to [pub-a](/blog/pub-a/?ref=1) and self [self](/blog/pub-b).",
      ),
      "draft.md": makePost(
        { slug: "secret-draft", date: "2026-12-20", draft: true, tags: ["draft-only"] },
        "Links to [pub-a](/blog/pub-a) and [pub-b](/blog/pub-b).",
      ),
    },
    postsDir => {
      const { siteIndex, searchIndex } = compileBlogIndex({ postsDir });
      assert.deepEqual(siteIndex.posts.map(p => p.slug), ["pub-a", "pub-b"]);
      assert.deepEqual(searchIndex.posts.map(p => p.slug), ["pub-a", "pub-b"]);
      assert.deepEqual(siteIndex.tags.map(t => t.tag), ["public"]);
      assert.equal("secret-draft" in siteIndex.backlinks, false);
      assert.deepEqual(siteIndex.posts[0].linksTo, ["pub-b"]);
      assert.deepEqual(siteIndex.posts[0].backlinks, ["pub-b"]);
      assert.deepEqual(siteIndex.posts[1].linksTo, ["pub-a"]);
      assert.deepEqual(siteIndex.posts[1].backlinks, ["pub-a"]);
    },
  );

  withTempPosts(
    {
      "broken-draft.md": makePost({ slug: "broken-draft", draft: true, date: "2026-02-31" }),
    },
    postsDir => {
      assert.throws(() => compileBlogIndex({ postsDir }), /valid ISO-8601 date/);
    },
  );
});

test("internal link extraction skips fenced code blocks and inline code spans", () => {
  const md = [
    "Real link [one](/blog/alpha-post) and [two](/blog/beta-post/#heading).",
    "Inline example `[fake](/blog/inline-fake)` should be ignored.",
    "Double backtick ``[example](/blog/double-fake)`` should be ignored.",
    "Literal backtick inside ``use `code` and [nested](/blog/nested-fake)`` ignored.",
    "```md",
    "[fenced](/blog/fenced-fake)",
    "```",
    "````md",
    "```",
    "[inner-fenced](/blog/inner-fenced-fake)",
    "```",
    "[still-fenced](/blog/still-fenced-fake)",
    "````",
    "After outer fence [three](/blog/gamma-post).",
  ].join("\n");

  assert.deepEqual(extractInternalBlogLinks(md), ["alpha-post", "beta-post", "gamma-post"]);
});

test("heading ID generation reserves emitted IDs without suffix collisions", () => {
  const orderA = extractHeadings("## Setup\n## Setup\n## Setup 2");
  assert.deepEqual(
    orderA.map(h => h.id),
    ["setup", "setup-2", "setup-2-2"],
  );
  assert.equal(new Set(orderA.map(h => h.id)).size, orderA.length);

  const orderB = extractHeadings("## Setup 2\n## Setup\n## Setup");
  assert.deepEqual(
    orderB.map(h => h.id),
    ["setup-2", "setup", "setup-3"],
  );
  assert.equal(new Set(orderB.map(h => h.id)).size, orderB.length);
});

test("unclosed inline backticks do not swallow links in subsequent paragraphs", () => {
  const md = [
    "Paragraph with an unclosed `backtick here.",
    "",
    "Next paragraph links to [valid-post](/blog/valid-post) and `code`.",
  ].join("\n");
  assert.deepEqual(extractInternalBlogLinks(md), ["valid-post"]);
});

test("date comparison preserves sub-millisecond precision for updated and sorting", () => {
  withTempPosts(
    {
      "bad-updated.md": makePost({
        slug: "bad-updated",
        date: "2026-12-10T00:00:00.123456789Z",
        updated: "2026-12-10T00:00:00.123456788Z",
      }),
    },
    postsDir => {
      assert.throws(() => compileBlogIndex({ postsDir }), /cannot be earlier than "date"/);
    },
  );

  withTempPosts(
    {
      "earlier.md": makePost({
        slug: "earlier",
        date: "2026-12-10T00:00:00.000100000Z",
      }),
      "later.md": makePost({
        slug: "later",
        date: "2026-12-10T00:00:00.000200000Z",
      }),
    },
    postsDir => {
      const { siteIndex } = compileBlogIndex({ postsDir });
      assert.deepEqual(siteIndex.posts.map(p => p.slug), ["later", "earlier"]);
    },
  );
});
