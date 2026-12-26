import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { renderMarkdown, sanitizeUrl } from "../src/blog/render.ts";
import { filterAndRankPosts } from "../src/blog/search.ts";

const blogIndex = JSON.parse(fs.readFileSync(path.resolve("src/data/blog-index.json"), "utf8"));

test("renderMarkdown renders GFM pipe tables semantically with alignment and escaped pipes", () => {
  const md = [
    "Intro paragraph.",
    "| Metric | `a | b` | Value |",
    "| :--- | :---: | ---: |",
    "| Latency | `x\\|y` | **0.036 s** |",
    "| Disk | <script>x</script> | 1,048.5 MiB |",
    "",
    "After table.",
  ].join("\n");

  const { html } = renderMarkdown(md);
  assert.match(html, /<div class="table-wrap">\s*<table class="blog-table">/);
  assert.match(html, /<thead><tr><th scope="col">Metric<\/th><th scope="col" class="blog-align-center"><code>a \| b<\/code><\/th><th scope="col" class="blog-align-right">Value<\/th><\/tr><\/thead>/);
  assert.match(html, /<tbody>\s*<tr><td>Latency<\/td><td class="blog-align-center"><code>x\\\|y<\/code><\/td><td class="blog-align-right"><strong>0\.036 s<\/strong><\/td><\/tr>/);
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt;/);
  assert.doesNotMatch(html, /\| :--- \|/);

  // Built benchmark and optimization blog posts must render real HTML tables.
  const benchHtml = fs.readFileSync(
    path.resolve("dist/blog/benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench/index.html"),
    "utf8",
  );
  assert.equal((benchHtml.match(/<table class="blog-table">/g) ?? []).length, 6);
  assert.doesNotMatch(benchHtml, /\| --- \|/);

  const optHtml = fs.readFileSync(
    path.resolve("dist/blog/cutting-python-arrow-export-5x-and-compaction-rss-in-half/index.html"),
    "utf8",
  );
  assert.equal((optHtml.match(/<table class="blog-table">/g) ?? []).length, 1);
  assert.doesNotMatch(optHtml, /\| --- \|/);
});

test("renderMarkdown escapes raw HTML and blocks unsafe URLs", () => {
  const md = [
    'Hello <script>alert("xss")</script> and <img src=x onerror=alert(1)>.',
    "",
    "Bad [click](javascript:alert(1)) and safe [docs](/blog/static-seo-blog-and-search-index).",
    "",
    "```html",
    '<div onclick="evil()">raw</div>',
    "```",
  ].join("\n");

  const { html } = renderMarkdown(md);
  assert.doesNotMatch(html, /<script>/i);
  assert.doesNotMatch(html, /<img\s+src=x/i);
  assert.doesNotMatch(html, /href="javascript:/i);
  assert.doesNotMatch(html, /<div onclick=/i);
  assert.match(html, /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt;/);
  assert.match(html, /<a href="\/blog\/static-seo-blog-and-search-index">docs<\/a>/);
  assert.match(html, /&lt;div onclick=&quot;evil\(\)&quot;&gt;raw&lt;\/div&gt;/);

  assert.equal(sanitizeUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeUrl("data:text/html,<script>x</script>"), null);
  assert.equal(sanitizeUrl("https://treedb.dev/blog"), "https://treedb.dev/blog");
  assert.equal(sanitizeUrl("/blog/foo"), "/blog/foo");
});

test("renderMarkdown parses link/image titles safely and handles empty headings without looping", () => {
  const md = [
    "## ",
    "###    ",
    "",
    'Link with [title](https://treedb.dev/blog "Read the <blog>").',
    "",
    "Image with ![chart](/img/chart.png 'Benchmarks & notes').",
    "",
    "Trailing paragraph.",
  ].join("\n");

  const { html, headings } = renderMarkdown(md);
  assert.deepEqual(headings, []);
  assert.match(html, /<a href="https:\/\/treedb\.dev\/blog" title="Read the &lt;blog&gt;">title<\/a>/);
  assert.match(html, /<img src="\/img\/chart\.png" alt="chart" title="Benchmarks &amp; notes">/);
  assert.match(html, /<p>Trailing paragraph\.<\/p>/);
});

test("renderMarkdown handles fenced code length tracking and inline code spans", () => {
  const md = [
    "Inline `a < b && **raw**` and double ``use `tick` and **literal**``.",
    "",
    "````md",
    "```sh",
    "echo inside",
    "```",
    "still inside fence",
    "````",
    "",
    "After fence.",
  ].join("\n");

  const { html } = renderMarkdown(md);
  assert.match(html, /<code>a &lt; b &amp;&amp; \*\*raw\*\*<\/code>/);
  assert.match(html, /<code>use `tick` and \*\*literal\*\*<\/code>/);
  assert.match(
    html,
    /<pre><code class="language-md">```sh\necho inside\n```\nstill inside fence<\/code><\/pre>/,
  );
  assert.match(html, /<p>After fence\.<\/p>/);
});

test("renderMarkdown generates heading IDs matching build-index collision rules", () => {
  const orderA = renderMarkdown("## Setup\n## Setup\n## Setup 2");
  assert.deepEqual(
    orderA.headings.map(h => h.id),
    ["setup", "setup-2", "setup-2-2"],
  );
  assert.match(orderA.html, /<h2 id="setup">Setup<\/h2>/);
  assert.match(orderA.html, /<h2 id="setup-2">Setup<\/h2>/);
  assert.match(orderA.html, /<h2 id="setup-2-2">Setup 2<\/h2>/);

  for (const post of blogIndex.posts) {
    const fileName = post.sourceFile ?? `${post.slug}.md`;
    const raw = fs.readFileSync(path.resolve("src/blog/posts", fileName), "utf8");
    const rendered = renderMarkdown(raw);
    assert.deepEqual(rendered.headings, post.headings, `headings mismatch for ${post.slug}`);
  }
});

test("search.ts ranks title matches higher and enforces AND semantics and tag filters", () => {
  const posts = blogIndex.posts;

  // Empty query preserves original newest-first order.
  assert.deepEqual(
    filterAndRankPosts(posts).map(p => p.slug),
    posts.map(p => p.slug),
  );

  // Tag filter (case-insensitive).
  const objStorage = filterAndRankPosts(posts, { tag: "Object-Storage" });
  assert.deepEqual(
    objStorage.map(p => p.slug),
    ["crash-safe-snapshot-publishing-and-gc", "zero-server-atlases-on-r2-and-wasm"],
  );

  // Title/phrase match ranks first.
  const wasmRank = filterAndRankPosts(posts, { query: "Zero-server atlases" });
  assert.equal(wasmRank[0].slug, "zero-server-atlases-on-r2-and-wasm");

  // Multi-token AND query narrows results.
  const narrowed = filterAndRankPosts(posts, { query: "snapshot mark-and-sweep" });
  assert.equal(narrowed.length, 1);
  assert.equal(narrowed[0].slug, "crash-safe-snapshot-publishing-and-gc");

  // Combined query + tag filter excludes non-matching tag.
  const combined = filterAndRankPosts(posts, { query: "static", tag: "object-storage" });
  assert.deepEqual(combined.map(p => p.slug), ["zero-server-atlases-on-r2-and-wasm"]);

  // Unmatched term returns empty array.
  assert.deepEqual(filterAndRankPosts(posts, { query: "nonexistent-xyzzy-term" }), []);
});

test("built dist/blog/index.html lists all published posts with metadata and controls", () => {
  const indexPath = path.resolve("dist/blog/index.html");
  assert.ok(fs.existsSync(indexPath), "dist/blog/index.html must exist");
  const html = fs.readFileSync(indexPath, "utf8");

  assert.match(html, /<link rel="canonical" href="https:\/\/treedb\.dev\/blog">/);
  assert.match(html, /<link rel="alternate" type="application\/rss\+xml"/);
  assert.match(html, /data-blog-search/);
  assert.match(html, /data-blog-tag=""/);

  let lastIndex = -1;
  for (const post of blogIndex.posts) {
    const marker = `data-slug="${post.slug}"`;
    const idx = html.indexOf(marker);
    assert.ok(idx > lastIndex, `post ${post.slug} should appear in newest-first order`);
    lastIndex = idx;

    assert.ok(html.includes(post.title), `missing title for ${post.slug}`);
    assert.ok(html.includes(post.author), `missing author for ${post.slug}`);
    assert.ok(html.includes(`datetime="${post.date}"`), `missing date for ${post.slug}`);
    assert.ok(
      html.includes(`${post.readingTimeMinutes} min read`),
      `missing reading time for ${post.slug}`,
    );
    assert.ok(html.includes(post.summary), `missing summary for ${post.slug}`);
    for (const tag of post.tags) {
      assert.ok(html.includes(tag), `missing tag ${tag} for ${post.slug}`);
    }
  }
});

test("built dist/blog/<slug>/index.html renders SEO HTML, TOC, prev/next, and backlinks", () => {
  const posts = blogIndex.posts;
  const bySlug = new Map(posts.map(p => [p.slug, p]));

  for (let i = 0; i < posts.length; i += 1) {
    const post = posts[i];
    const htmlPath = path.resolve("dist/blog", post.slug, "index.html");
    assert.ok(fs.existsSync(htmlPath), `missing built page for ${post.slug}`);
    const html = fs.readFileSync(htmlPath, "utf8");

    const canonical = post.canonical ?? `https://treedb.dev/blog/${post.slug}`;
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), post.slug);
    assert.ok(html.includes(post.title), `missing title for ${post.slug}`);
    assert.ok(html.includes(post.author), `missing author for ${post.slug}`);
    assert.ok(html.includes(`${post.readingTimeMinutes} min read`), post.slug);
    assert.ok(html.includes(`datetime="${post.date}"`), post.slug);

    // Every heading in TOC must have a matching id in the document.
    for (const heading of post.headings) {
      assert.ok(html.includes(`href="#${heading.id}"`), `missing TOC link #${heading.id}`);
      assert.ok(html.includes(`id="${heading.id}"`), `missing heading id="${heading.id}"`);
    }

    // Prev / Next links match newest-first order.
    if (i > 0) {
      assert.ok(
        html.includes(`href="/blog/${posts[i - 1].slug}" rel="prev"`),
        `missing prev link on ${post.slug}`,
      );
    }
    if (i < posts.length - 1) {
      assert.ok(
        html.includes(`href="/blog/${posts[i + 1].slug}" rel="next"`),
        `missing next link on ${post.slug}`,
      );
    }

    // Backlinks section rendered when present.
    if (post.backlinks.length > 0) {
      assert.ok(html.includes('id="backlinks-heading"'), `missing backlinks on ${post.slug}`);
      for (const refSlug of post.backlinks) {
        const refPost = bySlug.get(refSlug);
        assert.ok(refPost, `backlink target ${refSlug} missing`);
        assert.ok(html.includes(`href="/blog/${refSlug}"`), `missing backlink to ${refSlug}`);
      }
    }
  }
});

test("built dist/blog/rss.xml is valid RSS 2.0 with canonical post links", () => {
  const rssPath = path.resolve("dist/blog/rss.xml");
  assert.ok(fs.existsSync(rssPath), "dist/blog/rss.xml must exist");
  const xml = fs.readFileSync(rssPath, "utf8");

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<rss version="2\.0"/);
  assert.match(xml, /<channel>[\s\S]*<\/channel>/);
  assert.match(xml, /<link>https:\/\/treedb\.dev\/blog<\/link>/);

  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  assert.equal(items.length, blogIndex.posts.length);

  for (let i = 0; i < blogIndex.posts.length; i += 1) {
    const post = blogIndex.posts[i];
    const itemXml = items[i][1];
    const canonical = `https://treedb.dev/blog/${post.slug}`;
    assert.ok(itemXml.includes(`<link>${canonical}</link>`), `missing RSS link for ${post.slug}`);
    assert.ok(
      itemXml.includes(`<guid isPermaLink="true">${canonical}</guid>`),
      `missing RSS guid for ${post.slug}`,
    );
    assert.ok(itemXml.includes("<pubDate>"), `missing pubDate for ${post.slug}`);
    assert.ok(itemXml.includes("<description>"), `missing description for ${post.slug}`);
  }
});
