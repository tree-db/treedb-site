---
title: "Sub-millisecond follower reads and fast leadership handoff in pure-Go disaggregated Raft"
slug: sub-millisecond-follower-reads-pure-go-raft
date: "2026-12-25"
author: "TreeDB Engineering"
summary: "How TreeDB builds a pure-Go disaggregated Raft WAL layer with written-extent RWF_DSYNC batching, 20.3 ms leadership transfer, 298k/s SafeTime follower reads, and one multi-protocol router."
tags: [distributed, raft, consensus, performance]
canonical: "https://treedb.dev/blog/sub-millisecond-follower-reads-pure-go-raft"
---

Replicating a database by running three full copies of an embedded storage engine behind Raft carries three recurring operational costs. Every write runs B+Tree indexing and compaction on every voter instead of once, planned node restarts stall writers behind election timeouts, and followers cannot serve strongly bounded reads without paying a leader `ReadIndex` round-trip.

To avoid those costs without pulling in C/C++ build chains or copyleft consensus dependencies, `github.com/tree-db/treedb-distributed` separates durable log consensus from storage indexing in pure Go (`CGO_ENABLED=0`). A disaggregated `go.etcd.io/raft/v3` `Safekeeper` quorum owns write durability, while `PartitionHost` applies committed entries into TreeDB, advances closed timestamps (`SafeTime`) for local follower reads, transfers leadership in milliseconds during maintenance, and serves native RPC, PostgreSQL, and MongoDB clients through one router.

## Disaggregated WAL-only Raft in pure Go

Traditional multi-Raft engines embed a full LSM or B+Tree store on every Raft voter. When a node hosts thousands of tenant partitions, duplicating page caches, write buffers, and background compaction across three voters turns memory and file descriptors into the first scaling wall.

TreeDB splits consensus durability from indexing under a monotonic `VirtualLog` epoch coordinator:

- **One active compute owner, three WAL-only voters:** One compute host runs TreeDB indexing and query execution for a partition, while three `loglet/safekeeper` nodes run `go.etcd.io/raft/v3` (`CheckQuorum`, `PreVote`, proposal forwarding) and append raw WAL frames only.
- **Fixed worker pool and group quiescence:** `skWorker` multiplexes partitions onto a bounded pool of workers instead of spawning goroutines per Raft group, and idle groups enter Raft quiescence so inactive tenants stop exchanging heartbeats.
- **Pure-Go build and dependency firewall:** Every package compiles with `CGO_ENABLED=0` on Linux and macOS. Automated AST and `go.mod` tests in `internal/repoguards/firewall_test.go` block non-permissive or CGO-coupled Raft and KV packages (`hashicorp/*`, `bbolt`, `dragonboat`) and keep `virtuallog/` independent of `go.etcd.io/raft/v3`.

In isolated single-driver process measurements on an AMD Ryzen 7 9700X NVMe host (`host111`, 2,000 partitions with 95% idle and 5% active writes over a 30 s window, `fsync=true`), the disaggregated `safekeeper` layout held **136.93 MiB RSS** (72.96 MiB heap, 94 goroutines flat from 100 to 2,000 partitions, 26 open file descriptors, and 95.0% quiescent Raft groups). Under the same workload, running a key-prefixed TreeDB instance on all three voters (`etcd-multiraft`) required **344.09 MiB RSS** (178.82 MiB heap, 146 goroutines, 40 open file descriptors). Holding one TreeDB instance instead of three cut memory footprint by **2.51×**. On sustained 32-partition 4 KiB writes (32 concurrent writers, 30 s window, simulated 1.5 ms cross-AZ latency, `fsync=true`), keeping indexing off the log nodes also reduced cumulative process CPU per 10,000 writes by **16.7%** (3.04 vs 3.65 CPU-s per 10,000 writes).

```text
Clients (nativewire · pgwire · mongo_gateway)
                   |
            gateway.Router
                   |
       virtuallog.PartitionHost  <---  TreeDB storage + SafeTime frontier
                   |
      +------------+------------+
      |            |            |
 Safekeeper 1  Safekeeper 2  Safekeeper 3   (go.etcd.io/raft/v3 · WAL only)
```

## Written-extent RWF_DSYNC WAL and fire-and-forget proposal batching

Early bare-metal NVMe profiles exposed two bottlenecks in the `Safekeeper` commit path: one in Linux ext4 extent management and one in Go goroutine handoffs.

On ext4, preallocating WAL segments with `fallocate(0)` creates unwritten extents. The first write into each unwritten range splits the extent tree and forces a JBD2 metadata journal commit on `fdatasync`. In `DiskWALStore` and `GroupWALStore`, TreeDB replaced `fallocate(0)` with geometric chunked zero-fill (`256 KiB -> 1 MiB -> 4 MiB -> maxSeg`) synced before advancing the preallocated high-water mark, fused write-plus-sync into Linux `pwritev2(..., RWF_DSYNC)`, and encoded WAL frames into a single contiguous buffer. Because real zeros back the unused tail, crash recovery preserves zero-tail torn-write detection without changing the v1 on-disk WAL format. Those WAL changes cut 1-node durable Raft `c=1` p95 latency by **79.0%** (from 3.85 ms down to 0.81 ms) and lifted the synced no-op Raft disk control (`c=64`) by **3.92×** (from 10.1k to 39,563 ops/s).

At the same time, `Loglet.appendInternal` previously allocated a `time.NewTimer` and a blocking reply channel per proposal before waiting a second time on the commit waiter, while `MemoryWALStore` marshaled protobuf entries into a `map[uint64][]byte`. Switching the default path to fire-and-forget proposal enqueue with wake coalescing, pooling the retry timer, and moving `MemoryWALStore` to a sorted slice lifted the zero-disk in-memory no-op Raft control (`c=64`) by **3.43×**, from 84.9k to **291,593 ops/s** (p50 0.194 ms).

On `host111` NVMe (`main@3d8e8c20`, 256 B values, real WAL `fsync=true`):

- **1-node durable Raft (`c=64`):** **38,780 ops/s** (p50 1.57 ms, p95 1.79 ms), **40.8×** above the initial 950 ops/s baseline and **25.9% faster** than bare non-Raft `SetSync` TreeDB on the same drive (30,800 ops/s, p50 1.79 ms) because Safekeeper group-commits concurrent writers into one fused `RWF_DSYNC` write. In the matched control run, full durable 1-node `treedb-node` (38,617 ops/s) reached **97.6%** of the synced no-op Raft ceiling (39,563 ops/s).
- **1-node durable Raft (`c=1`):** **1,303 ops/s** with 0.75 ms p50 and 0.81 ms p95 in the full matrix; in the matched control run (**1,308 ops/s**), its 0.752 ms p50 sat within 26 µs of bare non-Raft `SetSync` on the same NVMe drive (0.726 ms p50).
- **3-host durable Raft (`c=64`, `fsync=true`):** **2,767 ops/s** (p50 21.88 ms) across three physical hosts (`host111`, `host185`, `host171`) communicating over a shared lab Wi-Fi access point, capturing **90.6%** of the synced 3-host no-op Raft ceiling on that link (3,053 ops/s; half-duplex Wi-Fi airtime across two follower streams capped even in-memory 3-host no-op Raft at 3,893 ops/s).

## Graceful leadership transfer, non-voting learners, and persistent mTLS

High-availability operations fail users most often during planned maintenance rather than hard crashes. Stepping down a leader without coordinating its successor forces clients to sit through an election timeout, and adding an empty replacement node directly as a Raft voter expands the quorum before the new replica has caught up (a 3-node cluster temporarily needs 3 of 4 votes, losing single-node fault tolerance during backfill).

TreeDB handles rolling upgrades, node replacement, and encrypted replication with four mechanisms tested across a three-host bare-metal NVMe cluster (`host111` Ryzen 7 9700X primary, `host185` Core i5-11400F follower at 1.31 ms avg ping RTT forming the fast 2-of-3 quorum, and `host171` Core Ultra 5 225F third voter at 51.4 ms avg ping RTT; `go1.26.0`, `CGO_ENABLED=0`, `fsync=true`, `treedb-distributed@e566fc23` and `treedb.dev@417026ad`):

- **In-epoch `TransferLeader`:** `Loglet.TransferLeader(ctx, targetNodeID)` drives immediate Raft leadership transfer (`MsgTransferLeader` followed by `MsgTimeoutNow`) while `PartitionHost` tracks a monotonic transfer generation so in-flight writes retry cleanly using `Idempotency-Key` deduplication and `X-TreeDB-Leader-Hint` redirects. Across 5 repeats under continuous `c=32` HTTP KV writes (`host111 -> host185`, `fsync=true`), the 5-run median write pause latency was **20.27 ms p99** (16.09 ms p50, 11.10 ms leadership transfer control time, 8.99 ms max commit gap, 2,500 writes/s) with **0 failed or lost writes** across all runs and **3,503 of 3,503 keys linearly verified** by Porcupine in the median run.
- **Two-phase non-voting Raft Learners:** `Loglet.AddLearner` adds a replacement replica via `ConfChangeV2` as a non-voting learner so it can install an immutable snapshot and replay the WAL tail with zero impact on quorum availability. Only after its replicated index catches up does `Loglet.PromoteLearner` promote it to a voting member.
- **Planned-epoch `AdminDrain`:** For rollovers that advance the `VirtualLog` epoch from `E` to `E+1`, setting `InitialCampaignNodeID` lets the designated successor campaign immediately instead of waiting for an election tick. On loopback (`fsync=false`, `c=8`), `AdminDrain` pause latency dropped **33.9×**, from 141.90 ms to **4.19 ms p99** (drain duration dropped **34.4×**, from 141.26 ms to 4.11 ms). On 3-host NVMe with `fsync=true` (`c=32`), 3-run median p99 dropped **2.58×**, from 247.76 ms to **96.21 ms** (89.9–96.2 ms across the two uncontended runs, with the third run at 679.9 ms coinciding with concurrent peer `-race` test load under a non-exclusive lease; 0 lost or failed writes, Porcupine `ok`).
- **Persistent mTLS 1.3 transport:** `TCPTransport` authenticates peers with `DynamicCertBundle` and Ed25519 X.509 SAN role checks (`RolePeerAuthorizer(RoleNode)`). Across 5 cross-host runs (`host111 <-> host185`, 1,024 B Raft `MsgApp` payloads, burst 16), the median of per-run paired mTLS 1.3 throughput overhead was **+2.47%** (mean -1.91%, max +5.85%), with independent 5-run medians of mTLS 3,069.4 vs plaintext 3,062.5 msg/s and mTLS 18.33 ms vs plaintext 20.85 ms p99, using exactly **1 TLS handshake** per persistent peer connection. Pooling frame buffers also lifted saturated loopback throughput (`host171`) by 34.5% for plaintext (556,584 to 748,767 msg/s) and 20.9% for mTLS 1.3 (399,224 to 482,616 msg/s).

## Serving 298k local follower reads per second with SafeTime

Linearizable reads in standard Raft require a `ReadIndex` quorum round-trip through the leader, adding at least one network hop to every follower read. For read-heavy workloads that accept bounded staleness (such as 200–500 ms), followers already have the committed data locally; they only lack proof that no earlier-timestamped write is still uncommitted on the leader.

`loglet/safekeeper` and `virtuallog` implement Closed Timestamps (`SafeTime`) directly on Raft heartbeats:

1. **Leader quorum lease:** The Raft leader tracks a conservative quorum lease shorter than `(ElectionTick - 1) * TickInterval`, reserving a 25% clock-drift safety margin (`safeTimeLeaseDuration`) so a partitioned former leader's lease can never overlap a newly elected higher-term leader.
2. **Piggybacked 36-byte frontier:** While its quorum lease is healthy, the leader closes timestamps behind its clock (`DefaultSafeTimeCloseWindow = 200 ms`) and encodes a 36-byte `TDST` context (`closedTS`, `requiredApplyIdx`, `term`, `probeSentNs`) on Raft heartbeat messages.
3. **Lock-free follower advance:** Followers update `Loglet.SafeTimeFrontier()` via atomic compare-and-swap, rejecting any older Raft term and enforcing monotonic `ClosedTimestampUnixNano` and `RequiredApplyIndex`.
4. **Apply-gated local serving:** `PartitionHost.SafeTimeUnixNano()` reads the active epoch's closed timestamp with a lock-free atomic load (zero allocations, zero locks) and advances only once the local TreeDB `appliedWMFast` covers `RequiredApplyIndex` on that exact epoch, preventing stale-epoch leakage across epoch switches.

On the three-host bare-metal NVMe cluster (`host111` primary, `host185` follower, `host171` third voter, `fsync=true`, `c=32`, 5-run median), a `nativewire` client co-located on follower `host185` issuing `ConsistencyLeaseRead` queries achieved:

- **Throughput:** **298,245 reads/s** (598,020 reads per 2 s run, up from 289,868 reads/s before server-side optimization).
- **Latency:** **0.098 ms p50**, **0.317 ms p99**, and **0.891 ms p999**.
- **Leader load and correctness:** **0 leader `ReadIndex` RPCs**, **0 staleness violations**, and Porcupine linearizability verification `ok`.
- **In-process ceiling:** Calling `PartitionHost.Read(ReadBoundedStaleness)` directly in-process (`c=8`, linearizable fallback blocked) reached **771,711 reads/s** at **0.0027 ms p50** and **0.0955 ms p99** with 0 leader RPCs.

## One distributed router for nativewire, pgwire, and mongo_gateway

Supporting multiple wire protocols often leads to separate replication paths that drift in error semantics and retry behavior. In `treedb-distributed`, `gateway.Router` wraps `virtuallog.PartitionHost` and an internal forwarding endpoint (`/v1/gateway/submit`, guarded by `X-TreeDB-Gateway-Hop` loop detection and a 16 MiB payload limit) behind TreeDB's public `nativewire.ClusterSubmitter`, `ClusterRouteProvider`, and `ClusterReadCoordinator` interfaces.

Both `treedb.dev/protocol/nativewire` and `treedb.dev/protocol/mongo_gateway` bind directly to `gateway.Router`, carrying tagged structured error kinds across Raft apply and follower-to-primary forwarding without importing `treedb.dev/internal/nativewire`. `treedb.dev/protocol/pgwire` routes SQL statements through the same partition host and catalog layer.

Scraping live server-side `pprof` profiles (15 s CPU plus cumulative `alloc_space`, `alloc_objects`, and `mutex`) from `host111` (primary) and `host185` (follower) during `c=32` 3-host `fsync=true` multi-protocol runs caught two expensive mistakes that unit tests never noticed:

1. **Recompiling command-rule tables per request:** `compileCommandRules` / `NewServer` allocated **644.33 MB** (3.26M objects, 20.64% of primary allocation objects) on the primary and **0.78 GB** (41.83% of follower allocation bytes) on the follower. Caching the compiled V1 registry in `MustV1Registry()` reduced both to **0 MB**.
2. **Fetching full database stats on every `nativewire` write:** Clients queried `CommandStats` (`DB.StatsWithCapacity()`, ~920 KB per call) to refresh `catalog.version` after mutations. Returning `catalog.version` inside `ApplyClusterCommandEntryV1`'s `SectionResponseMeta` cut primary `nativewire.appendString` allocations **61.3×** (4,155.13 MB to 67.81 MB) and `nativewire.(*Server).Stats` allocations **73.9×** (1,606.26 MB to 21.73 MB).

Combined with `transport/tcp` frame-buffer pooling, those fixes produced the following server-side profile and throughput changes across the 3-host `fsync=true` cluster (`c=32`, 5-run median, 1.5 s per cell, 0 errors across all 9 protocol-topology cells):

- **Primary server profile (`host111`):** Cumulative `alloc_space` fell **8.10×** (9,813.04 MB to 1,211.02 MB), `alloc_objects` fell **1.89×** (15.77M to 8.37M), and 15 s CPU samples fell **2.73×** (5.38 s / 35.87% to 1.97 s / 13.13%).
- **`nativewire` `control-1node`:** Throughput jumped **2.30×** (3,907 to **9,004 writes/s**), while server allocations dropped **32.6×** (919 KB/op to **28 KB/op**, 126 allocs/op).
- **`nativewire` `raft-3node-primary`:** Throughput reached **1,707 writes/s** (16.81 ms p50, 0.08 ms read p50) while server allocations dropped **25.9×** (924 KB/op to **36 KB/op**, 153 allocs/op).
- **`mongo_gateway` `raft-3node-primary`:** Throughput rose **+21.2%** (956 to **1,159 writes/s**, 11.55 ms p50) with **3.81×** fewer server allocation bytes (144 KB/op to **38 KB/op**); `raft-3node-forwarded` dropped **3.49×** in server bytes (160 KB/op to **46 KB/op**, 480 writes/s).
- **`pgwire`:** Sustained **5,276 writes/s** on `control-1node` (36 KB/op), **1,087 writes/s** on `raft-3node-primary` (13.20 ms p50, 44 KB/op), and **561 writes/s** on `raft-3node-forwarded` (37.90 ms p50, 44 KB/op).

## Current limits and open work

Three measured bottlenecks remain open after these optimizations:

- **Cold-connect `nativewire` `CommandStats` stampede:** A newly dialed `nativewire.Client` still initializes with `catalogVersionPlusOne == 0` and calls `CommandStats` (~920 KB) before its first write. When 32 fresh clients connected simultaneously to the 6-core follower `host185` in the 1.5 s `raft-3node-forwarded` cell, that stampede created a 2.22 s lock convoy (14.3 writes/s, 953 KB/op, completing only the first write per client before the window ended). In steady-state loopback (`c=4`, `fsync=false`), forwarded `nativewire` jumped **3.05×** (1,936 to 5,907 writes/s, 12.9× lower B/op). Advertising `catalog.version` in `CommandHello` eliminates the cold-connect convoy.
- **Follower read metadata map allocation:** `appendReadMetaPayload` currently builds a `map[string]string` per read (~410 B/read, totaling 1.23 GB across 3M `SafeTime` reads on `host185`). Encoding the 3–5 fixed metadata entries directly in sorted wire order removes that heap churn.
- **Successor-epoch WAL initialization during `AdminDrain` (`fsync=true`):** While in-epoch `TransferLeader` already completes in 20.27 ms p99 on 3-host NVMe, planned-epoch `AdminDrain` still takes 90–96 ms on `fsync=true` (vs 4.19 ms on loopback `fsync=false`) because both quorum hosts synchronously create, preallocate, and fsync the `epoch+1` WAL directory while draining 32 in-flight writes under `appendMu`. Pre-creating the successor WAL asynchronously before acquiring `appendMu`, or routing zero-rollover drains through `TransferLeader`, closes that gap.

All three-host benchmarks above ran across `host111`, `host185` (1.31 ms avg RTT), and `host171` (51.4 ms avg RTT) under non-exclusive compute leases. In the `SafeTime` follower-read benchmark, the client ran locally on `host185` against its co-located follower to measure local read serving without an extra client LAN hop.

## Related notes

When partitions export copy-on-write snapshots for cold catch-up or transition between Raft and serverless object-store logs, `PartitionHost` relies on immutable manifests and fenced pointer swaps. Read [crash-safe snapshot publishing and remote garbage collection](/blog/crash-safe-snapshot-publishing-and-gc) for how `treedb.dev/objstore` enforces those invariants, or visit [Distributed TreeDB](/distributed) for deployment modes, full control tables, and a local 3-node quickstart.
