---
title: "Zero-copy B+Tree range splits and off-leader rebalancing with Cloudflare R2 and S3"
slug: zero-copy-btree-range-splits-and-r2-seeding
date: "2026-12-25T14:00:00Z"
author: "TreeDB Engineering"
summary: "How TreeDB packs 2,000 ranges into one shared TreeDB instance (SharedDB) in 42.71 MiB incremental RSS, splits 128 MiB ranges with zero user-key copies, and hydrates joining replicas off-leader through the R2/S3 snapshot pipeline at 343.7 MB/s (3-host) to 642.3 MB/s (single-host) against a local S3 simulator."
tags: [distributed, sharding, storage, performance]
canonical: "https://treedb.dev/blog/zero-copy-btree-range-splits-and-r2-seeding"
---

Scaling a distributed key-value or SQL database across hundreds or thousands of shards per node usually forces a painful storage tradeoff. Running a separate embedded storage engine for every shard multiplies open file descriptors, page caches, write buffers, and background compaction threads until OS limits become the ceiling. Prepending a shard ID to every key lets one engine host many shards, but turns every range split into a full rewrite of the right half of the keyspace. And when a hot shard rebalances onto a joining node, streaming a multi-hundred-megabyte snapshot directly off the active Raft leader saturates the leader's disk and network I/O right when client traffic is highest.

`github.com/tree-db/treedb-distributed` avoids all three traps in pure Go (`CGO_ENABLED=0`). Each node hosts up to thousands of contiguous key ranges inside one shared ordered `*treedb.DB` (`SharedDB`) and one shared multi-group Raft and WAL engine (`safekeeper.Engine`) without per-range key prefixes. Because user keys remain at their natural sorted positions in the B+Tree, splitting or merging a range commits a single metadata barrier (`SplitBarrier` or `MergeBarrier`) with zero user-key copies. When nodes rebalance, bare-metal clusters can stream snapshots peer-to-peer over TCP with no object-store dependency, or opt into content-addressed Cloudflare R2 (`$0` egress) or AWS S3 snapshots staged from a caught-up follower with `AllowPrimaryFallback` disabled (`*bool` set to `false`) so the active OLTP leader serves zero snapshot bytes.

## One ordered B+Tree per node instead of a database per shard

A sharded storage node has three ways to lay out ranges on disk:

1. **One database instance per shard:** Keeps per-range snapshots simple, but opens a full set of WAL files, slab files, memtables, and compaction workers per shard. At 2,000 shards per node, file descriptors and cache fragmentation dominate before user data does.
2. **Shard-prefixed keys in one database:** Bounds file descriptors and caches, but embedding a mutable shard ID in every key forces a split of `[A, Z)` at `M` to copy every key in `[M, Z)` to a new prefix and delete the old entries.
3. **One unified ordered keyspace (`SharedDB`) with range-bounded hosts:** Keeps all user keys in natural lexicographical order inside one shared `*treedb.DB`. Range ownership lives in Raft-replicated `RangeDescriptor` metadata (`[StartKey, EndKey)` with a monotonic `RangeEpoch`), and `virtuallog.PartitionHost` enforces range boundaries on apply and read paths.

```text
Clients (KV · nativewire · pgwire · mongo_gateway)
                       |
              gateway.RangeRouter
          RangeCache (atomic.Pointer, O(log R))
                       |
              node.RangeManager
           rangeSpanIndex (O(log R) overlap check)
                       |
       +---------------+---------------+
       |                               |
  1 *treedb.DB (SharedDB)     1 safekeeper.Engine
  Unified ordered B+Tree      GroupWALStore (shared WAL)
  [A, M) | [M, T) | [T, Z)    Flat bounded worker pool
```

In early density profiles on an Intel Core Ultra 5 225F NVMe host (`host171`, 10 cores, 30 GiB RAM, SanDisk Optimus GX 7100 NVMe, `go1.26.0`, `CGO_ENABLED=0`, `fsync=true`), mounting 2,000 ranges spent `810 ms` (`36.0%` cumulative CPU) in `node.(*RangeManager).MountRange` scanning existing spans linearly to reject overlapping intervals. Replacing that linear scan with a sorted `rangeSpanIndex` cut overlap checks to `O(log R)` against only the immediate predecessor and successor intervals and removed `MountRange` from the top-10 CPU profile entirely.

Across a 5-run median on `host171` (`treedb-distributed@a0fe3f83`, `treedb.dev@417026ad`, `fsync=true`, 2,000 contiguous ranges covering `["", +inf)`):

- **Mount time (8 workers):** Dropped **2.02×**, `980.3 -> 486.0 ms` (`0.24 ms/range`).
- **Incremental RSS:** Calling `debug.FreeOSMemory()` before both baseline and post-mount `/proc/self/status` `VmRSS` samples separates steady-state range overhead from un-scavenged heap retained across repeats. Scavenged RSS rose `56.16 -> 98.87 MiB` (compared with `131.27 MiB` un-scavenged repeat RSS before the optimization and scavenging update), yielding **`42.71 MiB` incremental RSS** (`21.9 KiB/range`, **12.0× under** our `512 MiB` memory budget).
- **Live Go heap:** `HeapAlloc` settled at **`39.86 MiB`** (`20.4 KiB/range`).
- **Open file descriptors (`/proc/self/fd`):** Rose `7 -> 19` (`+12` FDs across 2,000 ranges, **6.7× under** our `< 128` limit and well inside `ulimit -Hn=1024`).
- **Goroutines and lock-free routing:** Total process goroutines stayed flat at **`22`** across all 2,000 mounted ranges (`0.011/range`). Lock-free `RangeCache.Lookup` (`atomic.Pointer` binary search over `R=2,000`) completed in **`24.8 ns/op`** with `0 allocs/op`, and probe writes across `256` active ranges passed with **`0` errors** and 100% readback verification.

## O(1) range splits and merges with zero user-key copies

Because `SharedDB` never embeds a range ID into user keys, cutting a `128 MiB` range into two halves does not move or rewrite a single user key in TreeDB.

An online split of `R_parent` (`[A, Z)`) at `splitKey = M` proceeds through four steps:

1. **Commit the split barrier:** `SplitCoordinator.AdminSplit` proposes a `SplitBarrierPayload` through `PartitionHost.ProposeSplitBarrier` on `R_parent`'s Raft log.
2. **Apply metadata in place:** Applying `SplitBarrier` shrinks `R_parent` to `[A, M)`, increments its `RangeEpoch`, and records the pending right-child descriptor. Every existing key in `[M, Z)` remains untouched in the B+Tree.
3. **Boot the right child:** `BootSplitRight` mounts `R_right` (`[M, Z)`) onto the same `SharedDB` with its own Raft group inside the shared on-disk WAL store (`GroupWALStore`), and `RangeCache` publishes the updated descriptor snapshot atomically.
4. **Heal stale writers automatically:** Any in-flight writer targeting `R_parent` with a key `>= M` receives a `RangeEpochMismatchError` carrying the updated `RangeBoundsDescriptor`, refreshes `RangeCache`, and retries on `R_right`.

Adjacent ranges merge through the symmetric `AdminMerge` and `ProposeMergeBarrier` path. `R_right` freezes and drains to its sealed `(RightSealedEpoch, RightSealedIndex)` watermark (returning retryable `ErrRightRangeNotDrained` if a replica lags), then `R_left` commits a `MergeBarrier` expanding its upper bound over `R_right`'s existing keys in place without copying user data.

Live `block.pprof` profiling during concurrent splits exposed one subtle router stall that dominated tail latency before optimization. When a writer refreshed `RangeCache` immediately after `SplitBarrier` committed and targeted `R_right` during the sub-millisecond window before the local range host lookup (`LocalHost`) finished registering the right child, `gateway.(*Router).submitReplicated` fell straight into a `10 ms` remote-forwarding retry backoff (`retryBackoff`), accounting for **`10.23 s`** (`3.23%`) of `block.pprof`. Adding sub-millisecond local mount re-checks (`localMountBackoffs`: `100 µs`, `250 µs`, `500 µs`, `1 ms`) before escalating to remote retry backoff eliminated `submitReplicated` from the top-12 `block.pprof` entries (`< 0.5%`).

We benchmarked splits and merges on `host171` (5-run median, pre-seeded with `104,857` × `1,280 B` keys = `128.0 MiB` on `SharedDB`, driven by `c=64` concurrent `gateway.RangeRouter.SubmitKey` writers during `31` cascading `AdminSplit` cuts from `1` to `32` ranges plus `4` live `AdminMerge` transitions from `32` to `28`, with 100% readback verification). Four timing metrics capture the disruption window: `SplitPause` and `MergePause` measure client write latency while a split or merge is in progress, `AdminSplit` measures end-to-end duration of the split control RPC (barrier commit plus right-child mount), and `MaxCommitGapMS` records the longest wall-clock gap between consecutive committed writes across all concurrent writers during an active split window.

With buffered WAL writes (`fsync=false`):

- **Split pause and commit gap:** `SplitPause` p99 dropped **23.2%**, `2.695 -> 2.069 ms` (`0.288 ms` p50, **2.4× under** our `5.0 ms` split-pause target). Tail pauses fell even further: p999 dropped **3.20×** (`10.833 -> 3.389 ms`), max pause dropped **4.36×** (`14.819 -> 3.402 ms`), `AdminSplit` p99 fell `3.450 -> 2.133 ms` (`0.791 ms` p50), and `MaxCommitGapMS` collapsed **16.1×** (`13.553 -> 0.842 ms`).
- **Steady writes and correctness:** Steady write p99 improved `1.915 -> 1.615 ms` (`0.255 ms` p50) at `167,443.9` writes/s (`88,787` verified writes, `0` lost, `0` failed), passing Porcupine linearizability checks across `177,574` operations.
- **Barrier apply and merge pause:** `SplitBarrier` apply took `0.041 ms` p50 / `1.332 ms` p99, while `MergePause` p99 measured `30.888 ms` (`0.310 ms` p50, up from `5.201 ms` before).

With durable NVMe WAL writes (`fsync=true`):

- **Throughput and steady latency:** Removing the `10 ms` router backoff stall with `localMountBackoffs` lifted throughput **`+68.9%`** (`26,177.6 -> 44,220.9` writes/s, `28,727` verified writes, `0` lost, `0` failed, passing Porcupine linearizability checks across `57,454` operations) and halved steady write p99 (`13.081 -> 6.534 ms`, `1.025 ms` p50).
- **Split, merge, and commit gap tails:** `SplitPause` p999 dropped **3.46×** (`123.166 -> 35.584 ms`, max `156.797 -> 37.035 ms`), `MergePause` p99 dropped **2.51×** (`11.192 -> 4.466 ms`, `1.191 ms` p50), `AdminSplit` p99 dropped **3.22×** (`126.909 -> 39.428 ms`, `4.415 ms` p50), and `MaxCommitGapMS` dropped **4.65×** (`91.532 -> 19.691 ms`).
- **Remaining `fsync=true` split p99:** `SplitBarrier` apply itself took **`0.025 ms` p50 / `0.091 ms` p99**, yet `SplitPause` p99 still sat at **`17.633 ms`** (`1.220 ms` p50; `15.956 ms` before) rather than under our `5.0 ms` target. That pause does not come from copying keys; it comes from `BootSplitRight` synchronously creating and `fsync`ing the right child's initial `GroupWALStore` `HardState` while queued behind `c=64` concurrent NVMe writers.

## Direct P2P TCP rebalancing vs opt-in off-leader R2 and S3 hydration

Rebalancing a range onto a new replica requires transferring its point-in-time key-value state before replaying the Raft WAL tail. TreeDB supports two modes behind the same `virtuallog.RangeSnapshotSource` interface (via `node.RangeSeeder` and `virtuallog.ObjStoreRangeSnapshotSource`):

- **Direct P2P TCP baseline (no object store required):** An object store is never mandatory. When `Backend` is `nil`, joining nodes stream range snapshots directly over peer-to-peer TCP so bare-metal and air-gapped clusters run with zero external storage dependencies. In the P2P baseline benchmarked below, the Raft leader streams the `256 MiB` snapshot directly while serving concurrent `fsync=true` writes.
- **Opt-in off-leader Cloudflare R2 or AWS S3 seeding:** When an `objstore.Backend` is configured, a Raft **follower** stages a rate-paced range snapshot into content-addressed immutable chunks under `<prefix>/objects/<sha256>` (`256 KiB` target chunk size) and publishes a CAS-fenced manifest at `<prefix>/ranges/<rangeID>/manifest.json`. Joining replicas hydrate those chunks in parallel (`8` concurrent fetch workers by default) and catch up the trailing WAL delta over Raft. On Cloudflare R2 (`$0` egress), multi-replica fan-out also incurs zero object-store egress charges.

Configuring an `objstore.Backend` alone does not unconditionally prevent leader staging. By default, `RangeSeederConfig.PreferFollowerStaging` and `AllowPrimaryFallback` are both `true`: if no caught-up follower is reported (for instance, when `HasCaughtUpFollower` is unset), `StageRangeOnce` falls back to staging from the leader so snapshot availability does not stall. Enforcing off-leader-only staging requires running with `AllowPrimaryFallback` disabled (`*bool` set to `false`, as the benchmark configures), which keeps leader snapshot bytes at **0** whenever a caught-up follower stages the snapshot.

```text
Direct P2P TCP baseline (leader-served under active writes):
  Clients ---> Leader (OLTP + 256 MiB snapshot stream) ===TCP===> Joiner
               [leader disk & NIC contend with writes]

Opt-in off-leader R2 / S3 seeding (AllowPrimaryFallback disabled):
  Clients ---> Leader (OLTP only · 0 snapshot bytes served)
                  | Raft WAL
                  v
              Caught-up follower ---stage 256 KiB chunks---> R2 / S3 (objects/<sha256>)
                                                                 |
                                                        8 parallel GETs
                                                                 v
                                                              Joiner (+ Raft WAL tail)
```

Pooling chunk buffers inside `virtuallog/range_objstore.go` via `sync.Pool` (`256 KiB` default, `1 MiB` pooled cap) cut `io.ReadAll` cumulative `alloc_space` by **`-48.7%`**, `1,170.1 -> 600.3 MB` (`9.56% -> 5.11%` of total `alloc_space`).

All seeding benchmarks used `256 MiB` ranges (`16,384` keys, `fsync=true`, `c=16` continuous OLTP writers), unique per-run keys and object-store prefixes to prevent cross-run chunk deduplication, and 100% key verification on both object-store and P2P joiners. Both the single-host and three-host object-store runs hydrated through the R2/S3 seeding pipeline against `S3Sim`, an in-memory local S3-compatible HTTP object-store simulator configured with `0 ms` injected PUT/GET latency, rather than live Cloudflare R2 or AWS S3 service endpoints. These throughput numbers isolate TreeDB's staging and hydration pipeline without WAN egress throttling; production R2 or S3 hydration speeds are additionally bounded by external network and object-store bandwidth.

On single-host `host171` (`256 MiB`, `fsync=true`, local `S3Sim`), pooling `256 KiB` chunk buffers lifted S3/R2 pipeline hydration throughput **`+80.3%`** (`356.2 -> 642.3 MB/s`, `746.4 -> 411.4 ms`) and cut staging time **`-21.0%`** (`385.8 -> 304.9 ms`). Cutting `io.ReadAll` allocation pressure nearly in half while keeping snapshot reads off the leader also dropped leader OLTP p99 by **`-37.18%`**, from `9.819 ms` (`8,944` writes/s) baseline to **`6.169 ms`** (`14,088` writes/s) during hydration, with **`0` leader snapshot bytes** and **`16,384 / 16,384` keys verified** on both object-store and P2P joiners. Under leader-served P2P TCP on the same host, leader p99 rose `+17.59%` to `11.547 ms` at `529.8 MB/s`.

For multi-host evaluation, we ran across a three-host bare-metal NVMe cluster:

- **`host111`:** AMD Ryzen 7 9700X (8c/16t, 29 GiB RAM, NVMe) hosting the active OLTP leader and benchmark driver.
- **`host185`:** Intel Core i5-11400F (6c/12t, 31 GiB RAM, NVMe, `1.31 ms` LAN RTT from `host111`) hosting the staging Raft follower, local `S3Sim`, and the joining replica.
- **`host171`:** Intel Core Ultra 5 225F (10c, 30 GiB RAM, SanDisk Optimus GX 7100 NVMe, `51.4 ms` RTT from `host111`) hosting the third Raft voter.

Across three fresh three-host clusters (zero cross-run deduplication, `16,384 / 16,384` keys verified on both paths):

- **Off-leader R2/S3 pipeline (local `S3Sim`):** Hydration reached **`343.7 MB/s`** median (`340.3 / 343.7 / 354.6 MB/s`, `726.5–760.5 ms`; `+8.6%` over `316.6 MB/s` before) and staging fell **`-27.6%`** (`453.4 -> 328.4 ms` median), with **`0` leader snapshot bytes**.
- **Leader-served P2P TCP baseline:** Over the cross-host link under active `c=16` `fsync=true` writes, streaming `256 MiB` directly from the leader contended with WAL `fsync` commits and Raft replication on `host111`'s disk and network stack. P2P hydration fell to **`5.7 MB/s`** median (`5.9 / 5.7 / 4.2 MB/s`, `44.4–61.5 s`, down from `529.8 MB/s` on single-host loopback), collapsing leader OLTP throughput **4.5×–4.6×** (`1,568.5–1,676.5 -> 351.5–360.6` writes/s in the two uncontended runs) and spiking leader p99 by **`+387.61%` to `+436.29%`** (`112.50–114.66 ms`). Compared with leader-served P2P TCP under active durable writes, local-simulator off-leader hydration ran **58–60× faster** (`343.7` vs `5.7 MB/s`) with **4.6–5.0× higher leader throughput** and **4.9–5.8× lower leader p99**.

Per-run three-host leader p99 latency also exposed a subtle hardware co-hosting effect. In uncontended Run 1, leader p99 dropped **`-16.23%`** (`23.07 -> 19.33 ms`, throughput `1,676.5 -> 1,806.0` writes/s), passing our `+2.0%` leader-p99 impact target. In uncontended Run 2 (the three-run aggregate median), leader p99 rose **`+9.65%`** (`21.38 -> 23.44 ms`, `+2.06 ms`), exceeding our `+2.0%` target even though leader p50 improved `-1.6%` (`8.80 -> 8.65 ms`), throughput climbed `+3.9%` (`1,568.5 -> 1,629.9` writes/s), and the leader served `0` snapshot bytes.

That `+2.06 ms` tail jitter came from squeezing three roles onto one machine: because the test lab has three hosts, `host185` simultaneously ran `host111`'s fast `1.31 ms` Raft quorum follower, in-memory `S3Sim`, and the joining replica on one server. While `S3Sim` stays in memory (zero disk writes) and follower staging only reads from `SharedDB`, the co-hosted joining replica hydrated `256 MiB` onto `host185`'s single NVMe drive alongside the quorum follower's WAL `fsync` writes, while staging reads and in-memory `S3Sim` shared `host185`'s CPU, memory bandwidth, and loopback TCP stack, briefly delaying Raft follower `fsync` acknowledgments at p99. In production deployments where R2 or S3 is external and the joining node runs on a separate host, the fast quorum follower takes no joiner NVMe write load or simulator loopback traffic.

Run 3 overlapped with unrelated background jobs on the shared test hosts, degrading even the pre-seeding baseline leader from `~1,620` writes/s (`22 ms` p99) down to `318.6` writes/s (`98.70 ms` p99, `+96.11%` during seeding). Even under that background contention, off-leader hydration still finished at `354.6 MB/s` (`726.5 ms`) with `0` leader snapshot bytes and `16,384 / 16,384` verified keys.

## Three-host horizontal scaling and transport allocation profiling

Using the same three-host cluster (`host111`, `host185` at `1.31 ms` RTT, and `host171` at `51.4 ms` RTT, with the benchmark client running on `host111`), we compared `24` sharded ranges (`8` primaries per host) against a `1`-range unsharded control led on `host111` (`c=64`, `fsync=true`, 5-run median, 3 s windows with live 15 s server `pprof` captures).

Replacing standard protobuf decoding on the hot Raft TCP receive path with a `protowire` slab unmarshaler (`transport/tcp.unmarshalRaftMessageFast`) reduced cumulative server `mallocs` across all three hosts by **`-20.4%` to `-22.7%`**. On `host185` and `host171`, total `alloc_space` stayed roughly flat because slab decoding trades many small per-entry heap allocations for fewer contiguous slab allocations holding the same message bytes:

- **`host111` (AMD Ryzen 7 9700X):** Total `mallocs` dropped **`-20.4%`** (`17.30M -> 13.78M`), `alloc_space` dropped **`-12.0%`** (`888.04 -> 781.25 MB`), and 15 s CPU samples dropped `3.00 -> 2.88 s` (`19.2%` of 1 core).
- **`host185` (Intel Core i5-11400F):** Total `mallocs` dropped **`-22.7%`** (`16.03M -> 12.39M`), `alloc_space` measured `696.34 -> 697.99 MB`, and CPU samples dropped `3.75 -> 3.68 s` (`24.5%` of 1 core).
- **`host171` (Intel Core Ultra 5 225F):** Total `mallocs` dropped **`-22.6%`** (`16.57M -> 12.84M`), `alloc_space` measured `696.88 -> 707.88 MB`, and CPU samples dropped `3.02 -> 2.93 s` (`19.5%` of 1 core).

Unsharded single-range write `p99` dropped **`-14.6%`** (`113.22 -> 96.73 ms` at `1,604.6` writes/s, `34.12 ms` p50). Across the 24-range sharded run, cluster throughput measured **`1,270.2` writes/s** (`46.67 ms` p50, `108.37 ms` p99; summing committed writes across the three hosts gives `424.17 + 422.50 + 423.50 = 1,270.17` writes/s, `0` errors, `0` lost), a **`0.79×`** ratio against the unsharded baseline rather than our `2.2×` three-node scaling target.

Live `pprof` profiles on all three hosts ruled out CPU or lock saturation (`~98%` idle CPU and `< 1%` mutex contention) and pinned the `0.79×` ratio to two structural properties of this three-host lab topology:

1. **Asymmetric link latency (`51.4 ms` vs `1.31 ms`):** In the unsharded control, both the client and the single primary sit on `host111`, closing a 2-of-3 Raft quorum over the `1.31 ms` link to `host185`. In the 24-range run, client workers on `host111` rotate across all 24 ranges (`8` led on `host171`), paying `51.4 ms` client RTT plus `51.4 ms` quorum RTT (`> 100 ms`) on every third write and pacing all three hosts in lockstep at `~423` writes/s each.
2. **Replication factor equal to node count (`RF=3` on `N=3`):** Every host holds all 24 replicas (`8` primary plus `16` follower) and commits 100% of cluster Raft entries into its single local `SharedDB` and `GroupWALStore`. Realizing our `2.2×` horizontal write scaling target requires either a symmetric `< 2 ms` three-host LAN (letting 24 independent Raft groups break single-leader serialization) or `N > RF` (such as 6–9 nodes at `RF=3`) so each node persists only a fraction of cluster writes.

## Current limits and next optimizations

Three measured gaps remain open after these optimizations:

- **Right-child WAL initialization during `fsync=true` splits:** Pre-allocating `R_right`'s `GroupWALStore` state before `ProposeSplitBarrier`, or moving `BootSplitRight`'s initial `HardState` sync outside the barrier window, is needed to bring `fsync=true` `SplitPause` p99 from `17.633 ms` down below our `5.0 ms` target.
- **Coalesced multi-group Raft heartbeats:** With 25 co-located Raft groups on `host111` (24 sharded data ranges plus the single unsharded control range), per-group `go.etcd.io/raft/v3` heartbeat handling (`sendHeartbeat`, `handleHeartbeat`, `hardState`) still accounts for roughly `10%` of `alloc_space`. Batching per-peer heartbeats across co-located groups on `TCPTransport` removes that per-group overhead.
- **Symmetric LAN, `N > RF`, and live object-store measurements:** Re-running the 24-range benchmark on a symmetric `< 2 ms` LAN or a 6-node `RF=3` cluster without the `51.4 ms` asymmetric link will measure horizontal scaling without WAN pacing. Separating the joining replica onto a fourth host and benchmarking against live Cloudflare R2 and AWS S3 endpoints will also replace the co-hosted `host185` `S3Sim` setup with end-to-end production object-store measurements.

## Related notes

Range splits, merges, and `SharedDB` density build directly on the WAL-only Raft quorum, `RWF_DSYNC` commit batching, `SafeTime` follower reads, and `TransferLeader` path covered in [sub-millisecond follower reads and fast leadership handoff in pure-Go disaggregated Raft](/blog/sub-millisecond-follower-reads-pure-go-raft). For how `treedb.dev/objstore` enforces immutable `<prefix>/objects/<sha256>` layouts, conditional manifest swaps, and fail-closed mark-and-sweep reclamation under concurrent readers, see [crash-safe snapshot publishing and mark-and-sweep GC on object storage](/blog/crash-safe-snapshot-publishing-and-gc), or visit [Distributed TreeDB](/distributed) for deployment modes and quickstart instructions.
