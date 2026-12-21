---
title: "Crash-safe snapshot publishing and mark-and-sweep GC on object storage"
slug: crash-safe-snapshot-publishing-and-gc
date: "2026-12-15"
author: "TreeDB Engineering"
summary: "How treedb.dev/objstore uses immutable content-addressed objects, conditional pointer swaps, and fail-closed reachability GC to keep remote snapshots consistent."
tags: [object-storage, snapshots, garbage-collection]
canonical: "https://treedb.dev/blog/crash-safe-snapshot-publishing-and-gc"
---

Object stores give you cheap, durable blob storage, not multi-key transactions. If a publisher overwrites a live manifest before uploading every segment, or a garbage collector deletes a blob still referenced by a reader, queries fail with missing objects. The `treedb.dev/objstore` package (documented in `treedb.dev@v0.1.9`, commit `3df8e13`) prevents those failure modes with an immutable layout, CAS-fenced publishing, and fail-closed mark-and-sweep reclamation.

## Immutable layout and mirrored publication

TreeDB separates remote storage into three namespaces under a dedicated prefix:

- **Content-addressed objects** (`<prefix>/objects/...`): immutable segment and column files.
- **Versioned manifests** (`<prefix>/snapshots/<snapID>/manifest.json`): immutable records of a single snapshot.
- **Pointer manifest** (`<prefix>/manifest.json`): the moving entry point readers open.

When copying a snapshot between backends, `MirrorSnapshot` verifies downloaded byte lengths and SHA-256 digests before writing to the destination, skips objects already present with matching size (and matching SHA-256 when `VerifyDestination` is enabled), and publishes the versioned and pointer manifests only after every referenced object and metadata archive are durably present on the destination.

## Fenced conditional publishing

For concurrent writers on a `ConditionalBackend`, `PublishManifestConditional` coordinates updates through `PutIfAbsent` and `PutIfMatch`:

- **Reject lease leakage**: input manifests must not carry GC or publish lease fields.
- **Fast path**: when `<prefix>/snapshots/<snapshot_id>/manifest.json` already exists with identical bytes, publication skips `PutIfAbsent` and commits `<prefix>/manifest.json` with `PutIfMatch` while strictly incrementing `GCGeneration`. If GC raced ahead, the conditional write fails closed without recreating a deleted manifest.
- **Fenced creation path**: when the versioned manifest does not yet exist, the publisher acquires a short CAS publish lease on `<prefix>/manifest.json` via `PutIfMatch`, creates the versioned manifest with `PutIfAbsent` within the lease deadline, and commits the new pointer manifest while clearing the lease. On error, a deferred `PutIfMatch` clears the lease using an independent bounded cleanup context.

For the first publish (`expectedETag == ""`), it checks that `<prefix>/manifest.json` does not already exist, writes the versioned manifest with `PutIfAbsent`, and creates the pointer manifest with `PutIfAbsent`.

## Fail-closed mark-and-sweep garbage collection

`GarbageCollectRemote` performs reachability-based collection strictly inside `<prefix>/snapshots/<snapID>/<file>` and `<prefix>/objects/...`. Its safety invariants are enforced in order:

1. **Unwrap to the primary**: recursively unwraps `FailoverBackend` to the authoritative primary and fails closed with zero deletions unless it supports `ListBackend`, `DeleteBackend`, and (unless `AllowUnfenced` is set) `ConditionalBackend` and `GetWithETagBackend`.
2. **Validate the live pointer first**: fetches, parses, and validates `<prefix>/manifest.json` with a coherent bytes-plus-ETag read, aborting with zero deletions on any error.
3. **Fence before listing**: in non-dry-run fenced mode, acquires a CAS lease on the pointer manifest (bumping monotonic `GCGeneration` so pre-GC ETags are permanently invalidated) before listing snapshots or objects, stops immediately if the lease expires mid-sweep, and clears the lease on exit while keeping the bumped `GCGeneration`.
4. **Fail closed on ambiguity**: aborts on any noncanonical or out-of-prefix key, any versioned manifest that fails fetch/parse/validation, or any unresolved entry in `PinnedSnapshotIDs`.
5. **Delete manifests before objects**: removes expired snapshot manifests before deleting unreferenced objects so an interrupted sweep never leaves a dangling manifest.

`GCOptions` defaults `KeepRecentSnapshots` to `2` and `LeaseTTL` to `5m`, and exposes `MinRetentionAge`, `MinObjectAge`, `DryRun`, and `MaxDeletes`. Because plain S3 `DELETE` carries no server-side fencing token, deployments should set `MinObjectAge` well above `LeaseTTL` and the maximum collector pause duration, and serialize legacy unconditional `PublishManifest` callers externally.

## Related notes

To see how readers consume these immutable content-addressed segments directly from a browser tab, read [zero-server atlases on R2, HTTP 206 Range, and WebAssembly](/blog/zero-server-atlases-on-r2-and-wasm).
