---
title: "One COW B+Tree, Two Consensus Tiers, Optional S3: Inside Distributed TreeDB"
slug: single-cut-distributed-treedb-architecture
date: "2026-12-26T08:00:00Z"
author: "TreeDB Engineering"
summary: "How treedb-distributed scales an embedded copy-on-write B+Tree from a 3-node bare-metal Raft cluster with zero object storage to thousands of SharedDB ranges, 1-RTT cross-shard ACID, multi-region witnesses, opt-in S3/R2 cold tiering, and field-level CRDTs in pure Go (CGO_ENABLED=0)."
tags: [distributed, architecture, raft, storage, multi-region]
canonical: "https://treedb.dev/blog/single-cut-distributed-treedb-architecture"
---

Most distributed databases force an architectural choice on day one that stays locked in for the life of the system. Classic shared-nothing Multi-Raft databases embed a separate LSM-tree engine and write-ahead log per shard or per node, inheriting multi-run compaction stalls, per-group goroutine overhead, and full leader-to-follower data copies during rebalancing. Cloud-native disaggregated databases move storage onto remote page servers and object stores, unlocking instant clones and cold storage at the cost of requiring cloud object storage and multiple coordination tiers even for a three-node bare-metal deployment.

`github.com/tree-db/treedb-distributed` takes a third path built on top of TreeDB's single-cut (single atomic snapshot-cut) copy-on-write (COW) B+Tree. The entire cluster stack compiles as pure Go (`CGO_ENABLED=0`) with permissive MIT/Apache-2.0/BSD dependencies enforced in CI by `internal/repoguards/firewall_test.go`, and consumes only TreeDB's public `treedb.dev`, `treedb.dev/replication`, and `treedb.dev/objstore` interfaces. Teams can start with three bare-metal `treedb-node` binaries and zero object storage (with standalone `-role=query-only`, `pgwire` `CLONE DATABASE`, `dr-recover`, and `-async-crdt-*` built in), or compose the underlying Go packages to add multi-range `SharedDB` sharding, 1-RTT distributed transactions, and `2+2+1` multi-region placement without switching storage engines or rewriting clients.

## One local COW B+Tree underneath thousands of logical ranges

Traditional sharded databases pay a steep resource tax per shard because each partition opens its own storage engine, memtables, WAL files, and compaction threads. `treedb-distributed` separates logical Raft ranges from physical storage directories through `PartitionHostConfig.SharedDB`.

On a dense node, thousands of contiguous `[StartKey, EndKey)` key ranges share one local `*treedb.DB` instance and one sharded `safekeeper.Engine` worker pool with Raft group quiescence and `GroupWALStore` cross-group commit batching. Because every key already lives in one globally ordered B+Tree, splitting a hot range into two adjacent ranges does not rewrite, copy, or compact user data. `node.RangeManager` commits a `SplitBarrier` through Raft, atomically updates the lock-free `atomic.Pointer`-backed `RangeCache`, and boots the right-hand child group on the exact same storage engine.

On bare-metal Linux NVMe (Intel Core Ultra 5 225F, Go 1.26.0, `CGO_ENABLED=0`, 5-run medians), mounting `2,000` active ranges onto one `SharedDB` added `42.71 MiB` of incremental RSS (`56.16 MiB` baseline to `98.87 MiB` final after `debug.FreeOSMemory()`), `12` open file descriptors (`7` to `19`), and `22` goroutines, with `24.8 ns/op` range routing lookups. Cascading `1 -> 32 -> 28` online splits and merges across a `128 MiB` live dataset completed with `2.07 ms` split p99 under relaxed WAL (`167,444 w/s`) and `17.63 ms` split p99 under synced NVMe WAL (`44,221 w/s`), with `0` lost or failed writes and a clean Porcupine linearizability check.

## Two consensus tiers behind one monotonic VirtualLog

Below the storage engine, `virtuallog.VirtualLog` and `EpochCoordinator` decouple durability from any single log implementation. Every partition owns a monotonic epoch sequence that lets it move online between two log tiers without split-brain:

```text
  Clients (HTTP KV · nativewire · pgwire · mongo_gateway · TLS 1.3 mTLS)
                                 |
                         [ Gateway Router ]
                                 |
                   [ SharedDB / PartitionHost ]
                   Single-cut COW B+Tree + MVCC
                                 |
                  [ VirtualLog (Monotonic Epochs) ]
                    /                           \
    Hot Tier: loglet/safekeeper         Cold Tier: loglet/s3cas
    go.etcd.io/raft/v3 WAL pool         Conditional S3/R2 CAS WAL
    Written-extent RWF_DSYNC            PutIfAbsent + HTTP 412 fence
    (Zero S3 in selfhosted mode)        (Zero Raft quorums when idle)
```

- **Hot tier (`loglet/safekeeper`):** Pure-Go `go.etcd.io/raft/v3` WAL-only quorums with `PreVote`, `CheckQuorum`, online `ConfChangeV2` membership changes, and linearizable `ReadIndex`. On Linux NVMe, replacing `fallocate` with geometric chunked zero-fill and fusing synced writes into `pwritev2(RWF_DSYNC)` lifted 1-node durable Raft (`c=64`, `fsync=true`, AMD Ryzen 7 9700X) to `38,780 ops/s` (`p50 1.57 ms`, `p95 1.79 ms`)—`25.9%` faster than bare non-Raft `SetSync` (`30,800 ops/s`) because Safekeeper coalesces concurrent writers into a single synced extent write—and captured `97.6%` of synced no-op Raft (`39,563 ops/s`) in the matched control run (`38,617 ops/s`).
- **Cold tier (`loglet/s3cas`):** When object storage is configured, idle ranges demote online out of Raft into immutable conditional-write WAL segments under `<prefix>/wal/e<epoch>/...` fenced by `If-Match` / `If-None-Match: *` (HTTP `412 Precondition Failed`). Because `PartitionHost` passes the exact ETag returned by `replication.InstallSnapshotCutWithPrefix` directly as `ExpectedETag` to `replication.ExportSnapshotCut`, stale owners are fenced without TOCTOU races, and remote snapshot garbage collection never sweeps active WAL segments.

Object storage stays completely optional. In `selfhosted` mode, `treedb-node` runs embedded Raft and peer-to-peer HTTP snapshots with zero S3 configuration. When an S3-compatible bucket or Cloudflare R2 is attached, the same COW snapshot format unlocks four additional capabilities: lazy cold-tier mounting (`NodeColdCache`), off-leader range seeding that spares Raft leaders from bulk snapshot reads, transactionally atomic Point-in-Time Recovery (`PITR`), and sub-second zero-copy database clones.

## Multi-protocol gateways and cross-shard 1-RTT ACID

Applications rarely want to rewrite every query into a custom key-value client. A single `treedb-node` serves HTTP KV, TreeDB's binary `nativewire`, PostgreSQL v3 (`pgwire`, including `SSLRequest` STARTTLS), and MongoDB wire (`mongo_gateway`) over one routing layer with transparent follower-to-leader forwarding and TLS 1.3 mutual authentication (`transport/tlsconfig.DynamicCertBundle`). Followers also serve bounded-staleness `SafeTime` reads locally without contacting the Raft leader (`298,245 r/s`, `0.317 ms` p99 on a 3-node bare-metal LAN cluster with the client co-located on the follower host and `0` staleness violations).

When transactions span multiple ranges, `hlc` and `txn` implement Hybrid Logical Clocks over standard NTP (with optional AWS ClockBound v2 or Linux PTP via `hlc.OpenClockSource`), a 256-stripe `LatchManager`, deadlock-free Wound-Wait queuing (`IntentWaitQueue`), and 1-RTT Parallel Commit (`STAGING`). Single-shard writes stay on a 1-phase fast path (`CommitSingleRange`). Multi-shard writes pipeline participant intent staging in parallel with writing the anchor `TxnRecord`, acknowledging the client in one consensus round-trip and resolving intents asynchronously.

On bare-metal Linux NVMe (`fsync=true`, `40.0 ms` emulated RTT, 3-run medians), 3-shard 1-RTT Parallel Commit matched single-shard latency (`42.94 ms` vs. `42.69 ms` p50, `1.006x`) while a sequential 2-RTT 2PC comparator took `85.36 ms` (`1.999x`). Under a `100,000`-transaction contended `qty=1` flash-sale stress test (`4` shards, `c=64`, `fsync=false`), the transaction engine sustained `70,081.6 ops/s` with `0` double-sells, `0` balance leaks, `0` deadlocks, and `0` Jepsen Elle anomalies across concurrent range splits and `+40 ms` clock skew.

## One consistency spectrum across regions

Global deployments rarely fit one rigid rule for every table. `treedb-distributed` lets operators choose durability and consistency per table inside the same cluster:

| Workload pattern | Mechanism | Latency and survival model |
|---|---|---|
| Local low-RTT regional OLTP | `REGIONAL` / `REGIONAL BY ROW` (`SURVIVE ZONE`) | `4.65 ms` p50 writes across 3 emulated regions (`0` WAN hops, `fsync=true`), surviving zone loss |
| Sub-millisecond global reference reads | `GLOBAL` non-voting learners + `SafeTime` | `0.008–0.039 ms` p99 local reads across 3 regions (`0` WAN read RPCs) |
| Zero-data-loss full-region survival | `SURVIVE REGION` `2+2+1` + WAL-only witness | Synchronous `RPO = 0` with `89.0%` witness disk savings (`0` TreeDB dirs on witness) and `4.68 s` failover |
| Local writes with async region DR | `SURVIVE ZONE` + `dr.AsyncWALShipper` + `dr-recover` | `0` WAN write hops; `3.072 s` 64-range DR cutover (`RPO = 0` at `T_safe`, HTTP 412 zombie fencing) |
| Always-writable partition-tolerant state | Opt-in `ASYNC ACTIVE_ACTIVE` (`crdt/` + `asyncmm/`) | Local writes (`0.113–0.129 ms` p99 relaxed, `3.332–3.588 ms` durable) with eventual bit-identical CRDT convergence and Range Merkle repair |

Tables default to synchronous ACID (`SERIALIZABLE` or `SNAPSHOT ISOLATION`). Opting a table into asynchronous CRDT convergence checks schema guardrails (`FOREIGN KEY`, secondary `UNIQUE`, and `CHECK` constraints) and fails closed with `gateway.ErrConflictPolicyGuardrail` unless `FORCE` is specified explicitly.

## Current deployment boundaries and where to go deeper

Everything described above is open-source pure Go in `tree-db/treedb-distributed`, with reproducible harnesses and raw JSON outputs in `tree-db/treedb-bench`. Two boundaries matter when evaluating the current pre-alpha release:

1. **Standalone daemons vs. embedded Go packages:** The standalone `treedb-node` and `treedb-controlplane` binaries wire multi-protocol mTLS 1.3 Raft, `-locality` and `-clock-source` reporting, `-role=query-only` analytical and hybrid-search HTTP endpoints (`POST /v1/query/plan`, `POST /v1/query/hybrid`), `pgwire` `CLONE DATABASE`, mode-`0600` `dr-recover -config`, and live cross-host `-async-crdt-*` replication. Point-in-time WAL replay (`controlplane.PITRBranchManager.RestoreAsOf` / `RestoreDatabaseAsOf`), multi-range `SharedDB` auto-balancing, multi-shard `TxnCoordinator` orchestration, and `2+2+1` witness placement remain composable Go library packages rather than single-flag daemon modes.
2. **Simulated vs. live cloud object stores:** While live 3-host bare-metal verification exercised real compiled binaries across three physical Linux servers with real WAL `fsync` and mTLS 1.3, the multi-gigabyte S3/R2 benchmarks and cross-host object-store tests used a local S3-compatible HTTP simulator (`S3Sim`) rather than live Cloudflare R2 or AWS S3 production buckets.

To dive into each subsystem in detail, read the companion engineering posts across this series:

- [Sub-millisecond follower reads and mTLS in pure-Go Raft](/blog/sub-millisecond-follower-reads-pure-go-raft)
- [Zero-copy B+Tree range splits, dense SharedDB hosting, and off-leader seeding](/blog/zero-copy-btree-range-splits-and-r2-seeding)
- [1-RTT distributed transactions, zero-copy branching, and query-only isolation](/blog/one-rtt-distributed-transactions-and-s3-branching)
- [Multi-region active-active placement, WAL-only witnesses, WAN muxing, and R2 DR](/blog/multi-region-active-active-wal-witnesses-and-r2-dr)
- [Mixing strict serializable Raft and field-level CRDTs in one database](/blog/mixing-strict-serializable-raft-and-field-level-crdts)
- [Running standalone Distributed TreeDB on bare metal](/blog/running-standalone-treedb-distributed-on-bare-metal)
- [Proving distributed correctness in pure Go with seeded simulation and Jepsen Elle](/blog/proving-distributed-correctness-with-go-dst-and-jepsen-elle)
- [Four pprof profiles, four targeted fixes on bare metal](/blog/profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal)
