---
title: "Four pprof Profiles, Four Targeted Fixes: Group Commit, Projected JSON, Unlocked DR Mirroring, and Zero-Clone CRDTs"
slug: profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal
date: "2026-12-26T11:00:00Z"
author: "TreeDB Engineering"
summary: "How we turned four bare-metal pprof bottlenecks in treedb-distributed into targeted pure-Go fixes—cutting contended fsync transaction p99 by 60.5%, doubling OLAP GROUP BY scan throughput with 8.23x fewer per-row allocations, cutting 64-range DR mirroring lock wait by 74.8%, and cutting composite CRDT merge allocations by 31.2%."
tags: [distributed, performance, pprof, benchmarks, go]
canonical: "https://treedb.dev/blog/profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal"
---

When we published our initial [bare-metal distributed benchmark scorecards](/distributed#benchmarks), every benchmark suite captured separate CPU, `alloc_space`, `mutex`, and `block` `pprof` profiles alongside the headline throughput numbers. Those profiles surfaced four concrete bottlenecks sitting in four completely independent packages of `github.com/tree-db/treedb-distributed`:

1. **`txn/intent_store.go`:** Holding per-key `LatchGuard` stripes across unbatched per-call `WriteSync()` and `mvcc.CommitDurable` `fdatasync` calls caused `1,190.68 s` of `LatchGuard` mutex wait (`98.0%` of `1,214.80 s` total cumulative mutex delay) under durable `fsync=true` multi-shard workloads.
2. **`distexec/sql_pushdown.go`:** Calling `encoding/json.Unmarshal` into a fresh `map[string]any` per row consumed `64.66%` of `ExecuteRange` CPU and `18.07 GB` (`62.6%`) of heap allocations during analytical `GROUP BY` scans, plus `1.36 GB` in `buildGroupKey`.
3. **`dr/async_wal_shipper.go`:** Holding the global `flushMu` mutex across the entire `objstore.MirrorSnapshot` cross-bucket network copy created `12.64 s` (`83.5%` of total mutex delay) of lock contention across `64` ranges.
4. **`crdt/` and `asyncmm/shipper.go`:** `MergeCompositeCRDT` and `EncodeCompositeCRDT` ignored `crdt.MergeScratch`, cloned map entries unnecessarily, and drove `571.10 MB` (`74.0%`) of same-key composite CRDT allocations.

Rather than guessing or rewriting whole subsystems, we shipped four small, disjoint changes on top of `treedb.dev v0.1.25`, verified every package under `go test -race` and `CGO_ENABLED=0`, and re-ran the exact same bare-metal benchmark workloads and `pprof` captures on the same Linux NVMe server (AMD Ryzen 7 9700X, 8 cores / 16 threads, 29 GiB RAM, Samsung SSD 990 EVO 2 TB NVMe, Go `1.26.0`, `CGO_ENABLED=0`), comparing `tree-db/treedb-distributed@362dec21` before against `9940d458` after.

## Summary of verified bare-metal before-and-after results

All measurements below ran on the same bare-metal Linux NVMe server (`AMD Ryzen 7 9700X`, `go1.26.0`, `CGO_ENABLED=0`), comparing `362dec21` before against `9940d458` after. In the `distexec` items below, `OLTP p99 delta` compares concurrent OLTP write p99 during active analytical scans against the idle OLTP baseline (negative values indicate no regression within single-NVMe `fsync` run-to-run variance):

- **`txn/` durable group commit — `10,000` contended `qty=1` flash-sale (`c=32`, `fsync=true`):** `493.9 ops/s` (`11.69 / 171.29 ms` p50/p99) -> `817.2 ops/s` (`8.67 / 67.62 ms` p50/p99), a `+65.5%` throughput gain and `-60.5%` (`2.53x`) p99 reduction.
- **`txn/` durable group commit — `SI` vs. `SSI` `8R+2W` `fsync=true` `mutex.pprof`:** `1,214.80 s` total (`1,190.68 s` `LatchGuard`) -> `387.87 s` total (`304.00 s` `LatchGuard`), cutting total mutex wait `-68.1%` (`3.13x`) and `LatchGuard` wait `-74.5%` (`3.92x`).
- **`distexec/` projected JSON scanner — OS-isolated `-role=query-only` `GROUP BY` (`3`-run median):** `9,742` queries (`9.75M` rows, OLTP p99 delta `-14.58%`) -> `20,206` queries (`20.21M` rows, `0.275 / 0.703 ms` p50/p99, OLTP p99 delta `-13.98%`), a `2.07x` (`+107.4%`) OLAP throughput increase.
- **`distexec/` projected JSON scanner — co-located diagnostic `GROUP BY` (`3`-run median + `pprof`):** `9,352` queries (OLTP p99 delta `+11.91%`, `3,086 B/row`) -> `19,709` queries (OLTP p99 delta `-10.67%`, `375 B/row`), delivering `2.11x` throughput, `8.23x` fewer allocations per row, and eliminating the co-located GC tail spike.
- **`dr/` unlocked snapshot mirroring — `64`-range DR setup & cutover (`fsync=true`, `5`-run median + `pprof`):** `12.64 s` `MirrorRangeSnapshot` wait (`15.13 s` total, `3.080 s` RTO) -> `3.18 s` `MirrorRangeSnapshot` wait (`5.50 s` total, `3.072 s` RTO), cutting mirror mutex wait `-74.8%` (`3.97x`) and total mutex wait `-63.6%`.
- **`crdt/` + `asyncmm/` `MergeScratch` — same-key `CompositeCRDT` active-active (`150 ms` WAN, `5`-run median + `pprof`):** `571.10 MB` merge allocations (`771.90 MB` total, `0.160 ms` p99 under `fsync=false`) -> `392.81 MB` merge allocations (`588.27 MB` total, `0.129 ms` p99 under `fsync=false`), cutting merge allocations `-31.2%`, CPU samples `-26.3%`, and relaxed max-region p99 `-19.4%` (`1,220.1x` lower than `SSI`).

## Fix 1: Baton-handoff durable group commit in `txn.IntentStore`

Under `Durable: true`, every `WriteIntentBatch`, `FinalizeStagingTxnRecord`, `PushTxnRecord`, `HeartbeatTxn`, `WritePreventIntentGuard`, `ProbeOrPreventIntent`, and `ResolveIntentBatch` call previously flushed its own unbatched `WriteSync()` or `mvcc.CommitAt(..., CommitDurable)` while holding the caller's key or transaction-record `LatchGuard`. At `32` concurrent workers hitting a single NVMe drive, `fdatasync` calls stacked behind each other, inflating both lock hold times and tail latency.

In `txn/group_commit.go`, we added a pure-Go, seeded-simulation-compatible (`go-dst-kit` `dst.Mutex` + `dst.MakeChan`) baton-handoff flat combiner (`commitCoalescer`) with two paths:

- **Raw KV coalescing:** Concurrent waiters arriving while a leader is inside `WriteSync()` enqueue their `intentKVOp` slices and flush together in a single `db.NewBatchWithSize(totalOps)` + `WriteSync()` wave.
- **MVCC coalescing:** Concurrent durable MVCC commits coalesce into a single `mvcc.CommitGroupAt(groups, mvcc.CommitDurable)` wave, with a FIFO-preserving collision splitter guarding against duplicate `(key, ts)` pairs and per-waiter fallback if a pre-write validation error hits one waiter in a multi-waiter batch.
- **One-wave baton handoff:** Each leader executes one wave (covering its own write) and immediately passes the leadership baton to the head queued waiter if more work arrived, then returns and releases its `LatchGuard`. At `c = 1`, there is zero sleep or timer delay.

On the contended `10,000`-transaction `qty=1` flash-sale benchmark (`fsync=true`, `c=32`), throughput jumped `+65.5%` from `493.9` to `817.2 ops/s`, p50 fell from `11.69` to `8.67 ms`, and p99 dropped `60.5%` from `171.29` to `67.62 ms` with `0` double-sells, `0` balance leaks, `0` deadlocks, and `0` Jepsen Elle anomalies. On the read-heavy `SI` vs. `SSI` `fsync=true` workload, total `mutex.pprof` wait fell `3.13x` (`1,214.80 s -> 387.87 s`) and `LatchGuard` wait fell `3.92x` (`1,190.68 s -> 304.00 s`).

**What the new profile revealed next:** Even with `LatchGuard` wait cut by `74.5%`, the 3-run median `SI` vs. `SSI` speedup under `fsync=true` was `1.04x` (`662.3` vs. `639.1 ops/s`, compared with `1.05x` pre-group-commit; the single-run `pprof` pass reached `1.27x`). The fresh `mutex.pprof` immediately explained why: `resolveConflictWithRecoveryUnlocked` now accounts for `223.36 s` (`57.6%` cumulative mutex wait, overlapping with `LatchGuard` wait in the call graph) because readers encountering freshly staged intents invoke synchronous `RecoverStagingTxn` eagerly instead of allowing the coordinator's async resolver a brief grace window. That gives us the exact next optimization target without guessing.

## Fix 2: Zero-reflection projected JSON scanning in `distexec`

Analytical pushdown queries rarely inspect every column in a JSON document. A query such as `WHERE region = 'us-east' GROUP BY category COUNT/SUM/AVG` only reads `region`, `category`, and `amount`, yet `ScannerPushdownExecutor.ExecuteRange` previously ran `encoding/json.Unmarshal` into a brand-new `map[string]any` for every scanned row—spending `64.66%` of CPU and `18.07 GB` of heap allocations decoding unused columns, plus `1.36 GB` in `buildGroupKey` formatting group keys with `fmt.Sprintf`.

In `distexec/fast_json.go`, we implemented two focused optimizations:

- **Projected RFC-8259 field scanner (`decodeNeededJSONFields`):** `collectReferencedFields` gathers every literal field referenced by `WHERE`, `GROUP BY`, `ORDER BY`, projections, and non-wildcard aggregates into a pre-interned `map[string]string` for `O(1)` canonical key reuse. `scanFlatJSONObject` scans the top-level JSON object into one cleared per-worker scratch map, parsing only referenced scalar fields and validating and skipping unreferenced values—including escaped strings (`skipJSONString`) and nested objects or arrays—without reflection. Escaped top-level keys, escaped referenced string values, nested referenced values, invalid UTF-8 in referenced strings, or overflowing numbers fall back cleanly to `encoding/json.Unmarshal` for exact standard-library parity.
- **Zero-alloc `GROUP BY` bucket lookup (`appendGroupKeyBytes`):** Formats canonical length-prefixed group keys into a capped (`4 KiB`) reusable byte buffer so existing group buckets look up via Go's compiler-optimized `m.groups[string(m.keyBuf)]` with zero allocations.

The impact was immediate and dramatic:

- **Throughput more than doubled:** OS-isolated `-role=query-only` queries jumped `2.07x` from `9,742` (`9.75M` rows) to `20,206` verified `GROUP BY` queries (`20.21M` rows, `0.275 ms` p50 / `0.703 ms` p99), while co-located throughput jumped `2.11x` from `9,352` to `19,709` queries (`19.71M` rows).
- **Per-row allocations plunged `8.23x`:** Total `alloc_space` dropped from `28,854.9 MB` across `9.35M` rows (`3,086 B/row`) to `7,174.12 MB` across `19.13M` rows (`375 B/row`). JSON decoding alone fell `35.2x` per row (`18,067.3 MB` in `encoding/json.Unmarshal` to `1,051.52 MB` in `decodeNeededJSONFields` across `2.05x` more rows), and both `encoding/json.Unmarshal` and `buildGroupKey` disappeared completely from the top 15 CPU and allocation profiles.
- **Co-located GC interference disappeared:** Cutting `87.8%` of per-row garbage eliminated the earlier `+11.91%` co-located OLTP p99 regression (`-10.67%` on the 3-run median, `+0.81%` even with `pprof` enabled).

## Fix 3: Unlocked multi-range DR snapshot mirroring in `dr.AsyncWALShipper`

During the `64`-range S3/R2 disaster-recovery setup, `AsyncWALShipper.MirrorRangeSnapshot` previously held the global `s.flushMu` mutex across the entire `objstore.MirrorSnapshot` cross-bucket copy—serializing all `64` ranges behind one lock and blocking concurrent `FlushOnce` WAL shipping (`12.64 s`, `83.5%` of total mutex wait).

In `dr/async_wal_shipper.go`, we introduced a per-range `mirrorMu` (`dst.Mutex`) with strict `st.mirrorMu -> s.flushMu` lock ordering:

1. `MirrorRangeSnapshot` runs an unlocked generation pre-check (`verifyNotFencedMirror`), then streams all immutable `/objects/<sha256>` and versioned snapshot blobs across ranges concurrently outside `s.flushMu`.
2. `fencedMirrorBackend` intercepts and buffers the tiny range pointer manifest (`manifest.json`) instead of writing it unlocked.
3. Once blob transfer completes, `MirrorRangeSnapshot` acquires `s.flushMu` **once** to serialize `verifyNotFencedLocked`, conditional pointer CAS (`putConditional`), local `snapPtrETag` update, and `persistStagedRangeManifestLocked` locally in one continuous critical section (the two separate object-store writes are not globally atomic; if the manifest write fails after pointer CAS, the new pointer remains published until the next retry).

On bare-metal NVMe, `MirrorRangeSnapshot` `flushMu` wait fell `3.97x` (`12.64 s -> 3.18 s`, `-74.8%`), total DR cutover mutex wait fell `2.75x` (`15.13 s -> 5.50 s`, `-63.6%`), and the `64`-range cutover RTO held at `3.072 s` (`RPO = 0` at `T_safe`, HTTP `412` zombie fencing verified).

## Fix 4: Zero-clone encoders and `MergeScratch` composite merges in `crdt/` and `asyncmm/`

In the same-key active-active CRDT benchmark, `CompositeCRDT` rows combine a `FieldLWWEnvelope` with named `PNCounter` and `ORSet` maps. Heap profiling showed `571.10 MB` (`74.0%`) of allocations inside `MergeEncoded`—and reading `asyncmm/shipper.go` exposed two glaring causes:

1. `appendCRDTMap` called `ORSet.Clone()` (which ran `MergeORSet(s, ORSet{})`) on every single entry just to test whether an OR-Set was non-empty before encoding it.
2. `mergeByMagic(codecMagicComposite)` ignored `crdt.MergeScratch`, allocated brand-new intermediate counter and set maps during `MergeCompositeCRDT`, and called standalone `Encode*` helpers that re-validated canonical invariants twice.

We extracted single-pass buffer-appending encoders (`AppendEncodeFieldLWW`, `AppendEncodePNCounter`, `AppendEncodeORSet`) in `crdt/`, replaced the throwaway clones in `asyncmm/shipper.go` with direct non-empty predicates, and wired `mergeCompositeEncoded` to reuse `crdt.MergeScratch` and stream merged entries straight into a pre-sized destination buffer.

On bare-metal NVMe (`5`-run medians + separate `pprof`):

- **Composite merge allocations dropped `31.2%` (`571.10 -> 392.81 MB`)**, total same-key active-active allocations dropped `23.8%` (`771.90 -> 588.27 MB`), and CPU samples fell `26.3%` (`760 -> 560 ms`).
- **Relaxed same-key max-region p99 fell `19.4%` (`0.160 -> 0.129 ms`)**, widening the advantage over the `150 ms` WAN synchronous `SSI` comparator (`157.09 ms`) from `987.8x` to `1,220.1x`.
- **Durable (`fsync=true`) same-key and batch merges also improved:** per-region durable writes rose `+3.0%` (`725–726 -> 746–748 ops/s`, p99 `3.646 -> 3.588 ms`), durable inbound batch merge rose to `70,901.4 mut/s` with `-5.5%` lower batch p99 (`14.429 -> 13.642 ms`), and relaxed inbound batch p99 fell `15.0%` (`2.530 -> 2.150 ms`).

Just as with `txn/`, the post-fix allocation profile pointed straight at the next win: `DecodeCompositeCRDT` and `crdt.DecodeORSet` accounted for `209.06 MB` (`35.5%`) of remaining allocations before `MergeScratch` even ran.

## Follow-up pass (`@c544b130`): scratch-backed CRDT decoding and `STAGING` recovery grace

Immediately after those four fixes, we landed the two follow-ups that the fresh profiles identified (`#214` and `#213` on `tree-db/treedb-distributed@c544b130`) and re-ran the matched bare-metal `host111` NVMe suite:

- **Double-buffered scratch CRDT decoding + two-pointer wire-sorted composite merge (`crdt/` + `asyncmm/`):** Added isolated ping-pong decode banks (`MergeScratch.DecodeFieldLWW`, `DecodePNCounter`, `DecodeORSet`) with bounded string interning and capped reusable encode buffers (`TakeEncodeBuf`/`TakeEncodeBufs`) emitting exact result-sized outputs, replaced map-based `CompositeCRDT` merges with a two-pointer streaming merge over wire-sorted counter and set sections (`mergeCompositeEncoded`), and reused a shipper-owned `MergeScratch` in `ApplyLocalWrite`. On the matched 5-run `host111` medians:
  - Relaxed same-key max-region p99 plunged another **`47.7%` (`0.129 -> 0.067 ms`, `-57.8%` vs. original `0.160 ms` baseline)**, widening the local-commit advantage over `150 ms` WAN `SSI` (`157.06 ms`) to **`2,327.4x`** at **`111,767.6` aggregate local ops/s** across 3 regions (`460 ms` CPU, `-39.5%` cumulative; `DecodeCompositeCRDT` and `decodeCRDTMap` vanished from the top 15).
  - Relaxed inbound merge throughput climbed **`+14.1%` (`470,252 -> 536,664.0 mut/s`, batch p99 `2.150 -> 1.805 ms`, `-28.7%` vs. baseline)**, durable inbound merge reached **`71,356.0 mut/s`** (`13.625 ms` p99), the `1,000`-seed split-brain soak sped up **`20.7%` (`122.7 -> 97.25 ms`)**, and heavy `100k`-mutation Range Merkle repair climbed **`+9.8%` (`180,260 -> 197,948 keys/s`)**.
- **`STAGING` recovery grace window + per-`TxnID` recovery singleflight (`txn/`):** Added `IntentStoreConfig.StagingRecoveryGrace` (`25 ms` default) on `IntentWaitQueue` and coalesced concurrent `RecoverStagingTxn` probes per `TxnID` (`recoverStagingSingleflight`). On `host111` NVMe, contended `10,000`-transaction `fsync=true` flash-sale throughput improved another `+2.8%` to **`839.7 ops/s` (`62.76 ms` p99, `+70.0%` ops/s and `-63.4%` p99 vs. pre-group-commit)**, and `fsync=false` `SI` serialization aborts dropped **`91.4%` (`35 -> 3` at `1,416.6 ops/s`, `2.00x` vs. `SSI`)**. Under single-NVMe `fsync=true`, `SI` aborts fell `89%` (`72 -> 8`), while 3-run median `SI` vs. `SSI` remained `0.99x` (`596.9` vs. `605.6 ops/s`, `1.92x` in the 1-run `pprof` pass) — proving via `mutex.pprof` (`370.58 s` `LatchGuard`) that releasing per-key latches across `commitCoalescer` `fdatasync` waits is the true structural boundary for shared-NVMe `fsync=true` `SI` speedup.

Every benchmark JSON artifact, `pprof` summary, and reproduction command from both passes is published in `tree-db/treedb-bench` alongside the updated [Distributed TreeDB overview](/distributed).

## Wave-3 pass (`@7d5336f6`): single-fsync commit resolution and zero-fsync ordered-WAL cleanup

In the third pass (`tree-db/treedb-distributed#234` at `@7d5336f6`), we tackled the exact single-NVMe `fsync=true` `ResolveIntentBatch` bottleneck that Wave 2 isolated:

- **Single-fsync durable anchor commit + zero-fsync post-finalize cleanup (`txn/intent_store.go`):** `commitResolveAtomically` now persists the `COMMITTED` anchor record with a single durable `WriteSync` (after pre-validating MVCC mutations) and streams the subsequent MVCC commit and intent deletions onto TreeDB's ordered Command WAL (`ProfileCommandWALRelaxed` + `IntentStore{Durable: true}`) without redundant per-call `fdatasync`s, while `TxnCoordinator.executeResolveTask` fans out sibling-shard resolution in parallel under a bounded semaphore.
- **Verified `host111` NVMe outcome (`3`-run medians + clean `pprof`):**
  - Contended `10,000`-transaction `fsync=true` flash-sale throughput jumped another **`+21.7%` to `1,022.0 ops/s` (`p50 5.06 / p99 47.59 ms`, `2.07×` ops/s and `-72.2%` p99 vs. pre-group-commit `493.9 ops/s`, `171.29 ms` p99)** with `0` double-sells, `0` leaks, `0` deadlocks, and `0` Jepsen `Elle` anomalies.
  - **`M4-G3` `fsync=true` crossed the `>= 1.20×` gate across all three repeats (`PASS`)**: 3-run median `SI` reached **`1,095.4 ops/s` vs. `904.2 ops/s` `SSI` (`1.21×`, `0` vs. `17,616` refresh RPCs)**, while `fsync=false` sustained **`1.94×` (`1,413.6` vs. `726.8 ops/s`, `2` `SI` aborts)**.
  - Total `M4-G3` `fsync=true` `mutex.pprof` delay collapsed **`11.1×` vs. baseline (`1,214.80 s -> 109.45 s`)** and **`4.14×` vs. Wave 2 (`453.38 s -> 109.45 s`)**, with `ResolveIntentBatch` mutex wait down `7.03×` (`205.10 s -> 29.19 s`).
