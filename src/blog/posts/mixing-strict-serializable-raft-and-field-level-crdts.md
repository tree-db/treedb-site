---
title: "Mixing strict serializable Raft and field-level CRDTs in one database"
slug: mixing-strict-serializable-raft-and-field-level-crdts
date: "2026-12-25T19:00:00Z"
author: "TreeDB Engineering"
summary: "How TreeDB keeps strict serializable Raft for financial and inventory invariants while offering opt-in field-level CRDT tables (0.124–0.160 ms p99 local commits at 150 ms emulated WAN RTT, 478,126/s relaxed and 69,939/s durable inbound merges, 1,000/1,000 split-brain convergence, and 96.84% sparse Range Merkle bandwidth savings) in one pure-Go engine."
tags: [distributed, crdt, consistency, multi-region]
canonical: "https://treedb.dev/blog/mixing-strict-serializable-raft-and-field-level-crdts"
---

Most global applications run two fundamentally incompatible workloads inside the same product. Checkout inventory (`qty = 1`), wallet ledgers, and unique account usernames cannot tolerate concurrent conflicting writes in separate continents: two buyers claiming the last ticket or spending the same balance require cross-region Raft consensus and serializable transactions, and paying a `150 ms` trans-Pacific round-trip is the physical price of enforcing that invariant. Collaborative user profiles, multi-device preferences, feature tag sets, and click or impression counters sit at the opposite end of the spectrum. Making a user in Tokyo wait `150 ms` for a quorum in Virginia just to toggle dark mode or increment a view counter adds pure speed-of-light latency without protecting any relational invariant.

Forcing both workloads onto one consistency model leaves teams with two bad options. Running everything under cross-region Raft punishes hot shared state with `150+ ms` write tails and blocks writes in minority regions during a transoceanic cable cut. Splitting the stack into a separate SQL database plus an external eventually consistent store duplicates operations, backups, and client routing, while whole-row Last-Write-Wins (LWW) replication silently clobbers concurrent updates to unrelated columns on the same record.

`github.com/tree-db/treedb-distributed` lets both models coexist per table inside one pure-Go (`CGO_ENABLED=0`) storage architecture. Tables default to Raft-replicated MVCC transactions (`SERIALIZABLE` or `SNAPSHOT ISOLATION`), while individual tables or document collections can opt into asynchronous multi-region active-active replication backed by join-semilattice Conflict-Free Replicated Data Types (`crdt/`) and loop-free cross-region shipping with 256-bucket SipHash-2-4-128 Range Merkle anti-entropy (`asyncmm/`).

Consistency guarantees never blur across that boundary. Opt-in asynchronous active-active tables provide eventual bit-identical convergence with zero cross-region write coordination; they do not provide linearizable ACID or `SERIALIZABLE` isolation. The same-key latency benchmark below compares both consistency models side by side over an emulated `150 ms` WAN, while the inbound merge, multi-seed split-brain, and Range Merkle heal benchmarks run in-process without WAN transport delay. All measurements ran on a single bare-metal Linux server (AMD Ryzen 7 9700X, 8 cores / 16 threads, 29 GiB RAM, Samsung SSD 990 EVO 2 TB NVMe, Go 1.26.0, `CGO_ENABLED=0`), auditing `tree-db/treedb-distributed@362dec21c5ad` (with package APIs, property tests, and CLI flags verified at `a7e049c1`), `treedb.dev@417026ad`, and `tree-db/treedb-bench@e9a90ccf`. Every latency and throughput figure is a 5-run median, and diagnostic `cpu.pprof`, `alloc_space.pprof`, `mutex.pprof`, and `block.pprof` profiles were captured in a separate unmixed pass. For the same-key active-active comparison, inter-region RTT (`us-east <-> eu-central <-> ap-northeast = 150 ms`, `75 ms` one-way delay, `0 ms` intra-region loopback) is emulated on one host, and under `fsync=true` all three simulated regions contend on the same consumer NVMe drive.

## Separating ACID invariants from eventual CRDT tables

In a single TreeDB cluster, tables default to Raft consensus with `SERIALIZABLE` or `SNAPSHOT ISOLATION` semantics, including geo-pinned ranges and 1-RTT Parallel Commit cross-shard transactions. Opting a specific table into asynchronous active-active replication requires an explicit `CONFLICT POLICY` clause parsed by `gateway.ParseAsyncConflictPolicyDDL` and persisted into `_meta` via compare-and-swap through `gateway.ApplyAsyncConflictPolicyDDL` (with an equivalent `gateway.ApplyCollectionConflictPolicy` entry point for MongoDB and NativeWire collections):

```sql
-- Default path: stays on Raft-backed SERIALIZABLE / SNAPSHOT ISOLATION
CREATE TABLE wallets (
  account_id TEXT PRIMARY KEY,
  balance    BIGINT NOT NULL CHECK (balance >= 0)
);

-- Opt-in path: zero-coordination local commits with field-level + CRDT merge
CREATE TABLE user_profiles (
  user_id      TEXT PRIMARY KEY,
  display_name TEXT,
  theme        TEXT,
  clicks       BIGINT,
  tags         TEXT
);

ALTER TABLE user_profiles
  SET LOCALITY ASYNC ACTIVE_ACTIVE CONFLICT POLICY (CRDT);
```

Three conflict policies are supported (`asyncmm.ConflictPolicy`): `LWW_ROW` (whole-row HLC Last-Write-Wins), `LWW_FIELD` (per-column HLC Last-Write-Wins), and `CRDT` (composite rows combining `FieldLWWEnvelope` columns with named `PNCounter` and `ORSet` columns).

Because asynchronous active-active tables commit locally before remote peers see the write, the database cannot enforce multi-row or cross-region relational invariants at commit time. Callers supply `*gateway.TableSchemaConstraints` explicitly when invoking `ApplyAsyncConflictPolicyDDL` or `ApplyCollectionConflictPolicy` (passing a `nil` schema skips guardrail checks). For SQL tables, `gateway.ExtractTableConstraintsFromCreateSQL` lexes inline `CREATE TABLE` bodies (stripping SQL comments and string literals so benign column names like `unique_token` or `check_in_at` do not trigger false positives; standalone `CREATE UNIQUE INDEX` statements are added by the caller on `TableSchemaConstraints.UniqueSecondaryIndexes`), and `gateway.ValidateAsyncConflictPolicyGuardrails` fails closed with `gateway.ErrConflictPolicyGuardrail` if the table declares any of three constraint classes:

- **`FOREIGN KEY` / `REFERENCES` constraints:** A child row committed locally in `ap-northeast` could reference a parent row deleted concurrently in `us-east`.
- **Secondary `UNIQUE` indexes:** Two regions accepting the same email address or username concurrently cannot both uphold uniqueness without synchronous coordination (`PRIMARY KEY` uniqueness on the CRDT key itself remains allowed).
- **`CHECK` constraints:** Multi-column or state-dependent invariants such as `CHECK (balance >= 0)` can hold locally in two regions yet violate the constraint once concurrent updates merge.

Operators who consciously accept eventual convergence over a constrained schema must append `FORCE` (or `WITH FORCE`) to the DDL statement. That override is persisted as `Forced: true` on `gateway.AsyncConflictPolicy` in `_meta` so schema audits can distinguish clean CRDT tables from overridden ones.

**Current runtime boundary:** The `crdt/` data types, `asyncmm/` shipper and Range Merkle engine, and `gateway` SQL DDL and collection policy APIs are implemented and tested as pure-Go packages. `gateway.ApplyAsyncConflictPolicyDDL` and `gateway.ApplyCollectionConflictPolicy` persist policy metadata into `_meta` only; callers wire `asyncmm.PeerReplicationShipper`, WAN transport, and local storage commit integration separately. The standalone `treedb-node` binary does not yet expose CLI flags for configuring async active-active CRDT replication.

## Join-semilattice CRDTs and field-level merges without row clobbering

Whole-row Last-Write-Wins (`WholeRowLWW`) is simple to build, but it breaks down as soon as two regions touch different columns of the same record during the same `150 ms` WAN window. Suppose a user updates `display_name` from a laptop connected to `us-east` while their phone connected to `ap-northeast` switches `theme` to `"dark"`. Under whole-row LWW, whichever mutation carries the higher hybrid logical clock (HLC) timestamp wins the entire row and erases the other region's change.

Package `crdt` eliminates whole-row clobbering by making every stored value a canonical join-semilattice element whose binary merge operation `merge(a, b)` satisfies three algebraic laws:

1. **Commutativity:** `merge(a, b) == merge(b, a)`, so arrival order between regions never changes the final bytes.
2. **Associativity:** `merge(merge(a, b), c) == merge(a, merge(b, c))`, so grouping mutations into different batches produces the same state.
3. **Idempotence:** `merge(a, a) == a`, so retransmitting a batch after a dropped ACK or replaying a bucket during anti-entropy is always safe.

```text
  Whole-row LWW (clobbers disjoint updates)
  us-east      [t=100] {display_name: "Ada", theme: "light"} --+
                                                               +--> winner t=101:
  ap-northeast [t=101] {display_name: "Old", theme: "dark"}  --+    display_name="Old" LOST

  CompositeCRDT (field-level LWW + PN-Counter + OR-Set)
  us-east      field display_name="Ada"@100 | clicks +1 (us) | tags +{"beta"} --+
                                                                                +--> bit-identical
  ap-northeast field theme="dark"@101       | clicks +1 (ap) | tags +{"vip"}  --+    converged row:
                                                                                     display_name="Ada"
                                                                                     theme="dark"
                                                                                     clicks=2
                                                                                     tags={"beta","vip"}
```

Every merge rule in `crdt/` and `asyncmm.CompositeCRDT` builds on a total-order causal version tuple `OriginStamp{Timestamp: hlc.Timestamp, RegionID, NodeID}` ordered by `(WallTime, Logical, RegionID, NodeID)`, with the zero `OriginStamp{}` as the unique lattice bottom element:

- **Field-level HLC-LWW (`FieldLWWEnvelope`):** Each column is stored as a sorted `FieldEntry{Name, Stamp, Deleted, Value}` carrying format-agnostic value bytes (JSON, BSON, row schema, or raw bytes). Merging two envelopes compares each field independently by `OriginStamp` (breaking exact timestamp ties by tombstone over live value, then lexicographic payload bytes). Two separate row timestamps, `RowAliveStamp` and `RowDeleteStamp`, track row liveness across field deletes and row deletes so deleting a single column never resurrects a deleted row.
- **Positive-Negative Counter (`PNCounter`):** Instead of storing one shared integer that overwrites on conflict, `PNCounter` maintains canonically sorted per-origin `PNCounterSlot{RegionID, NodeID, Pos, Neg}` entries updated with saturating `uint64` arithmetic. `MergePNCounter` takes pairwise `max(Pos)` and `max(Neg)` per `(RegionID, NodeID)` slot, and `Value()` returns `sum(Pos) - sum(Neg)`. Concurrent increments in three regions never overwrite one another.
- **Add-Wins Observed-Remove Set (`ORSet`):** Every `Add(elem, tag)` binds an element to a unique causal `OriginStamp` tag. `Remove(elem, removeTS)` moves only the add-tags currently observed by that replica into `Removed` as `ORSetTombstone{Tag, RemovedAt}`. If `us-east` removes `"beta"` while `ap-northeast` concurrently adds `"beta"` with a fresh tag, the unseen add-tag survives `MergeORSet` so concurrent adds win cleanly.
- **Composite key state (`asyncmm.CompositeCRDT`):** Combines `Fields crdt.FieldLWWEnvelope`, `Counters map[string]crdt.PNCounter`, and `Sets map[string]crdt.ORSet` under one primary key and merges all three maps through `MergeCompositeCRDT`.
- **Safe watermark tombstone compaction (`CompactMetadata`):** Unbounded tombstones grow metadata forever, while naive deletion of tombstones resurrects stale entries when a lagging replica reconnects. `FieldLWWEnvelope.CompactMetadata(safeGlobalHLC)` prunes field tombstones and `RowDeleteStamp` older than `safeGlobalHLC` while preserving `RowAliveStamp`, keeping row liveness aligned across replicas compacting asynchronously. `ORSet.CompactMetadata(safeGlobalHLC)` prunes an `ORSetTombstone` only when both `RemovedAt` and `Tag.Timestamp` are older than `safeGlobalHLC`, preventing zombie resurrection of a long-lived element removed after the safe watermark.

In `crdt/crdt_property_dst_test.go`, `TestDST_CRDTSemilatticeLaws_10000Permutations` tests these laws across `100` simulation seeds and `100` randomized mutation DAGs per seed (`10,000` total permutations), delivering deltas in independent random orders with duplicates across `5` simulated replicas and asserting byte-for-byte identical canonical encodings for `WholeRowLWW`, `FieldLWWEnvelope`, `PNCounter`, and `ORSet`, including exact-stamp ties, row resurrection after delete, concurrent OR-Set add-wins, and tombstone compaction.

## Loop-free cross-region shipping and 256-bucket Range Merkle repair

With algebraic merges handling conflicts, the replication layer in `asyncmm.PeerReplicationShipper` only needs to move canonical mutations across regions without creating broadcast storms and heal partitions even after local WAL segments age out.

Local foreground writes begin with the caller stamping the CRDT payload with `crdt.OriginStamp`, encoding it, and passing those canonical bytes into `ApplyLocalWrite`. The shipper invokes its optional `CommitHook` (required when persisting durably to local storage such as `*treedb.DB`), merges the bytes against the local key state, stamps the outbound `Mutation` envelope with `OriginRegion: localRegion` and an HLC timestamp, appends it to the local outbound WAL, and wakes background peer shippers (`shipLoop`) to flush over the `ClassBulk` WAN lane. Local writes never wait on remote peers.

Inbound batches arrive at `ApplyRemoteMergeBatch`, which enforces loop-freedom through two invariants:

1. **Origin filtering:** Any batch whose `OriginRegion` matches `localRegion`, or any individual mutation whose `OriginRegion` matches `localRegion`, is discarded immediately and counted under `echoesSuppressedTotal`.
2. **No outbound re-logging:** Valid remote mutations advance the local HLC via `s.clock.Update(mut.HLC)`, merge into local state via `MergeEncoded`, and commit locally, but they are never appended to the local outbound replication WAL. Because a three-region mesh ships directly peer-to-peer and never re-emits remote mutations, echo loops are structurally impossible (`0` echo loops across all benchmarks and split-brain runs).

Normal WAN streaming handles routine network jitter and short outages, but a multi-hour transoceanic cable cut can outlive WAL retention. When `PruneLocalWAL` or `TruncateAllLocalWAL` drops entries older than a peer's `lastAckedSeq + 1`, `ShipOnce` (driven by `shipLoop`) detects `nextSeq < s.wal[0].Seq` and sets the peer's `WALGapDetected` flag so the caller or repair scheduler can invoke `DiffAndRepairBuckets` explicitly against the `RangeMerkleTree`.

```text
  us-east (50k local writes)            eu-central (50k local writes)
         |                                           |
         +-- [WAN partition + TruncateAllLocalWAL] --+
         |         ShipOnce detects WAL gap          |
         v                                           v
  RangeMerkleTree (Root -> 16 Branches -> 256 SipHash-2-4-128 Buckets)
         |                                           |
         +---- 1. Compare MerkleDigest (Root) -------+  (0.023 ms in-process diff)
         +---- 2. Descend only mismatched branches --+  (8/256 buckets on sparse diff)
         +---- 3. Bidirectional BucketEntries -------+  (paced by BulkPacer)
         +---- 4. ApplyMerkleRepairEntries ----------+  (0 outbound WAL echoes)
         v                                           v
              Bit-identical SHA-256 across both regions
```

`RangeMerkleTree` (`asyncmm/merkle_repair.go`) maintains a three-level hierarchy (`root -> 16 branches -> 256 leaf buckets`, `16` buckets per branch) using pure-Go SipHash-2-4-128 (`hashEntry128`, `BucketForKey`). Each leaf bucket stores a 128-bit additive checksum (`add128` / `sub128`) and an entry count rather than an order-dependent rolling hash. That makes every key update `O(1)`: on write or merge, the tree subtracts the previous `(key, oldVal)` hash from its bucket, adds the new `(key, newVal)` hash, and recomputes only `1` of the `16` branch hashes plus the root.

During anti-entropy, `DiffAndRepairBuckets` compares `Root` and `TotalKeys` first. If two regions already agree, the round finishes immediately with `InSyncBefore: true` and `0` bytes of key data transferred. When roots differ, `DiffMerkleDigests` descends only into mismatched branches to collect `divergedBuckets`, fetches `BucketEntries(divBuckets)` from both sides paced by `BulkPacer`, and merges them bidirectionally through `ApplyMerkleRepairEntries` without writing to either region's outbound WAL.

## Bare-metal latency, merge throughput, and split-brain benchmarks

We evaluated the full async active-active pipeline in `tree-db/treedb-bench@e9a90ccf` across four workloads on the single bare-metal Linux server (`AMD Ryzen 7 9700X, 8 cores / 16 threads, 29 GiB RAM, Samsung SSD 990 EVO 2 TB NVMe`). All results below are 5-run medians.

### Same-key local commits across three 150 ms-RTT regions vs serializable Raft

Three regions (`us-east`, `eu-central`, `ap-northeast`) ran concurrently over the emulated `150 ms` WAN mesh, committing `2,000` writes per region (`6,000` total) combining `LWW_FIELD`, `PN-Counter`, and `OR-Set` mutations on shared hot keys alongside a live three-region `150 ms`-RTT serializable Raft comparator (`12` serialized writes paying `1` WAN RTT):

- **WAL-on relaxed local commits (`fsync=false`, `treedb.ProfileCommandWALRelaxed`):** All three regions committed locally in **`0.026 ms` p50** and **`0.124–0.160 ms` p99** (`us-east`: `0.026 / 0.135 ms` at `32,781.2 ops/s`; `eu-central`: `0.026 / 0.124 ms` at `33,179.7 ops/s`; `ap-northeast`: `0.026 / 0.160 ms` at `32,667.5 ops/s`; `98.6k ops/s` aggregate, `0` WAN hops). The worst-region `0.160 ms` p99 is **`987.8×` lower** than the live `155.89 ms` p50 / **`157.81 ms` p99** serializable Raft comparator over the same `150 ms` WAN.
- **Durable per-op fsync local commits (`fsync=true`, `treedb.ProfileCommandWALDurable`, 1 shared NVMe):** With all three co-located regions calling `fdatasync(2)` simultaneously against one consumer NVMe drive, local same-key commits measured **`1.257–1.260 ms` p50** and **`3.415–3.646 ms` p99** (`us-east`: `1.260 / 3.461 ms`, `725.4 ops/s`; `eu-central`: `1.257 / 3.646 ms`, `724.7 ops/s`; `ap-northeast`: `1.259 / 3.415 ms`, `725.8 ops/s`; `2.18k ops/s` aggregate, `0` WAN hops). Even under artificial single-SSD three-region contention, max p99 stayed **`42.5×` lower** than the `fsync=true` serializable Raft comparator (`154.17 ms` p50 / **`154.86 ms` p99**).
- **Post-drain convergence and guardrail verification:** After asynchronous WAN drain (`2,586.7 ms` under `fsync=false`; `230.4 ms` under `fsync=true`), all three regions produced **100% bit-identical full-keyspace SHA-256 digests** across both `asyncmm.SnapshotState()` and on-disk `*treedb.DB` iterators, conserved **`3,000 / 3,000`** `PN-Counter` clicks on the hottest shared key, preserved every disjoint `LWW_FIELD` and `OR-Set` update, recorded **`0` echo loops**, matched Merkle roots across all three nodes, and verified fail-closed `gateway.ErrConflictPolicyGuardrail` rejection on `REFERENCES`, `UNIQUE`, and `CHECK`.

### Inbound remote CRDT merge throughput into on-disk TreeDB

To measure how fast a single region absorbs inbound remote replication streams while resolving real multi-region conflicts and persisting merged state to disk, we fed `250,000` remote-region mutations (`50% LWW_FIELD`, `25% PN-Counter`, `25% OR-Set`) across `32,768` keys in `512`-mutation batches, triggering `217,734` real multi-region conflicts:

- **WAL-on relaxed (`fsync=false`, `treedb.ProfileCommandWALRelaxed`):** **`478,126.0 merged mutations/s`** (`522.87 ms` elapsed, `1.141 ms` p50 / `2.530 ms` p99 per 512-mutation batch, `0` outbound WAL echoes, `100%` on-disk `*treedb.DB` SHA-256 parity).
- **Full durable fsync (`fsync=true`, `treedb.ProfileCommandWALDurable`, `wb.WriteSync()` per 512-mutation batch):** **`69,939.4 merged mutations/s`** (`3,574.52 ms` elapsed, `10.281 ms` p50 / `14.429 ms` p99 per batch, `0` outbound WAL echoes, `100%` on-disk `*treedb.DB` SHA-256 parity). Batch-coalescing `512` merged mutations per `WriteSync()` amortizes single-NVMe sync overhead cleanly.

### 1,000-seed split-brain convergence and 250,000-key Range Merkle heal

Finally, we ran a multi-seed partition soak alongside three in-process `DiffAndRepairBuckets` scales on two local shippers (excluding WAN transport latency) over a `250,000`-key `LWW_FIELD` range between `us-east` and `eu-central`:

- **1,000-seed three-region split-brain soak:** Across `1,000` seeds and `84,000` total operations with asymmetric and full partitions, `TruncateAllLocalWAL` injecting **`6,000` WAL gaps**, **`3,495` reordered batches**, and **`7,554` duplicate deliveries**, **`1,000 / 1,000` (`100%`)** of seeds converged to bit-identical SHA-256 across all three regions in **`124.2–125.1 ms`** (`125.1 ms` `fsync=false`, `124.2 ms` `fsync=true`), with **`0` diverged seeds**, **`0` echo loops**, and `100%` exact `PN-Counter` conservation.
- **In-sync Range Merkle diff (`250,000` keys, in-process):** Comparing root digests in-process via `DiffAndRepairBuckets` between already-converged `us-east` and `eu-central` shippers finished in **`0.023–0.024 ms`** with `0` keys transferred (excluding WAN RTT).
- **Sparse partition heal (`64` diverged ops across `8 / 256` buckets, in-process):** In-process `DiffAndRepairBuckets` repair completed in **`39.08–39.61 ms`** (excluding WAN RTT), exchanging **`2,370.19 KiB`** versus **`73.22 MiB`** for a full keyspace scan, a **`96.84%` bandwidth reduction** with bit-identical post-heal state.
- **Heavy WAL-truncated partition heal (`100,000` diverged mutations, in-process):** With `50,000` local mutations in `us-east` and `50,000` in `eu-central` across all `256 / 256` buckets after WAL truncation, in-process bidirectional `DiffAndRepairBuckets` repair reconciled the entire range in **`552.07–559.18 ms`** (excluding WAN RTT; **`178,831.7–181,135.9 repaired keys/s`**, `83.25 MiB` exchanged), producing bit-identical state and confirming the incremental Merkle digest matched a full rebuild bit-for-bit.

## Current limits and next optimizations

A separate unmixed `pprof` audit (`cpu.pprof`, `alloc_space.pprof`, `mutex.pprof`, `block.pprof`) across all three benchmark suites showed low lock contention on merge and anti-entropy paths, alongside three concrete engineering follow-ups:

- **Thread `*crdt.MergeScratch` into `MergeCompositeCRDT` and pool encode buffers:** While `crdt.MergeScratch` already eliminates hot-path allocations for standalone `FieldLWWEnvelope`, `PNCounter`, and `ORSet` folds, `MergeCompositeCRDT` currently allocates fresh `map[string]crdt.PNCounter` and `map[string]crdt.ORSet` maps on every merge, and `EncodeFieldLWW`, `EncodePNCounter`, `EncodeORSet`, and `EncodeCompositeCRDT` allocate a fresh output `[]byte` per mutation. In the `5.71 s` same-key active-active profile (`fsync=false`), `asyncmm.MergeEncoded` / `mergeCodec[CompositeCRDT]` accounted for **`42.1%` of CPU** (`320 ms` of `760 ms`) and **`74.0%` of allocations** (`571.10 MB` of `771.90 MB`, with `EncodeCompositeCRDT` at `236.34 MB` / `30.6%`). In the `2.14 s` `1,000`-seed + `250,000`-key Merkle profile, `MergeEncoded` accounted for **`47.4%` of allocations** (`1,184.78 MB` of `2,499.96 MB`), and on inbound merge `ApplyRemoteMergeBatch` / `MergeEncoded` accounted for `31.4%` (`217.76 MB` of `692.72 MB`, `fsync=false`) and `30.8%` (`220.84 MB` of `717.91 MB`, `fsync=true`). Threading `*crdt.MergeScratch` into `MergeCompositeCRDT` and adding scratch-backed `AppendEncode*` encoders is the highest-leverage optimization on the merge path.
- **Add a batch-oriented `BatchCommitHook` and single-lock batch apply:** Lock contention on `asyncmm` was already small in profiling (`0.74 ms` of `asyncmm` mutex delay inside `82.16 ms` total runtime mutex delay during the convergence and Merkle run, and `18.31–25.41 ms` total including teardown during inbound merges). Still, `PeerReplicationShipper.ApplyRemoteMergeBatch` currently invokes `CommitHook` and acquires `s.mu` once per individual mutation rather than once per `ReplicationBatch`. Adding an optional `BatchCommitHook(ctx, []IdempotentMergeEnvelope)` seam will let storage engines like TreeDB coalesce an entire inbound batch into a single `treedb.Batch.WriteSync()` natively inside the shipper.
- **Standalone `treedb-node` CLI flags and live cloud WAN validation:** Exposing async active-active CRDT configuration directly on `treedb-node` (alongside the existing Go packages and SQL DDL parser) and re-running these suites across separate cloud regions with independent NVMe drives will measure real internet jitter and eliminate the artificial three-region single-NVMe `fsync=true` queue.

## Related notes

Opt-in field-level CRDTs and 256-bucket Range Merkle repair complete the five-part distributed TreeDB architecture series, sitting alongside [sub-millisecond follower reads and fast leadership handoff in pure-Go disaggregated Raft](/blog/sub-millisecond-follower-reads-pure-go-raft), [zero-copy B+Tree range splits and off-leader rebalancing with Cloudflare R2 and S3](/blog/zero-copy-btree-range-splits-and-r2-seeding), [one-RTT distributed transactions and zero-copy S3/R2 branching](/blog/one-rtt-distributed-transactions-and-s3-branching), and [multi-region active-active without the 3× compute tax: geo-pinned ranges, WAL-only witnesses, WAN muxing, and R2 DR](/blog/multi-region-active-active-wal-witnesses-and-r2-dr). Visit [Distributed TreeDB](/distributed) for deployment topologies, verified cluster controls, and a local three-node quickstart.
