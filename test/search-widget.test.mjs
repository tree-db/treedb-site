import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  BLOCK_SIZE,
  FACETS,
  SearchUnavailableError,
  buildSnippet,
  createBlockCache,
  createInitialModalState,
  createRangeClient,
  filterByFacet,
  nextActiveIndex,
  parseJsonl,
  reduceModalState,
  resolveDeepLink,
  resolveSnapshotAssetUrl,
  searchDocuments,
} from "../public/search/widget.js";

const SAMPLE_DOCS = [
  {
    id: "guide:quickstart",
    title: "Quickstart",
    section: "guides",
    kind: "guide",
    section_title: "Guides",
    url: "https://treedb.dev/docs/guides/quickstart",
    summary: "Open a TreeDB database and write your first keys.",
    body: "Install the Go module and run a durable write transaction with snapshot reads.",
    tags: ["go", "setup", "quickstart"],
    headings: [
      { depth: 2, text: "Install", id: "install" },
      { depth: 2, text: "Snapshot reads", id: "snapshot-reads" },
    ],
  },
  {
    id: "api:Open",
    title: "Open",
    section: "api",
    kind: "api-func",
    section_title: "treedb",
    url: "https://treedb.dev/docs/api/treedb#open",
    anchor: "open",
    summary: "Open opens a TreeDB database at the given directory.",
    body: "func Open(opts Options) (*DB, error) initializes WAL recovery and snapshot isolation.",
    tags: ["api", "func", "treedb"],
    headings: [],
  },
  {
    id: "docs:index",
    title: "Documentation",
    section: "docs",
    kind: "docs-index",
    section_title: "Docs",
    url: "https://treedb.dev/docs",
    summary: "Browse TreeDB guides and Go API reference.",
    body: "All documentation for the TreeDB database engine and snapshot storage.",
    tags: ["docs", "reference"],
    headings: [{ depth: 2, text: "Guides", id: "guides" }],
  },
  {
    id: "blog:r2",
    title: "Zero-Server Atlases on R2 and WASM",
    section: "blog",
    kind: "blog-post",
    section_title: "Blog",
    url: "https://treedb.dev/blog/zero-server-atlases-on-r2-and-wasm",
    summary: "Serving immutable search snapshots with HTTP 206 Range requests.",
    body: "OPFS caches 128 KiB range blocks in the browser for fast repeat snapshot reads.",
    tags: ["r2", "wasm", "opfs"],
    headings: [{ depth: 2, text: "Range caching", id: "range-caching" }],
  },
  {
    id: "page:object-storage",
    title: "Object Storage",
    section: "product",
    kind: "product-page",
    section_title: "Product",
    url: "https://treedb.dev/object-storage",
    summary: "Query immutable snapshots directly from S3 or R2 using HTTP Range reads.",
    body: "Zero-server architecture with crash-safe snapshot publishing and GC.",
    tags: ["object-storage", "r2", "snapshot"],
    headings: [{ depth: 2, text: "Immutable snapshots", id: "immutable-snapshots" }],
  },
];

function makeRangeFetch(snapshots, manifestSequence, log = []) {
  let manifestIndex = 0;
  return async (url, init = {}) => {
    const pathname = new URL(url, "https://treedb.dev").pathname;
    log.push({ url: pathname, range: init.headers?.Range ?? null, cache: init.cache ?? null });

    if (pathname === "/search/v1/manifest.json") {
      const current = manifestSequence[Math.min(manifestIndex, manifestSequence.length - 1)];
      manifestIndex += 1;
      if (current instanceof Error) throw current;
      if (current === 404) return new Response("not found", { status: 404 });
      return new Response(JSON.stringify(current), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    const bytes = snapshots[pathname];
    if (!bytes) return new Response("not found", { status: 404 });

    const rangeHeader = init.headers?.Range;
    if (rangeHeader) {
      const m = /^bytes=(\d+)-(\d+)$/.exec(rangeHeader);
      if (!m) return new Response("bad range", { status: 416 });
      const start = Number(m[1]);
      const end = Math.min(Number(m[2]), bytes.byteLength - 1);
      if (start >= bytes.byteLength) return new Response("out of bounds", { status: 416 });
      const slice = bytes.subarray(start, end + 1);
      return new Response(slice, {
        status: 206,
        headers: {
          "content-range": `bytes ${start}-${end}/${bytes.byteLength}`,
          "content-length": String(slice.byteLength),
        },
      });
    }

    return new Response(bytes, {
      status: 200,
      headers: { "content-length": String(bytes.byteLength) },
    });
  };
}

test("ranks exact title matches first, resolves deep-linked #heading anchors, and tracks facet counts", () => {
  const exact = searchDocuments(SAMPLE_DOCS, "Open");
  assert.equal(exact.results[0].doc.id, "api:Open");
  assert.equal(exact.results[0].href, "/docs/api/treedb#open");

  const heading = searchDocuments(SAMPLE_DOCS, "range caching");
  assert.equal(heading.results.length, 1);
  assert.equal(heading.results[0].doc.id, "blog:r2");
  assert.equal(heading.results[0].matchedHeading?.id, "range-caching");
  assert.equal(heading.results[0].href, "/blog/zero-server-atlases-on-r2-and-wasm#range-caching");

  const multi = searchDocuments(SAMPLE_DOCS, "snapshot");
  assert.equal(multi.facetCounts.all, multi.total);
  assert.equal(multi.facetCounts.api, 1);
  assert.equal(multi.facetCounts.guides, 1);
  assert.equal(multi.facetCounts.docs, 1);
  assert.equal(multi.facetCounts.blog, 1);
  assert.equal(multi.facetCounts.product, 1);
});

test("supports facet filtering across all, api, guides, docs, blog, and product", () => {
  assert.deepEqual(FACETS, ["all", "api", "guides", "docs", "blog", "product"]);
  for (const facet of ["api", "guides", "docs", "blog", "product"]) {
    const out = searchDocuments(SAMPLE_DOCS, "", { facet });
    assert.equal(out.results.length, 1, `expected 1 doc in ${facet}`);
    assert.equal(out.results[0].doc.section, facet);
  }
  assert.equal(filterByFacet(SAMPLE_DOCS, "all").length, SAMPLE_DOCS.length);
});

test("builds snippets, parses JSONL defensively, and resolves deep links", () => {
  const parsed = parseJsonl(`${JSON.stringify(SAMPLE_DOCS[0])}\n\n{not-json}\n${JSON.stringify(SAMPLE_DOCS[1])}\n`);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].id, "guide:quickstart");

  const snippet = buildSnippet(SAMPLE_DOCS[3], ["opfs"], 120);
  assert.match(snippet, /OPFS caches 128 KiB/);

  assert.equal(resolveDeepLink(SAMPLE_DOCS[0], { id: "install", text: "Install" }), "/docs/guides/quickstart#install");
  assert.equal(resolveDeepLink(SAMPLE_DOCS[1], null), "/docs/api/treedb#open");
});

test("keyboard navigation wraps cleanly and reducer updates modal state deterministically", () => {
  assert.equal(nextActiveIndex(-1, "ArrowDown", 3), 0);
  assert.equal(nextActiveIndex(2, "ArrowDown", 3), 0);
  assert.equal(nextActiveIndex(0, "ArrowUp", 3), 2);
  assert.equal(nextActiveIndex(1, "Home", 3), 0);
  assert.equal(nextActiveIndex(1, "End", 3), 2);
  assert.equal(nextActiveIndex(0, "ArrowDown", 0), -1);

  let state = createInitialModalState();
  state = reduceModalState(state, { type: "OPEN" });
  assert.equal(state.open, true);

  state = reduceModalState(state, { type: "SET_QUERY", query: "snapshot" });
  assert.equal(state.query, "snapshot");
  assert.equal(state.activeIndex, 0);

  state = reduceModalState(state, {
    type: "SET_RESULTS",
    results: [{ doc: SAMPLE_DOCS[0] }, { doc: SAMPLE_DOCS[1] }, { doc: SAMPLE_DOCS[2] }],
    total: 3,
  });
  state = reduceModalState(state, { type: "MOVE", key: "ArrowDown" });
  assert.equal(state.activeIndex, 1);
  state = reduceModalState(state, { type: "MOVE", key: "ArrowUp" });
  assert.equal(state.activeIndex, 0);
  state = reduceModalState(state, { type: "MOVE", key: "ArrowUp" });
  assert.equal(state.activeIndex, 2);

  state = reduceModalState(state, { type: "SET_FACET", facet: "api" });
  assert.equal(state.facet, "api");
  assert.equal(state.activeIndex, 0);

  state = reduceModalState(state, { type: "CLOSE" });
  assert.equal(state.open, false);
});

test("OPFS block cache uses OPFS when available and falls back to memory when unavailable or failing", async () => {
  const fallbackCache = await createBlockCache({ storage: null });
  assert.equal(fallbackCache.mode, "memory");
  await fallbackCache.set("snap:doc:0", new Uint8Array([1, 2, 3]));
  assert.deepEqual(await fallbackCache.get("snap:doc:0"), new Uint8Array([1, 2, 3]));
  assert.equal(await fallbackCache.get("snap:doc:missing"), null);

  const throwingCache = await createBlockCache({
    storage: {
      async getDirectory() {
        throw new Error("OPFS blocked");
      },
    },
  });
  assert.equal(throwingCache.mode, "memory");

  const files = new Map();
  const mockOpfsStorage = {
    async getDirectory() {
      return {
        async getDirectoryHandle() {
          return {
            async getFileHandle(name, opts) {
              if (!files.has(name)) {
                if (!opts?.create) throw new Error("not found");
                files.set(name, new Uint8Array(0));
              }
              return {
                async getFile() {
                  return { async arrayBuffer() { return files.get(name).buffer; } };
                },
                async createWritable() {
                  let buf = new Uint8Array(0);
                  return {
                    async write(data) { buf = new Uint8Array(data); },
                    async close() { files.set(name, buf); },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  const opfsCache = await createBlockCache({ storage: mockOpfsStorage });
  assert.equal(opfsCache.mode, "opfs");
  await opfsCache.set("snap1:corpus:0", new Uint8Array([9, 8, 7]));
  assert.equal(files.size, 1);
});

test("Range client fetches 128 KiB aligned 206 blocks, slices cross-block reads, and hits cache", async () => {
  const total = BLOCK_SIZE * 2 + 123;
  const corpus = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) corpus[i] = i % 251;

  const log = [];
  const client = createRangeClient({
    cache: await createBlockCache({ storage: null }),
    fetchImpl: makeRangeFetch(
      { "/search/v1/snapshots/snap-v1/corpus.bin": corpus },
      [{ schema_version: 1, snapshot_id: "snap-v1", prefix: "search/v1" }],
      log,
    ),
  });

  // Read across block 0 -> block 1 boundary.
  const slice1 = await client.fetchRange("corpus.bin", BLOCK_SIZE - 10, 25);
  assert.deepEqual(slice1, corpus.subarray(BLOCK_SIZE - 10, BLOCK_SIZE + 15));
  assert.equal(log[1].range, `bytes=0-${BLOCK_SIZE - 1}`);
  assert.equal(log[2].range, `bytes=${BLOCK_SIZE}-${BLOCK_SIZE * 2 - 1}`);

  // Second read inside already-cached block 0 makes zero new network requests.
  const reqCountBefore = log.length;
  const slice2 = await client.fetchRange("corpus.bin", 16, 32);
  assert.deepEqual(slice2, corpus.subarray(16, 48));
  assert.equal(log.length, reqCountBefore);

  const stats = await client.getStats();
  assert.equal(stats.cache.hits, 1);
  assert.equal(stats.cache.misses, 2);
});

test("Range client refreshes manifest once and retries on 404 stale snapshot", async () => {
  const newBytes = new TextEncoder().encode("fresh-snapshot-data");
  const log = [];
  const client = createRangeClient({
    cache: await createBlockCache({ storage: null }),
    fetchImpl: makeRangeFetch(
      {
        "/search/v1/snapshots/snap-new/documents.jsonl": newBytes,
      },
      [
        { schema_version: 1, snapshot_id: "snap-old", prefix: "search/v1" },
        { schema_version: 1, snapshot_id: "snap-new", prefix: "search/v1" },
      ],
      log,
    ),
  });

  const got = await client.fetchFull("documents.jsonl");
  assert.deepEqual(got, newBytes);
  const stats = await client.getStats();
  assert.equal(stats.retries, 1);
  assert.equal(stats.manifestLoads, 2);
  assert.equal(stats.snapshotId, "snap-new");

  // Persistent 404 stops after 1 retry (no infinite loop).
  const missingLog = [];
  const missingClient = createRangeClient({
    cache: await createBlockCache({ storage: null }),
    fetchImpl: makeRangeFetch(
      {},
      [
        { schema_version: 1, snapshot_id: "snap-1", prefix: "search/v1" },
        { schema_version: 1, snapshot_id: "snap-2", prefix: "search/v1" },
      ],
      missingLog,
    ),
  });
  await assert.rejects(() => missingClient.fetchFull("missing.jsonl"), SearchUnavailableError);
  const missingStats = await missingClient.getStats();
  assert.equal(missingStats.retries, 1);
  assert.equal(missingStats.manifestLoads, 2);
});

test("handles missing manifest (404) and offline network errors gracefully", async () => {
  const notPublished = createRangeClient({
    cache: await createBlockCache({ storage: null }),
    fetchImpl: makeRangeFetch({}, [404]),
  });
  await assert.rejects(() => notPublished.loadManifest(), /not published/i);

  const offline = createRangeClient({
    cache: await createBlockCache({ storage: null }),
    fetchImpl: makeRangeFetch({}, [new TypeError("Failed to fetch")]),
  });
  await assert.rejects(() => offline.loadManifest(), /offline/i);

  assert.equal(
    resolveSnapshotAssetUrl({ prefix: "search/v1", snapshot_id: "s1" }, "documents.jsonl"),
    "/search/v1/snapshots/s1/documents.jsonl",
  );
});

test("treedb.dev mounts lazy search trigger without eager network bytes, treedb.ai is untouched", () => {
  const devHome = fs.readFileSync("dist/index.html", "utf8");
  assert.match(devHome, /data-search-trigger/);
  // Must NOT eagerly preload or fetch widget JS/CSS or manifest on initial load.
  assert.doesNotMatch(devHome, /<script[^>]+src="\/search\/widget\.js"/);
  assert.doesNotMatch(devHome, /<link[^>]+href="\/search\/widget\.css"/);
  assert.doesNotMatch(devHome, /<link[^>]+href="\/search\/v1\/manifest\.json"/);

  const agentHome = fs.readFileSync("dist/agent-home/index.html", "utf8");
  assert.doesNotMatch(agentHome, /data-search-trigger/);
});

test("evicts stale OPFS snapshots across page loads when loading a new manifest", async () => {
  const files = new Map([
    ["snap-old_documents.jsonl_0", new Uint8Array([1, 2, 3])],
    ["snap-old_full_documents.jsonl", new Uint8Array([4, 5, 6])],
    ["snap-cur_documents.jsonl_0", new Uint8Array([7, 8, 9])],
  ]);
  const mockOpfsStorage = {
    async getDirectory() {
      return {
        async getDirectoryHandle() {
          return {
            async getFileHandle(name, opts) {
              if (!files.has(name)) {
                if (!opts?.create) throw new Error("not found");
                files.set(name, new Uint8Array(0));
              }
              return {
                async getFile() {
                  return { async arrayBuffer() { return files.get(name).buffer; } };
                },
                async createWritable() {
                  let buf = new Uint8Array(0);
                  return {
                    async write(data) { buf = new Uint8Array(data); },
                    async close() { files.set(name, buf); },
                  };
                },
              };
            },
            async *entries() {
              for (const [name, data] of files.entries()) {
                yield [name, data];
              }
            },
            async removeEntry(name) {
              files.delete(name);
            },
          };
        },
      };
    },
  };

  const cache = await createBlockCache({ storage: mockOpfsStorage });
  const client = createRangeClient({
    cache,
    fetchImpl: makeRangeFetch(
      {},
      [{ schema_version: 1, snapshot_id: "snap-cur", prefix: "search/v1" }],
    ),
  });
  await client.loadManifest(false);

  assert.equal(files.has("snap-old_documents.jsonl_0"), false);
  assert.equal(files.has("snap-old_full_documents.jsonl"), false);
  assert.equal(files.has("snap-cur_documents.jsonl_0"), true);
});
