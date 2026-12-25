---
title: "One-RTT distributed transactions and zero-copy S3/R2 branching"
slug: one-rtt-distributed-transactions-and-s3-branching
date: "2026-12-25T16:30:00Z"
author: "TreeDB Engineering"
summary: "How TreeDB commits cross-shard transactions in 1 RTT (42.94 ms vs 85.36 ms 2PC under 40 ms injected RTT), runs 100,000 contended qty=1 flash-sale transactions with 0 Jepsen Elle anomalies, clones 4.00 GiB across 16 ranges in 13.26 ms on a local S3 simulator, and isolates OLAP GROUP BY scans on stateless query-only workers."
tags: [distributed, transactions, storage, performance]
canonical: "https://treedb.dev/blog/one-rtt-distributed-transactions-and-s3-branching"
---

When Alice in New York and Bob in Tokyo click "Buy" on the last remaining item (`qty = 1`) at nearly the same instant, a sharded database has to coordinate an inventory row, a buyer wallet, and a seller ledger across three separate ranges without double-selling the item, leaking money, deadlocking, or doubling commit latency. Classical two-phase commit (2PC) solves atomicity by paying two sequential cross-shard consensus round-trips on every commit. On the same cluster, cloning a multi-gigabyte production database for staging usually forces a full data copy, and running analytical `GROUP BY` queries against live primaries steals CPU and garbage-collection headroom from transactional writes.

`github.com/tree-db/treedb-distributed` addresses all three bottlenecks in pure Go (`CGO_ENABLED=0`) on top of its disaggregated Raft and `SharedDB` range layer. Cross-shard transactions combine Hybrid Logical Clocks (`hlc.Clock`) on ordinary NTP with striped per-key latches, MVCC write intents, an event-driven wait queue, Wound-Wait deadlock prevention, and 1-RTT Parallel Commits backed by `PreventIntentGuard` crash recovery. On clusters configured with S3-compatible or Cloudflare R2 object storage, `PITRBranchManager` creates writable multi-range database clones in milliseconds by publishing metadata manifests over immutable content-addressed blobs, and stateless `--role=query-only` workers execute scatter-gather analytical scans directly against those snapshots without sending RPCs to OLTP primaries.

## Resolving a cross-region qty=1 flash sale in one round-trip

Trace what happens when Alice and Bob simultaneously try to buy SKU 42 (`qty = 1`, price `$100`). Three separate shards hold the affected state: Shard 0 owns `inv/sku-42`, Shard 1 owns `seller/s-1`, and Shards 2 and 3 own `wallet/a/alice` and `wallet/b/bob`. Both transactions run under `IsolationSerializable` (`SSI`) and begin with a read-for-update (`GetForUpdate`) on `inv/sku-42`.

Four layers work together to keep the commit fast and race-free:

1. **Hybrid Logical Clocks (`hlc.Clock`) on ordinary NTP:** Each node assigns monotonic timestamps that pair physical wall time (quantized to `100 ns` ticks in `ToMVCCUint64()`) with an 8-bit logical counter. Under standard OS NTP (`SystemClockSource`, `DefaultMaxOffset = 250 ms`), no specialized clock hardware is required. If a serializable reader encounters a committed MVCC version inside its uncertainty window `(ReadTS, MaxTS]`, it bumps its read timestamp and restarts so causal order never breaks across skewed clocks, while peer-offset monitoring self-fences any node whose clock drifts past safety bounds (`ErrSelfFenced`).
2. **Striped per-key latches and MVCC write intents:** On each shard, `LatchManager` hashes keys across `256` cache-line-padded stripes with a fixed ascending lock order (`stripe[0]` through `stripe[255]`, then `spanMu`). Alice acquires the point latch for `inv/sku-42`, checks `qty == 1`, and stages a provisional `WriteIntent` (`\x00sys/intent/...`) in `IntentStore`, alongside a co-located anchor `TxnRecord` (`\x00sys/txn/...`). Both system prefixes stay disjoint from user MVCC keys so range splits remain `O(1)` metadata operations.
3. **Event-driven `IntentWaitQueue` and deadlock-free Wound-Wait:** When Bob's `GetForUpdate` reaches Shard 0 and hits Alice's provisional intent on `inv/sku-42`, the shard evaluates `ShouldWound(pusherPriority, pusherID, holderPriority, holderID)` under the total order `(Priority, TxnID)`. If Alice has higher priority, Bob registers on `IntentWaitQueue` before releasing his latch and sleeps on channel notification until Alice commits or aborts, avoiding client retry storms. If Bob has higher priority, Bob wounds Alice's anchor `TxnRecord` to `ABORTED` and takes the key. Because a transaction can only wait for a higher-ranked holder, wait-for cycles and deadlocks cannot form.
4. **1-RTT Parallel Commits (`STAGING`) with `PreventIntentGuard` recovery:** Single-shard transactions take `CommitSingleRange` in one phase. For multi-shard purchases touching inventory, buyer wallet, and seller ledger, traditional 2PC stages intents in RTT 1 and then waits a second consensus RTT to mark the anchor `TxnRecord` `COMMITTED`. TreeDB collapses both phases into one parallel round-trip: `TxnCoordinator` pipelines `StageIntentBatch` to every participant shard while simultaneously writing the anchor `TxnRecord` in `STAGING` state with the full participant key list. The moment every participant acknowledges its staged intent and the anchor `STAGING` record is durable, the transaction is logically committed. Alice receives `COMMIT OK` in 1 RTT, and a bounded background worker transitions `STAGING -> COMMITTED` (`FinalizeStagingRecord`) and strips the intents (`ResolveIntentBatch`) asynchronously.

Deployments running on AWS EC2 or Linux PTP (`linuxptp`, `phc2sys`, or `chrony`) can also narrow the `250 ms` NTP uncertainty window without introducing C/C++ dependencies by opting into `--clock-source=auto`, `clockbound`, or `ptp` via the pluggable `hlc.ClockSource` interface. Both adapters stay pure Go (`CGO_ENABLED=0`), reading kernel `adjtimex(2)` (`LinuxAdjtimexSource`) or mapping the AWS ClockBound v2 shared-memory seqlock read-only (`ClockBoundSource`), dynamically shrinking `EffectiveUncertainty()` below `1 ms`, and falling back automatically to `250 ms` if hardware synchronization degrades. In microbenchmarks on an Intel Core Ultra 5 225F (Go 1.26.0, `CGO_ENABLED=0`), `LinuxAdjtimexSource.NowUnixNano` runs in `24.03–24.24 ns/op`, `ClockBoundSource.NowUnixNano` in `28.50–28.70 ns/op`, and `ClockBoundSource.NowWithBound` in `36.23–37.20 ns/op`, all with `0 B/op` and `0 allocs/op`. In simulated cross-node uncertainty testing (`2,000` reads), tightening the bound from `250 ms` NTP to `0.5 ms` PTP reduced uncertainty restarts `340×`, from `1,700 / 2,000` (`85.00%`) down to `5 / 2,000` (`0.25%`).

```text
Sequential 2-RTT 2PC:
  Coordinator === StageIntentBatch (Shard 0, 1, 2) ===>  [RTT 1: ~40 ms]
  Coordinator <== All intents staged ==================
  Coordinator === FinalizeStagingRecord (Anchor) =====>  [RTT 2: ~40 ms]
  Coordinator <== COMMITTED ===========================  Total: ~85 ms

TreeDB 1-RTT Parallel Commit (STAGING):
  Coordinator === StageIntentBatch + Anchor STAGING ==>  [RTT 1: ~40 ms]
  Coordinator <== All acks (logically COMMITTED) ======  Total: ~43 ms -> Return COMMIT OK
  Background  === Finalize COMMITTED + ResolveIntent =>  (async, off client critical path)

Coordinator Crash Mid-STAGING (RecoverStagingTxn):
  Reader/Worker -> ProbeOrPreventIntent(Shard 0, 1, 2)
    Case A (all intents present <= CommitTS): finalize STAGING -> COMMITTED (roll forward)
    Case B (any intent missing):              persist PreventIntentGuard (\x00sys/prevent/...)
                                              reject late packets (ErrIntentPrevented)
                                              finalize STAGING -> ABORTED (roll back)
```

Crash recovery is where naive parallel commits break: if Alice's coordinator crashes mid-flight after writing the anchor `STAGING` record, a recovery worker inspecting the shards might see Shard 2 missing its intent and decide to abort, only for a delayed network packet carrying Shard 2's intent to land a millisecond later and make the transaction appear committed to a second reader. `RecoverStagingTxn` closes that race with `ProbeOrPreventIntent`. When recovery queries a participant shard and finds no staged intent for `(TxnID, Key)`, the shard atomically persists a durable `PreventIntentGuard` tombstone under `\x00sys/prevent/<TxnID><UserKey>` before returning `ProbeIntentPrevented`. Any delayed `StageIntentBatch` packet arriving afterward hits that guard and fails with `ErrIntentPrevented`. Only after every participant either proves presence (rolling forward to `COMMITTED`) or fences absence with a durable guard (rolling back to `ABORTED`) does recovery finalize the anchor record. Periodic coordinator heartbeats (`DefaultTxnHeartbeatInterval = 1 s`, `DefaultTxnHeartbeatTTL = 5 s`) ensure crashed transactions do not hold intents open indefinitely, and retryable conflicts return `ErrSerializationFailure` (mapped to PostgreSQL `SQLSTATE 40001`).

## One-RTT latency, 100,000 flash-sale transactions, and Jepsen Elle

All transaction, cloning, and query-only benchmarks below ran on bare-metal Linux hardware: AMD Ryzen 7 9700X (8 cores / 16 threads), 29 GiB RAM, Samsung SSD 990 EVO 2 TB NVMe, Go 1.26.0, `CGO_ENABLED=0`, auditing `tree-db/treedb-distributed@362dec21c5ad` and `treedb.dev@417026ad`.

To verify that multi-shard parallel commits match single-shard consensus latency rather than doubling it, the latency harness wraps three live `treedb.DB`, `mvcc.Store`, and `IntentStore` shards (`fsync=true`, `c=16`, 3-run median) behind a latency-injecting shard RPC wrapper that adds `40.0 ms` of synthetic inter-shard consensus RTT on every shard round-trip. Measuring against injected RTT isolates protocol round-trip count without WAN jitter:

- **1-shard 1-phase fast path (`CommitSingleRange`, `128` samples):** `42.69 ms` p50 and `44.96 ms` p99 (`1.000×` baseline).
- **3-shard 1-RTT Parallel Commit (`STAGING`, `128` samples):** `42.94 ms` p50 and `46.51 ms` p99 (`1.006×` of 1-shard p50), with `128 / 128 / 128` fast-path, parallel-commit, and async-resolution counters matched.
- **3-shard sequential 2-RTT 2PC comparator (`64` samples):** `85.36 ms` p50 and `100.57 ms` p99 (`1.999×` of 1-shard p50), running `StageIntentBatch` followed by synchronous `FinalizeStagingRecord`.
- **End-to-end verification:** `384 / 384` committed keys read back accurately, PGWire and NativeWire multi-shard gateway smoke checks passed, and `0` errors occurred.

To stress conflict resolution and accounting invariants under severe hot-key contention, the flash-sale suite runs concurrent `IsolationSerializable` purchases across four shards (`inv/sku-*` via `GetForUpdate`, `wallet/{a,b}/u-*`, and `seller/s-*`), triggering transactional restocks (`0 -> 1`) whenever an SKU sells out. After draining `TxnCoordinator.Close()`, an independent audit scans authoritative MVCC storage directly to verify inventory counts and monetary conservation:

- **100,000 contended `qty=1` transactions (`c=64`, `fsync=false`, `16` SKUs, `256` wallets):** Completed at **`70,081.6 ops/s`** (`0.09 ms` p50, `1.91 ms` p99), recording `26,971` sold, `26,960` restocked, `37,005` out-of-stock rejections, and `43,133` retryable conflict aborts, with **`0` double-sells, `0` balance leaks, `0` deadlocks**, and `0` fatal errors. Live `mutex.pprof` profiling confirmed `IntentWaitQueue` accounted for `< 0.5%` of total mutex wait (`4.67 ms` in `FinalizeStagingTxnRecord` plus `0.69 ms` in `PushTxnRecord` out of `83.70 s` total across 64 concurrent writers hammering 16 hot SKUs).
- **10,000 durable NVMe `qty=1` transactions (`c=32`, `fsync=true`, `12` SKUs, `128` wallets):** Completed at **`493.9 ops/s`** (`11.69 ms` p50, `171.29 ms` p99), recording `2,880` sold, `2,873` restocked, `4,224` out-of-stock rejections, and `3,842` conflict aborts, again with **`0` double-sells, `0` balance leaks, and `0` deadlocks**.
- **Jepsen `Elle` verification under live faults:** Running `2,000` combined `rw-register` and `list-append` transactions alongside `8` fault injections (`2` live mid-flight range splits, `+40 ms` HLC clock skew, leader transfer, and transient shard faults) committed `861` transactions (`353` of `600` in the `fsync=true` run with `8` fault injections and `2` splits) and exported a validated **`3,910`-line** Jepsen `Elle` EDN history. Checking that history for strict serializability reported **`0` anomalies** across `G0`, `G1a`, `G1b`, `G1c`, `G-single`, `G2`, and `strict-1SR`.

## Choosing between SERIALIZABLE and SNAPSHOT ISOLATION

`IsolationSerializable` (`SSI`) is the default because financial ledgers and inventory checks cannot tolerate write-skew (`G2`). When a concurrent reader on another shard advances `ReadTSCache` above a transaction's original `ReadTS`, the writing shard returns a `CommitTSBumpedError`. Under `SSI`, `TxnCoordinator` must then send `RefreshReadSpans` RPCs to every shard the transaction previously read, checking the interval `(ReadTS, CommitTS]` to prove no concurrent write invalidated those reads before staging intents.

Many read-heavy transactions do not need `G2` protection: dashboards, catalog enrichment jobs, and append-only workflows only require a consistent point-in-time snapshot without dirty reads, dirty writes, lost updates, or fractured reads. Selecting `IsolationSnapshot` (`SI`) pins reads to `ReadTS` and skips `RefreshReadSpans` completely even when `CommitTS` advances.

We measured matched `8`-read plus `2`-write transactions spanning four shards at `2.0 ms` injected intra-AZ RPC RTT (`c=32`, `6 s` per arm, 3-run median) while `8` background point readers per shard pushed `ReadTSCache` forward alongside disjoint `1 ms`-paced catalog updaters:

- **Buffered WAL (`fsync=false`):** `SI` executed **`0` `RefreshReadSpans` RPCs** (versus **`50,999`** under `SSI`), cut retryable aborts from `2,876` to `35`, lifted throughput **`2.25×`** (`621.7` to **`1,398.9 ops/s`**), and lowered tail latency from `41.07 ms` p99 to **`25.20 ms`** (`p50: 29.48 -> 22.41 ms`).
- **Durable NVMe (`fsync=true`):** `SI` still sent **`0` refresh RPCs** (versus `8,583` under `SSI`, with `72` vs `237` aborts), but throughput improved only **`1.05×`** (`795.8` to `838.8 ops/s`, `p50: 36.58 -> 35.91 ms`, `p99: 63.73 -> 64.85 ms`).

Live `mutex.pprof` profiles immediately explained why `fsync=true` did not reproduce the `2.25×` unlock. In the durable path, `IntentStore` currently holds its per-key `LatchGuard` stripe across unbatched per-call `mvcc.CommitDurable` (`fdatasync`), accumulating **`1,214.80 s`** of mutex delay (**`98.05%`** inside `LatchGuard.Release`). That synchronous disk-flush serialization drowned out the `2 ms` RPC savings from skipping `RefreshReadSpans`. Profiling the same workload also surfaced a second lock convoy when background readers used range scans (`AcquireSpan`), which drained all 256 latch stripes (`638.46 s` mutex wait under `fsync=false`) and triggered `30.69 GB` of eager `RecoverStagingTxn` churn on freshly staged intents; switching background pushers to point reads (`AcquirePoint`) cut `fsync=false` mutex wait **`291×`** (`638.46 s -> 2.19 s`).

## Zero-copy CLONE DATABASE and multi-root garbage collection

Because TreeDB publishes range snapshots as immutable, content-addressed blobs under `<prefix>/objects/<sha256>`, branching a database does not require copying a single data page.

`controlplane.PITRBranchManager.CloneDatabaseZeroCopy` creates an independent writable database clone (at either the latest snapshot or a historical `AsOfHLC`) in three steps:

1. **Pin source snapshot roots in memory:** Under its catalog lock, `PITRBranchManager` resolves the target manifest for every range in the source database and pins those `SnapshotID` entries so concurrent garbage collection cannot reclaim any referenced blob while cloning is in flight.
2. **Publish clone manifests in parallel:** Bounded worker goroutines write one JSON manifest per range via `PutIfAbsent` pointing to the exact same immutable `<prefix>/objects/<sha256>` data blobs, without locking live source `PartitionHost` instances or duplicating data blocks.
3. **Collect unreferenced objects across all live roots (`MultiRootGC`):** When cleaning up expired snapshots or deleted branches, `MultiRootGC` enters an exclusive GC barrier, computes the union of all objects referenced by every live source branch, every live clone branch, the active `PITRRetention` window, and `KeepRecentSnapshots` (default `2`), and sweeps only unreferenced `<prefix>/objects/<sha256>` blobs and expired `<prefix>/snapshots/<snapID>/...` archives. Keys under `<prefix>/wal/...` are explicitly skipped so cold object-store WAL segments are never deleted.

```text
  Branch "prod" (16 range manifests)        Branch "staging-clone" (16 range manifests)
            |                                         |
            +--------------------+--------------------+
                                 |
                                 v
                  Immutable <prefix>/objects/<sha256>
                   (4.00 GiB shared · 0 B duplicated)
                                 |
      New writes on either branch append fresh <sha256> blobs + new manifests
      MultiRootGC unions all live branch roots + PITR window; never touches <prefix>/wal/...
```

To measure zero-copy cloning under reproducible latencies, we staged `4.00 GiB` (`4,098.67 MiB`) across `16` ranges against `S3Sim`, a local in-memory TCP HTTP/1.1 object-store simulator configured with `4.0 ms` PUT and `2.0 ms` GET latency. Because `S3Sim` runs locally in memory rather than over live AWS S3 or Cloudflare R2 WAN endpoints, these timings isolate TreeDB's metadata and manifest-publication path under fixed `4 ms / 2 ms` request RTTs rather than cloud-provider throughput variance:

- **Clone wall latency:** **`13.26 ms`** (`0.013 s`) to clone all `16` ranges covering `4,098.67 MiB`.
- **Data-blob duplication:** **`0` data-blob PUTs** and **`0 B`** of data copied (`16` manifest PUTs totaling `27,568 B` of JSON metadata).
- **Branch isolation and `MultiRootGC` safety:** Writing distinct keys to both the source and cloned databases verified complete read/write isolation with zero cross-contamination, and `MultiRootGC` swept `1` injected orphan blob while leaving `<prefix>/wal/...` intact.

## Isolating OLAP scans with stateless query-only workers

Analytical queries routinely destabilize OLTP clusters when they scan millions of rows inside the same process and page cache that serves transactional writes. Starting a node with `--role=query-only` initializes `node.QueryOnlyHostManager` instead of a write-capable Raft participant:

- **Zero Raft or OLTP primary traffic:** A query-only worker joins zero Raft quorums, casts zero Raft votes, writes zero local WAL bytes, and mounts published range snapshots lazily off object storage via `objstore.OpenHybridSnapshot` backed by `NodeColdCache`, refreshing manifests according to `MaxStaleness`.
- **Fail-closed write rejection:** Any write routed to a query-only worker fails immediately with `node.ErrQueryOnlyReadOnly` (wrapped in `WriteRedirectError` with primary route hints when a `RangeCache` is attached).
- **Scatter-gather pushdown (`distexec`):** `ScannerPushdownExecutor` executes pushed-down `WHERE`, `GROUP BY`, `COUNT`, `SUM`, `AVG`, and `ORDER BY` operators across ranges directly from object-store snapshots and merges partial aggregates.
- **Standalone daemon vs embedded `RangeCache` boundary:** In the current revision, standalone `treedb-node -role=query-only` leaves `ColdCacheConfig.DiskDir` unset (RAM-only block cache), disables wire protocol listeners (`-native-addr`, `-pg-addr`, `-mongo-addr`), and initializes `QueryOnlyHostManager` without a `RangeCache` (forwarding HTTP `POST /v1/kv/read` through the Control Plane). Direct multi-range `ExecutePlan` scatter-gather scans as benchmarked below run in the embedded Go `QueryOnlyHostManager` layer with an attached `RangeCache`.

We tested OLAP-to-OLTP isolation on the Ryzen 7 9700X NVMe host by running a live 3-node OLTP Safekeeper Raft cluster (`GroupWALStore`, `fsync=true`, `TCPTransport`, `c=8` writers) across three alternating baseline-versus-concurrent A/B pairs (3-run median) while a separate OS-isolated `--role=query-only` worker subprocess (`c=2`) continuously scanned `4` ranges off local `S3Sim` (`4 ms` PUT / `2 ms` GET) executing `WHERE region='us-east' GROUP BY category COUNT/SUM/AVG ORDER BY category`:

- **OLTP write latency impact (OS-isolated subprocess):** Baseline OLTP write latency measured **`5.04 ms` p50 / `9.85 ms` p99**; during continuous concurrent OLAP scans it measured **`5.09 ms` p50 / `8.42 ms` p99** (**`-14.58%` p99 delta**).
- **OLAP work and isolation counters:** The worker completed **`9,742` verified `GROUP BY` queries** (**`9,745,250` rows scanned**) with **`0` OLTP primary RPCs, `0` Raft votes, `0` WAL bytes written**, and verified `ErrQueryOnlyReadOnly` write rejection.
- **Co-located single-process diagnostic and `distexec` CPU/allocation profile:** Running the same OLAP worker inside the OLTP primary's Go process (`9,352` queries, `9,353,000` rows, `0 / 0 / 0` RPCs, votes, and WAL bytes) shifted OLTP p99 by `+11.91%` (`5.16 / 8.11 ms` baseline to `5.00 / 9.08 ms`). Total mutex delay stayed tiny (`896.26 ms` across `20.50 s`) with zero `QueryOnlyHostManager` frames on OLTP locks. Instead, CPU and allocation profiles pointed directly to `encoding/json.Unmarshal` inside `distexec.(*ScannerPushdownExecutor).ExecuteRange`, which consumed **`36.57 s` (`64.66%` of `ExecuteRange` CPU)** and **`18.07 GB` (`62.61%` of `28.85 GB` total `alloc_space`)** decoding every scanned row into `map[string]any` (plus `3.82 s` and `1.36 GB` in `buildGroupKey`). Isolating the worker in its own OS process eliminated that shared Go heap GC interference immediately.

## Current limits and next optimizations

Profiling every benchmark end-to-end surfaced four concrete engineering gaps that guide the next optimization pass:

- **Decouple `IntentStore` `LatchGuard` from unbatched `fdatasync`:** Holding per-key latch stripes across synchronous `mvcc.CommitDurable` calls caused `1,214.80 s` of mutex wait (`98.05%` in `LatchGuard.Release`) and compressed the `SI` vs `SSI` `fsync=true` gain to `1.05×` (versus `2.25×` under `fsync=false`). Group-committing or moving durable WAL flushes outside stripe latches, keeping read-only span latches from draining all 256 point stripes, and adding a short grace window before eager `RecoverStagingTxn` probes freshly staged intents will bring the durable `SI` path in line with the buffered path.
- **Zero-allocation selective field extraction in `distexec`:** Replacing full-row `encoding/json.Unmarshal` (`64.66%` of `ExecuteRange` CPU and `18.07 GB` of heap allocations) with selective extraction of only the columns referenced by `WHERE`, `GROUP BY`, and aggregates, paired with a single-column string fast path in `buildGroupKey`, is the highest-leverage speedup for analytical scans.
- **Coordinator allocation pooling on contended writes:** In the `100,000`-txn flash-sale profile (`8.66 GB` cumulative `alloc_space`), `CoordinatorTx.commitMultiRangeParallel` accounted for `893.5 MB` (`10.3%`) and `GetForUpdate` for `549.4 MB` (`6.3%`). Pooling per-commit shard-routing maps and eliminating redundant key/value clones will reduce GC pressure under hot-key contention.
- **Standalone `query-only` `RangeCache` wiring and live cloud endpoints:** Wiring `RangeCache` and optional NVMe `ColdCacheConfig.DiskDir` into standalone `treedb-node -role=query-only` will expose direct multi-range SQL scans outside the embedded Go API. Re-running the `4.00 GiB` zero-copy clone and query-only suites against live AWS S3 and Cloudflare R2 buckets will add real cloud-endpoint WAN measurements alongside the local `S3Sim` baseline.

## Related notes

Distributed transactions sit directly on top of the disaggregated WAL-only Raft quorum and `SafeTime` follower reads described in [sub-millisecond follower reads and fast leadership handoff in pure-Go disaggregated Raft](/blog/sub-millisecond-follower-reads-pure-go-raft), and the `SharedDB` range engine and zero-copy B+Tree splits covered in [zero-copy B+Tree range splits and off-leader rebalancing with Cloudflare R2 and S3](/blog/zero-copy-btree-range-splits-and-r2-seeding). Visit [Distributed TreeDB](/distributed) for deployment modes, verified cluster controls, and a local three-node quickstart.
