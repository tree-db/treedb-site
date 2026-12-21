---
title: "Zero-server atlases on R2, HTTP 206 Range, and WebAssembly"
slug: zero-server-atlases-on-r2-and-wasm
date: "2026-12-12"
author: "TreeDB Engineering"
summary: "How math.treedb.dev runs a read-only TreeDB search index in a browser tab using content-addressed R2 segments, HTTP 206 byte ranges, and OPFS caching."
tags: [object-storage, wasm, http-range]
canonical: "https://treedb.dev/blog/zero-server-atlases-on-r2-and-wasm"
---

Static hosting usually forces a choice between shipping a tiny client-side index or operating a search backend. Frontier Math Atlas (`math.treedb.dev`) avoids running a query server by compiling TreeDB's read-only engine to WebAssembly and fetching only the byte ranges a query touches over HTTP.

## How the atlas is built and served

The pipeline separates indexing, reader compilation, and hosting:

1. **Index**: A native Go program indexes Lean declarations and manuscripts into a TreeDB release containing a manifest, a compressed metadata archive, and immutable data segments.
2. **Compile**: The search code and `treedb.dev/readonly` compile with `GOOS=js GOARCH=wasm` into `treedb.wasm`, paired with Go's matching `wasm_exec.js` runtime.
3. **Run**: A browser Web Worker loads the module, reads the remote manifest at `/release/v1/manifest.json`, and fetches 128 KiB blocks from immutable objects served out of Cloudflare R2 through a Worker.

Each entry under `remote_segments` in `/release/v1/manifest.json` records its byte length, SHA-256 digest, and content-addressed `object_key`. Because objects are immutable, the browser caches fetched blocks in the origin private file system (OPFS) and never has to revalidate them.

```sh
base=https://math.treedb.dev
file=$(curl -fsS "$base/release/v1/manifest.json" |
  jq -er '.remote_segments[0].object_key') &&
curl -fsS --range 0-131071 \
  --max-filesize 131072 \
  -D - -o /dev/null "$base/release/v1/$file"
```

## Recorded Chrome transfer sizes

On the recorded December 12 measurement against Atlas `e2995f7` (4.1 million entries, 721.6 MiB of remote segment data), loading and repeating the query `quantum group` produced the following data-block traffic:

- **Open**: 843.5 KiB compressed metadata archive to open the index.
- **Search**: 4.9 MiB (5,144,712 segment bytes) for 2,476 results, coalesced into 40 blocks across 22 HTTP requests.
- **Repeat**: 0 B on reload once those blocks were cached locally.

These figures count only data blocks; the application shell and `treedb.wasm` binary are fetched separately.

## Related notes

Safe zero-server serving depends on immutable segment keys and a pointer manifest that never dangles during updates. See [crash-safe snapshot publishing and mark-and-sweep GC](/blog/crash-safe-snapshot-publishing-and-gc) for how `treedb.dev/objstore` enforces those invariants. For how this engineering site itself builds a static, portable index with zero runtime servers, read [how this blog compiles into a static SEO site and portable search index](/blog/static-seo-blog-and-search-index).
