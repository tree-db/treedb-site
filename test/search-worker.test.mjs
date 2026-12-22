import assert from "node:assert/strict";
import test from "node:test";
import { loadWorker, makeMockEnv } from "../scripts/worker-preview.mjs";

function makeMockR2Bucket(entries) {
  const store = new Map();
  for (const [key, value] of Object.entries(entries)) {
    const bytes = value.body instanceof Uint8Array
      ? value.body
      : new TextEncoder().encode(value.body);
    store.set(key, {
      bytes,
      etag: value.etag,
      httpEtag: value.httpEtag ?? `"${value.etag}"`,
      httpMetadata: value.contentType ? { contentType: value.contentType } : {},
      uploaded: value.uploaded ?? new Date("2026-12-01T00:00:00.000Z"),
    });
  }

  function toMeta(obj) {
    return {
      size: obj.bytes.byteLength,
      etag: obj.etag,
      httpEtag: obj.httpEtag,
      httpMetadata: obj.httpMetadata,
      uploaded: obj.uploaded,
    };
  }

  return {
    async head(key) {
      const obj = store.get(key);
      return obj ? toMeta(obj) : null;
    },
    async get(key, options) {
      const obj = store.get(key);
      if (!obj) return null;
      let slice = obj.bytes;
      if (options?.range && typeof options.range.offset === "number") {
        const start = options.range.offset;
        const end = typeof options.range.length === "number"
          ? start + options.range.length
          : obj.bytes.byteLength;
        slice = obj.bytes.subarray(start, end);
      }
      return {
        ...toMeta(obj),
        body: new Uint8Array(slice),
      };
    },
  };
}

const MANIFEST_BODY = JSON.stringify({
  schema_version: 1,
  snapshot_id: "snap-abc123",
  prefix: "search/v1",
});
const PREV_BODY = JSON.stringify({
  schema_version: 1,
  rollback_snapshot_id: "snap-old001",
});
const CORPUS_BYTES = new TextEncoder().encode("0123456789abcdefghijklmnopqrstuvwxyz");

function makeSearchEnv(withBucket = true) {
  const env = makeMockEnv();
  if (withBucket) {
    env.SEARCH_SNAPSHOTS = makeMockR2Bucket({
      "search/v1/manifest.json": {
        body: MANIFEST_BODY,
        etag: "etag-manifest-1",
        contentType: "application/json; charset=utf-8",
      },
      "search/v1/previous_snapshot.json": {
        body: PREV_BODY,
        etag: "etag-prev-1",
        contentType: "application/json; charset=utf-8",
      },
      "search/v1/snapshots/snap-abc123/corpus.bin": {
        body: CORPUS_BYTES,
        etag: "etag-corpus-1",
        contentType: "application/octet-stream",
      },
    });
  }
  return env;
}

const workerPromise = loadWorker();

test("serves mutable manifest.json and previous_snapshot.json with short Cache-Control", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeSearchEnv();

  for (const [pathname, expectedBody, expectedEtag] of [
    ["/search/v1/manifest.json", MANIFEST_BODY, '"etag-manifest-1"'],
    ["/search/v1/previous_snapshot.json", PREV_BODY, '"etag-prev-1"'],
  ]) {
    const res = await handleRequest(new Request(`https://treedb.dev${pathname}`), env);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "application/json; charset=utf-8");
    assert.equal(res.headers.get("cache-control"), "public, max-age=60, stale-while-revalidate=300");
    assert.equal(res.headers.get("accept-ranges"), "bytes");
    assert.equal(res.headers.get("etag"), expectedEtag);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(await res.text(), expectedBody);
  }
});

test("serves immutable snapshot objects with HEAD, GET, and If-None-Match 304", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeSearchEnv();
  const url = "https://treedb.dev/search/v1/snapshots/snap-abc123/corpus.bin";

  const headRes = await handleRequest(new Request(url, { method: "HEAD" }), env);
  assert.equal(headRes.status, 200);
  assert.equal(headRes.headers.get("cache-control"), "public, max-age=31536000, immutable");
  assert.equal(headRes.headers.get("accept-ranges"), "bytes");
  assert.equal(headRes.headers.get("etag"), '"etag-corpus-1"');
  assert.equal(headRes.headers.get("content-length"), String(CORPUS_BYTES.byteLength));
  assert.equal((await headRes.arrayBuffer()).byteLength, 0);

  const getRes = await handleRequest(new Request(url), env);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.headers.get("cache-control"), "public, max-age=31536000, immutable");
  assert.deepEqual(new Uint8Array(await getRes.arrayBuffer()), CORPUS_BYTES);

  const notModified = await handleRequest(
    new Request(url, { headers: { "If-None-Match": '"etag-corpus-1"' } }),
    env,
  );
  assert.equal(notModified.status, 304);
  assert.equal(notModified.headers.get("etag"), '"etag-corpus-1"');
  assert.equal((await notModified.arrayBuffer()).byteLength, 0);
});

test("handles valid 206 Partial Content Range requests and HEAD with Range", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeSearchEnv();
  const url = "https://treedb.dev/search/v1/snapshots/snap-abc123/corpus.bin";
  const total = CORPUS_BYTES.byteLength;

  // Closed range
  const closed = await handleRequest(new Request(url, { headers: { Range: "bytes=0-9" } }), env);
  assert.equal(closed.status, 206);
  assert.equal(closed.headers.get("content-range"), `bytes 0-9/${total}`);
  assert.equal(closed.headers.get("content-length"), "10");
  assert.equal(closed.headers.get("accept-ranges"), "bytes");
  assert.equal(await closed.text(), "0123456789");

  // Open-ended range
  const openEnded = await handleRequest(new Request(url, { headers: { Range: "bytes=26-" } }), env);
  assert.equal(openEnded.status, 206);
  assert.equal(openEnded.headers.get("content-range"), `bytes 26-${total - 1}/${total}`);
  assert.equal(openEnded.headers.get("content-length"), "10");
  assert.equal(await openEnded.text(), "qrstuvwxyz");

  // Suffix range
  const suffix = await handleRequest(new Request(url, { headers: { Range: "bytes=-6" } }), env);
  assert.equal(suffix.status, 206);
  assert.equal(suffix.headers.get("content-range"), `bytes ${total - 6}-${total - 1}/${total}`);
  assert.equal(suffix.headers.get("content-length"), "6");
  assert.equal(await suffix.text(), "uvwxyz");

  // Clamped end range
  const clamped = await handleRequest(new Request(url, { headers: { Range: "bytes=30-99999" } }), env);
  assert.equal(clamped.status, 206);
  assert.equal(clamped.headers.get("content-range"), `bytes 30-${total - 1}/${total}`);
  assert.equal(clamped.headers.get("content-length"), "6");
  assert.equal(await clamped.text(), "wxyz".padStart(6, "uv"));

  // HEAD with Range
  const headRange = await handleRequest(
    new Request(url, { method: "HEAD", headers: { Range: "bytes=0-3" } }),
    env,
  );
  assert.equal(headRange.status, 206);
  assert.equal(headRange.headers.get("content-range"), `bytes 0-3/${total}`);
  assert.equal(headRange.headers.get("content-length"), "4");
  assert.equal((await headRange.arrayBuffer()).byteLength, 0);
});

test("returns 416 Range Not Satisfiable on invalid or out-of-bounds ranges", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeSearchEnv();
  const url = "https://treedb.dev/search/v1/snapshots/snap-abc123/corpus.bin";
  const total = CORPUS_BYTES.byteLength;

  for (const range of ["bytes=9999-10000", "bytes=10-5", "bytes=-0", "bytes=abc-def", "bytes=0-1,2-3", "bytes=-"]) {
    const res = await handleRequest(new Request(url, { headers: { Range: range } }), env);
    assert.equal(res.status, 416, `expected 416 for Range: ${range}`);
    assert.equal(res.headers.get("content-range"), `bytes */${total}`);
    assert.equal(res.headers.get("accept-ranges"), "bytes");
    assert.equal(res.headers.get("cache-control"), "no-store");
  }
});

test("respects If-Range strong ETag matching", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeSearchEnv();
  const url = "https://treedb.dev/search/v1/snapshots/snap-abc123/corpus.bin";

  const matchRes = await handleRequest(
    new Request(url, {
      headers: { Range: "bytes=0-4", "If-Range": '"etag-corpus-1"' },
    }),
    env,
  );
  assert.equal(matchRes.status, 206);
  assert.equal(await matchRes.text(), "01234");

  const mismatchRes = await handleRequest(
    new Request(url, {
      headers: { Range: "bytes=0-4", "If-Range": '"etag-stale"' },
    }),
    env,
  );
  assert.equal(mismatchRes.status, 200);
  assert.deepEqual(new Uint8Array(await mismatchRes.arrayBuffer()), CORPUS_BYTES);

  const weakRes = await handleRequest(
    new Request(url, {
      headers: { Range: "bytes=0-4", "If-Range": 'W/"etag-corpus-1"' },
    }),
    env,
  );
  assert.equal(weakRes.status, 200);
  assert.deepEqual(new Uint8Array(await weakRes.arrayBuffer()), CORPUS_BYTES);
});

test("returns 404 no-store for missing keys, traversal, missing binding, and 405 for non-GET/HEAD", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeSearchEnv();

  for (const pathname of [
    "/search/v1/does-not-exist.json",
    "/search/v1/foo%2f..%2fbar",
    "/search/v1/%00bad",
    "/search/v1/%ZZ",
    "/search/v1/",
  ]) {
    const res = await handleRequest(new Request(`https://treedb.dev${pathname}`), env);
    assert.equal(res.status, 404, `expected 404 for ${pathname}`);
    assert.equal(res.headers.get("cache-control"), "no-store");
  }

  const noBindingRes = await handleRequest(
    new Request("https://treedb.dev/search/v1/manifest.json"),
    makeSearchEnv(false),
  );
  assert.equal(noBindingRes.status, 404);
  assert.equal(noBindingRes.headers.get("cache-control"), "no-store");

  const postRes = await handleRequest(
    new Request("https://treedb.dev/search/v1/manifest.json", { method: "POST" }),
    env,
  );
  assert.equal(postRes.status, 405);
  assert.equal(postRes.headers.get("allow"), "GET, HEAD");
});

test("leaves treedb.ai and treedb.cloud routes completely untouched", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeSearchEnv();

  const aiRes = await handleRequest(new Request("https://treedb.ai/search/v1/manifest.json"), env);
  assert.equal(aiRes.status, 404);
  assert.match(aiRes.headers.get("content-type") ?? "", /text\/html/);

  const cloudRes = await handleRequest(new Request("https://treedb.cloud/search/v1/manifest.json"), env);
  assert.equal(cloudRes.status, 301);
  assert.equal(cloudRes.headers.get("location"), "https://treedb.dev/");
});

test("evaluates If-None-Match before Range and rejects upload timestamps in If-Range", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeSearchEnv();
  const url = "https://treedb.dev/search/v1/snapshots/snap-abc123/corpus.bin";

  const inmRangeRes = await handleRequest(
    new Request(url, {
      headers: {
        "If-None-Match": '"etag-corpus-1"',
        Range: "bytes=0-4",
      },
    }),
    env,
  );
  assert.equal(inmRangeRes.status, 304);
  assert.equal((await inmRangeRes.arrayBuffer()).byteLength, 0);

  // HTTP-date in If-Range must NOT be treated as a strong validator.
  const dateIfRangeRes = await handleRequest(
    new Request(url, {
      headers: {
        Range: "bytes=0-4",
        "If-Range": "Wed, 01 Dec 2027 00:00:00 GMT",
      },
    }),
    env,
  );
  assert.equal(dateIfRangeRes.status, 200);
  assert.deepEqual(new Uint8Array(await dateIfRangeRes.arrayBuffer()), CORPUS_BYTES);
});

test("returns 412 when R2 object ETag changes between HEAD and GET", async () => {
  const { handleRequest } = await workerPromise;
  const env = makeMockEnv();
  env.SEARCH_SNAPSHOTS = {
    async head() {
      return {
        size: CORPUS_BYTES.byteLength,
        etag: "etag-v1",
        httpEtag: '"etag-v1"',
        httpMetadata: { contentType: "application/octet-stream" },
      };
    },
    async get() {
      return {
        size: CORPUS_BYTES.byteLength,
        etag: "etag-v2",
        httpEtag: '"etag-v2"',
        httpMetadata: { contentType: "application/octet-stream" },
        body: new Uint8Array(CORPUS_BYTES),
      };
    },
  };

  const res = await handleRequest(
    new Request("https://treedb.dev/search/v1/snapshots/snap-abc123/corpus.bin", {
      headers: { Range: "bytes=0-4" },
    }),
    env,
  );
  assert.equal(res.status, 412);
  assert.equal(res.headers.get("cache-control"), "no-store");
});
