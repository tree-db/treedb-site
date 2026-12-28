---
title: "From 494 to 1,576 Durable ops/s: Seven pprof-Driven Waves in Distributed TreeDB"
slug: seven-pprof-waves-distributed-treedb-oltp
date: "2026-12-28T07:30:00Z"
author: "TreeDB Engineering"
summary: "How seven consecutive bare-metal pprof optimization waves lifted TreeDB's contended cross-shard qty=1 flash-sale throughput 2.07x (70,082 to 144,825 ops/s buffered) and 3.19x (494 to 1,576 ops/s durable fsync=true), cut total allocation churn 5.33x (8.66 to 1.63 GB), and collapsed SI-vs-SSI mutex delay by up to 1,384x — while keeping zero double-sells and zero Jepsen Elle anomalies."
tags: [distributed, performance, pprof, transactions, raft, benchmarks, go]
canonical: "https://treedb.dev/blog/seven-pprof-waves-distributed-treedb-oltp"
---

When we landed our initial [1-RTT distributed transactions and zero-copy branching](/blog/one-rtt-distributed-transactions-and-s3-branching) scorecard on bare-metal Linux NVMe (`tree-db/treedb-distributed@362dec21`), correctness passed across the board: `0` double-sells, `0` balance leaks, `0` deadlocks, and `0` Jepsen `Elle` anomalies across `100,000` contended cross-shard `qty=1` flash-sale transactions. Performance, however, left massive headroom on the table:

- Under `fsync=true` (`10,000` txns, `c=32`), contended `qty=1` flash-sale throughput sat at **`493.9 ops/s`** (`171.29 ms` p99).
- On the `SI` vs. `SSI` read-heavy `8R + 2W` workload over a single shared NVMe drive (`fsync=true`), `mutex.pprof` exploded to **`1,214.80 s`** of cumulative lock delay, holding the `SI / SSI` speedup down to **`1.05×`** (below our `>= 1.20×` gate).
- On the `100,000`-transaction buffered run (`c=64`, `fsync=false`), throughput was **`70,081.6 ops/s`** while churning **`8,663.7 MB`** of heap allocations (`~86.6 KiB` per attempted transaction).

Rather than rewriting the transaction engine, we ran seven disciplined `pprof → single-feature PR → bare-metal re-validation` waves (building on the first four fixes in our earlier [four-profiles post](/blog/profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal)). Every single wave kept pure Go (`CGO_ENABLED=0`), passed `go test -race`, `go vet`, and `TestM4` with `0` Jepsen `Elle` anomalies, and was re-measured on the exact same bare-metal NVMe host (`AMD Ryzen 7 9700X`, `8c/16t`, `29 GiB` RAM, `Samsung SSD 990 EVO 2 TB NVMe`, `Go 1.26.0`, `CGO_ENABLED=0`).

## Seven-wave progression on bare-metal NVMe

All runs below come verbatim from `tree-db/treedb-bench` ([`m4-distributed-txns-scorecard.md`](https://github.com/tree-db/treedb-bench/blob/main/docs/benchmarks/m4-distributed-txns-scorecard.md)):

| Revision | Key change | `M4-G2` `100k` `fsync=false` | `M4-G2` `alloc_space` | `M4-G2` `10k` `fsync=true` | `M4-G3` `SI/SSI` `fsync=true` | `M4-G3` `mutex.pprof` |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `362dec21` (baseline) | Initial M4 suite | `70,081.6 ops/s` | `8,663.7 MB` | `493.9 ops/s` (`171.29 ms` p99) | `1.05×` (`FAIL`) | `1,214.80 s` |
| `9940d458` (Wave 1) | Baton-handoff group commit | — | — | `817.2 ops/s` (`67.62 ms` p99) | `1.04×` (`FAIL`) | `387.87 s` |
| `c544b130` (Wave 2) | `STAGING` grace + singleflight | — | — | `839.7 ops/s` (`62.76 ms` p99) | `0.99×` (`FAIL`) | `453.38 s` |
| `7d5336f6` (Wave 3) | Single-fsync commit resolution | — | — | `1,022.0 ops/s` (`47.59 ms` p99) | **`1.21×` (`PASS`)** | `109.45 s` |
| `889c0c56` (Waves 4+5) | Fast Raft marshal, COW spans, 2-pass commit, pooled apply req | `135,674.3 ops/s` | `1,878.8 MB` | `1,264.2 ops/s` (`117.22 ms` p99) | **`1.24×` (`PASS`)** | **`877.93 ms`** |
| `df26a342` (Wave 6) | Single-`GetAt` SSI + inline `CoordinatorTx` read tracking | **`144,824.6 ops/s`** | — | **`1,575.8 ops/s`** (`100.54 ms` p99) | **`1.21×`** (`2.59 s` mutex) | `2.59 s` |
| `46a0ea4d` (Wave 7) | Replicated single-`GetAt` SSI + stage/resolve alloc cuts | `144,765.2 ops/s` | **`1,626.73 MB`** | `1,555.2 ops/s` (`102.33 ms` p99) | **`1.22×` (`PASS`)** | `2.56 s` |

Total cumulative improvement from baseline (`362dec21`) to Waves 6–7 (`df26a342` / `46a0ea4d`):

- **Buffered flash-sale (`100k`, `c=64`, `fsync=false`):** `70,081.6 → 144,765.2–144,824.6 ops/s` (**`2.07×` / `+106.7%`**).
- **Total `alloc_space` (`100k` flash-sale):** `8,663.7 → 1,626.73 MB` (**`5.33×` / `-81.2%`**).
- **Durable NVMe flash-sale (`10k`, `c=32`, `fsync=true`):** `493.9 → 1,555.2–1,575.8 ops/s` (**`3.15×–3.19×` / `+214.9%–219.1%`**).
- **`M4-G3` `SI` vs. `SSI` `fsync=true` mutex delay:** `1,214.80 s → 877.93 ms–2.56 s` (**`474×–1,384×` lower**), with `LatchManager` disappearing from the top 15 frames and `fsync=false` sustaining **`1.96×–2.01×` (`PASS`)** with `SI` aborts cut from `35` down to `2–3`.

Every single run verified `0` double-sells, `0` balance leaks, `0` deadlocks, and `0` Jepsen `Elle` anomalies under live splits, clock skew, and shard faults.

## Waves 1–3: Breaking the single-NVMe `fsync=true` serialization wall

Waves 1 through 3 focused on why durable `fsync=true` transactions stayed serialized on one NVMe drive even after `SI` eliminated `RefreshReadSpans` RPCs:

1. **Wave 1 (`#206`, `@9940d458`) — Baton-handoff durable group commit (`txn/group_commit.go`):** Concurrent durable `IntentStore` writers arriving while a leader is inside `WriteSync` or `mvcc.CommitGroupAt` coalesce into a single `fsync` wave (up to `64` waiters) and pass leadership cleanly as a baton. That alone jumped `M4-G2` `fsync=true` `+65.5%` (`493.9 → 817.2 ops/s`, p99 `-60.5%`) and cut `mutex.pprof` `3.13×` (`1,214.80 s → 387.87 s`).
2. **Wave 2 (`#214`, `@c544b130`) — `STAGING` recovery grace window + per-`TxnID` singleflight:** Waiting up to `25 ms` on `IntentWaitQueue` before running synchronous `RecoverStagingTxn` — and coalescing concurrent recovery probes per `TxnID` — cut `SI` aborts by `89%–91.4%` (`35 → 3` under `fsync=false`, `72 → 8` under `fsync=true`) and lifted `M4-G2` `fsync=true` to `839.7 ops/s` (`62.76 ms` p99).
3. **Wave 3 (`#234`, `@7d5336f6`) — Single-fsync commit resolution + zero-fsync ordered-WAL cleanup (`txn/intent_store.go`):** Once the authoritative `COMMITTED` anchor `TxnRecord` is durably persisted (after pre-validating MVCC mutations), subsequent MVCC writes and intent deletions append sequentially onto TreeDB's ordered Command WAL (`ProfileCommandWALRelaxed` + `IntentStore{Durable: true}`) without redundant per-call `fdatasync`s. Bounded parallel `asyncResolveWorker` fan-out cut `ResolveIntentBatch` mutex wait **`7.03×`** (`205.10 s → 29.19 s`), dropped total `mutex.pprof` **`11.1×`** vs. baseline (`109.45 s`), lifted `M4-G2` `fsync=true` past `1,000 ops/s` (`1,022.0 ops/s`, `47.59 ms` p99), and pushed `M4-G3` `fsync=true` over the `>= 1.20×` gate across all three repeats (**`1.21×` `PASS`**).

## Waves 4–5: Zero-reflection Raft wire encoding, lock-free COW spans, and 2-pass commit routing

Once `fsync` serialization was out of the way, CPU and allocation profiles cleanly exposed five pure-Go hot paths across networking, consensus workers, latch management, and transaction coordination:

- **Zero-reflection Raft protobuf marshal (`transport/tcp/protocol.go`, PR `#243`):** `sizeRaftMessageFast` + `marshalRaftMessageFast` cut `MsgHeartbeat` and `MsgApp` marshaling to **`0 B/op`, `0 allocs/op`** (`2.47×` and `1.98×` faster).
- **Zero-alloc `skWorker.flushDirty` & `pendingReads` key collection (`loglet/safekeeper/loglet.go`, PR `#244`):** Replaced per-flush `slices.Sorted(maps.Keys(...))` with `len == 1` stack fast paths and capped GC-cleared scratch slices (`3.98×` / `5.48×` faster at `n=1`, `0 B/op`, `0 allocs/op`).
- **Lock-free COW span snapshot + idle-stripe skip (`txn/latch_manager.go`, PR `#245`):** Stored active range spans behind an immutable `atomic.Pointer[[]activeSpan]` snapshot (capped at `64` entries with an `&spansSnapOverflow` sentinel fallback) and added per-stripe `activeWriters` / `activeReaders` counters. Disjoint point writers under an active read span sped up **`9.6×`** (`104.3 → 10.84 ns/op`, `0 allocs/op`), and idle read-span acquires sped up **`12.7×`**.
- **2-pass contiguous shard routing & inline first-shard commit (`txn/coordinator.go`, PR `#251`):** Replaced per-commit `map[string][]WriteIntent` with stack-backed 2-pass grouping (lazy `>8`-shard map promotion), deleted dead `ackTS`, skipped `allKeys` on the single-range fast path, executed `shardGroups[0]` inline outside DST simulation, and eliminated redundant cloning on `asyncResolveTask` handoff (`2.28×`–`2.29×` faster multi-shard commit setup, `-32%` allocs).
- **Pooled `proposeApplyReq` + channels (`virtuallog/host.go`, PR `#252`):** Pooled Raft apply requests and `done`/`poke` channels with strict `req.done`-receipt ABA safety (`-4 allocs/op` / `-18.2%`, `~500 B/op` saved per committed Raft write, DST-bypassed).

Together, Waves 4+5 nearly doubled `M4-G2` `100k` `fsync=false` throughput (`70,081.6 → 135,674.3 ops/s`), cut total `alloc_space` **`4.61×`** (`8,663.7 → 1,878.8 MB`), lifted `M4-G2` `fsync=true` to `1,264.2 ops/s`, and collapsed `M4-G3` `fsync=true` mutex delay another **`124.7×`** (`109.45 s → 877.93 ms` — **`1,384×`** lower than baseline, with `LatchManager` absent from the top 15).

## Waves 6–7: Eliminating duplicate SSI `GetAt` seeks and small-batch staging maps

Fresh Wave-4+5 `alloc_space` and CPU profiles showed a surprising discovery inside `txn/`: **more than half of all remaining allocations** sat on the transaction *read* path (`CoordinatorTx.get` `520.9 MB`, `GetForUpdate` `449.6 MB`, and `IntentStore.readKeyWithRecoveryAndCache` `459.6 MB`):

1. **Wave 6 W6-1 (`#257`, `@6ae84c60`) — Single-`GetAt` SSI uncertainty read with `DiscardFloor` guard (`txn/recovery.go`):** Under `SSI`, `readKeyWithRecoveryAndCache` called `s.mvcc.GetAt(key, maxUncMVCC)` and then immediately called `s.mvcc.GetAt(key, readMVCC)` a *second* time even when no version existed in `(readMVCC, maxUncMVCC]`. Collapsing both reads into one `GetAt` — guarded by `s.mvcc.DiscardFloor()` so `readMVCC <= discardFloor < maxUncMVCC` never bypasses `mvcc.ErrReadBeforeDiscardFloor` — plus single-encoding the intent key and isolating `&eff` to conflicts cut `SSI_UncertaintyWindow` **`-38.6%` ns (`3,731 → 2,292 ns/op`), `-53.4%` B/op (`1,408 → 656 B/op`), and `-47.4%` allocs (`19 → 10`)**.
2. **Wave 6 W6-2 (`#258`, `@df26a342`) — Inline `CoordinatorTx` read tracking (`txn/coordinator.go`):** Replaced `tx.readKeys map[string][]byte` with an inline `readKeysBuf [4][]byte` (lazy init so `SI` stays zero-touch) plus lazy `>8` `readKeyIndex map[string]int` promotion (preserving `O(1)` post-promotion dedup), added a full-struct-literal reused `tx.readRec`, and reused `recordFencedPointRead`'s cloned key in `GetForUpdate` while keeping caller value-mutation isolation intact. `SSI_Get_4Keys` dropped **`-48.9%` ns (`433.0 → 221.2 ns/op`), `-57.1%` B/op (`1,344 → 576 B/op`), and `-66.7%` allocs (`15 → 5`)**.
3. **Wave 7 W7-1 (`#266`, `@46a0ea4d`) & W7-2 (`#265`, `@b3642f7f`):** Extended the exact same single-`GetAt` SSI + `DiscardFloor` guard + `latchKey` reuse to standalone Raft-replicated reads (`ReplicatedTxnStore.ExecuteReadKey`: **`-31.8%` ns, `-52.8%` B/op, `-47.4%` allocs**), skipped map allocation for `n <= 8` in `normalizeStagingIntents`, `normalizeIntents`, and `mergeParticipants` (preserving `O(1)` dedup for `n > 8` and deterministic first-seen order), and reused `latchKeys` across step 3 and step 5 of `stageIntentBatchWithCache` (`N4_Anchor`: **`-24.6%` allocs/op, `134 → 101`**).

On bare-metal `host111`, Waves 6 and 7 pushed `M4-G2` `100k` `fsync=false` to **`144,765.2–144,824.6 ops/s`** with total `alloc_space` down to **`1,626.73 MB`** (`5.33×` lower than baseline), lifted `M4-G2` `fsync=true` to **`1,555.2–1,575.8 ops/s`** (`3.15×–3.19×` baseline), and held `M4-G3` `fsync=true` at **`1.21×–1.22×` (`PASS`, `2.56 s` mutex delay)**.

## What the Wave-7 profile points to next

With `CoordinatorTx.get` (`253.7 MB`), `CoordinatorTx.GetForUpdate` (`262.9 MB`), and `LatchManager` (absent from top 15 `mutex.pprof`) trimmed down by `2×–1,384×`, the next optimization targets in `M4-G2` (`100k`, `fsync=false`) are crystal clear:

- **`IntentStore.stageIntentBatchWithCache` (`26.86%` CPU / `30.97%` `alloc_space`):** Step 2 still re-encodes `EncodeTxnRecordKey`, step 1 allocates `EncodePreventIntentKey` per key on every stage even when no `PreventIntentGuard` exists, and step 5 calls `mergeParticipants` in a loop per intent key (`O(N^2)` slice allocations).
- **`CoordinatorTx.commitMultiRangeParallel` (`25.40%` `alloc_space`):** The common 2-shard case still allocates an `errs := make([]error, n-1)` slice on the heap, and `allKeys` duplicates key pointers alongside `WriteIntent` slices.
- **Core engine floor (`treedb.dev`):** `mvcc.(*Store).GetAt` / `SeekGEVersionRange` now represents **`32.51%` of total `M4-G2` CPU** (`2.88 s` of `8.86 s`) — a healthy sign that distributed transaction overhead has shrunk close to the underlying ordered B+Tree lookup cost.

## Reproducing the results

All numbers, exact binary SHA-256 digests, and `pprof` tables are recorded in [`tree-db/treedb-bench/docs/benchmarks/m4-distributed-txns-scorecard.md`](https://github.com/tree-db/treedb-bench/blob/main/docs/benchmarks/m4-distributed-txns-scorecard.md). To run the exact suite:

```sh
GOWORK=off CGO_ENABLED=0 go build -trimpath -o /tmp/m4bench ./cmd/treedb_cluster_bench
/tmp/m4bench -suite=m4 -cells=M4-G2 -scale=full   -fsync=false -m4-flash-txns=100000 -m4-elle-txns=2000 -pprof-dir=/tmp/pprof-g2
/tmp/m4bench -suite=m4 -cells=M4-G2 -scale=medium -fsync=true  -m4-flash-txns=10000  -m4-elle-txns=600
/tmp/m4bench -suite=m4 -cells=M4-G3 -scale=full   -fsync=false -m4-repeats=3
/tmp/m4bench -suite=m4 -cells=M4-G3 -scale=full   -fsync=true  -m4-repeats=3 -pprof-dir=/tmp/pprof-g3
```
