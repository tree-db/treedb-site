---
title: "Zero-copy B+Tree range splits and zero-leader-tax rebalancing with Cloudflare R2 and S3"
slug: zero-copy-btree-range-splits-and-r2-seeding
date: "2026-12-25T14:00:00Z"
author: "TreeDB Engineering"
summary: "How TreeDB packs 2,000 ranges into one SharedDB in 42.71 MiB incremental RSS, splits 128 MiB ranges with zero user-key copies, and hydrates joining replicas off-leader via R2 or S3 at 343.7 MB/s (3-host) to 642.3 MB/s (single-host)."
tags: [distributed, sharding, storage, performance]
canonical: "https://treedb.dev/blog/zero-copy-btree-range-splits-and-r2-seeding"
---

Scaling a distributed key-value or SQL database across hundreds or thousands of shards per node usually forces a painful storage tradeoff. Running a separate embedded storage engine for every shard multiplies open file descriptors, page caches, write buffers, and background compaction threads until OS limits become the ceiling. Prepending a shard ID to every key lets one engine host many shards, but turns every range split into a full rewrite of the right half of the keyspace. And when a hot shard rebalances onto a joining node, streaming a multi-hundred-megabyte snapshot directly off the active Raft leader saturates the leader's disk and network I/O right when client traffic is highest.

`github.com/tree-db/treedb-distributed` avoids all three traps in pure Go (`CGO_ENABLED=0`). Each node hosts up to thousands of contiguous key ranges inside a single ordered `*treedb.DB` (`SharedDB`) and one shared `safekeeper.Engine` without per-range key prefixes. Because user keys remain at their natural sorted positions in the B+Tree, splitting or merging a range commits a single metadata barrier (`SplitBarrier` or `MergeBarrier`) with zero user-key copies. When nodes rebalance, bare-metal clusters can stream snapshots peer-to-peer over TCP with zero object-store dependency, or opt into content-addressed Cloudflare R2 (`$0` egress) or AWS S3 snapshots staged by a follower so the active OLTP leader serves zero snapshot bytes.

## One ordered B+Tree per node instead of a database per shard

A sharded storage node has three ways to lay out ranges on disk:

1. **One database instance per shard:** Keeps per-range snapshots simple, but opens a full set of WAL files, slab files, memtables, and compaction workers per shard. At 2,000 shards per node, file descriptors and cache fragmentation dominate before user data does.
2. **Shard-prefixed keys in one database:** Bounds file descriptors and caches, but embedding a mutable shard ID in every key forces a split of `[A, Z)` at `M` to copy every key in `[M, Z)` to a new prefix and delete the old entries.
3. **One unified ordered keyspace (`SharedDB`) with range-bounded hosts:** Keeps all user keys in natural lexicographical order inside a single `*treedb.DB`. Range ownership lives in Raft-replicated `RangeDescriptor` metadata (`[StartKey, EndKey)` with a monotonic `RangeEpoch`), and `virtuallog.PartitionHost` enforces range boundaries on apply and read paths.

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

- **Mount time (8 workers):** Dropped **2.02×**, from `980.3 ms` to **`486.0 ms`** (`0.24 ms/range`).
- **Incremental RSS:** Calling `debug.FreeOSMemory()` before both baseline and post-mount `/proc/self/status` `VmRSS` samples yielded `56.16 MiB` baseline and **`98.87 MiB`** final RSS (`-32.4 MiB` below the `131.27 MiB` un-scavenged repeat RSS before optimization), for **`42.71 MiB` incremental RSS** (`21.9 KiB/range`, **12.0× under** the `512 MiB` budget) and **`39.86 MiB`** live Go `HeapAlloc` (`20.4 KiB/range`).
- **Open file descriptors (`/proc/self/fd`):** Rose from **`7` to `19`** (`+12` FDs total across 2,000 ranges, **6.7× under** the `< 128` limit and well inside `ulimit -Hn=1024`).
- **Goroutines and lock-free routing:** Active goroutines stayed flat at **`22`** (`0.011/range`), lock-free `RangeCache.Lookup` (`atomic.Pointer` binary search over `R=2,000`) completed in **`24.8 ns/op`** with `0 allocs/op`, and probe writes across `256` active ranges passed with **`0` errors** and 100% readback verification.

## O(1) range splits and merges with zero user-key copies

Because `SharedDB` never embeds a range ID into user keys, cutting a `128 MiB` range into two halves does not move or rewrite a single user key in TreeDB.

An online split of `R_parent` (`[A, Z)`) at `splitKey = M` proceeds through four steps:

1. **Commit the split barrier:** `SplitCoordinator.AdminSplit` proposes a `SplitBarrierPayload` through `PartitionHost.ProposeSplitBarrier` on `R_parent`'s Raft log.
2. **Apply metadata in place:** Applying `SplitBarrier` shrinks `R_parent` to `[A, M)`, increments its `RangeEpoch`, and records the pending right-child descriptor. Every existing key in `[M, Z)` remains untouched in the B+Tree.
3. **Boot the right child:** `BootSplitRight` mounts `R_right` (`[M, Z)`) onto the same `SharedDB` with its own Raft group in `safekeeper.Engine`, and `RangeCache` publishes the updated descriptor snapshot atomically.
4. **Heal stale writers automatically:** Any in-flight writer targeting `R_parent` with a key `>= M` receives a `RangeEpochMismatchError` carrying the updated `RangeBoundsDescriptor`, refreshes `RangeCache`, and retries on `R_right`.

Adjacent ranges merge through the symmetric `AdminMerge` and `ProposeMergeBarrier` path. `R_right` freezes and drains to its sealed `(RightSealedEpoch, RightSealedIndex)` watermark (returning retryable `ErrRightRangeNotDrained` if a replica lags), then `R_left` commits a `MergeBarrier` expanding its upper bound over `R_right`'s existing keys in place without copying user data.

Live `block.pprof` profiling during concurrent splits exposed one subtle router stall that dominated tail latency before optimization. When a writer refreshed `RangeCache` immediately after `SplitBarrier` committed and targeted `R_right` during the sub-millisecond window before `LocalHost` finished registering the right child, `gateway.(*Router).submitReplicated` fell straight into a `10 ms` remote-forwarding retry backoff (`retryBackoff`), accounting for **`10.23 s`** (`3.23%`) of `block.pprof`. Adding sub-millisecond local mount re-checks (`localMountBackoffs`: `100 µs`, `250 µs`, `500 µs`, `1 ms`) before escalating to remote retry backoff eliminated `submitReplicated` from the top-12 `block.pprof` entries (`< 0.5%`).

On `host171` (5-run median, pre-seeded with `104,857` × `1,280 B` keys = `128.0 MiB` on `SharedDB`, hammered by `c=64` concurrent `gateway.RangeRouter.SubmitKey` writers during `31` cascading `AdminSplit` cuts from `1` to `32` ranges plus `4` live `AdminMerge` transitions from `32` to `28`, with 100% readback and Porcupine linearizability verification):

- **Buffered WAL (`fsync=false`):** `SplitPause` p99 dropped **23.2%** from `2.695 ms` to **`2.069 ms`** (`0.288 ms` p50, **2.4× under** the `< 5.0 ms` target), p999 dropped **3.20×** (`10.833 -> 3.389 ms`), max pause dropped **4.36×** (`14.819 -> 3.402 ms`), `AdminSplit` p99 dropped from `3.450 ms` to **`2.133 ms`** (`0.791 ms` p50), and `MaxCommitGapMS` fell **16.1×** from `13.553 ms` down to **`0.842 ms`**. Steady write p99 improved from `1.915 ms` to **`1.615 ms`** (`0.255 ms` p50, `167,443.9` writes/s, `88,787` verified writes, `0` lost, `0` failed, `177,574` Porcupine ops `ok`). `SplitBarrier` apply took `0.041 ms` p50 / `1.332 ms` p99, and `MergePause` p99 measured `30.888 ms` (`0.310 ms` p50).
- **Durable NVMe WAL (`fsync=true`):** Throughput jumped **`+68.9%`** from `26,177.6` to **`44,220.9` writes/s** (`28,727` verified writes, `0` lost, `0` failed, `57,454` Porcupine ops `ok`), steady write p99 halved from `13.081 ms` to **`6.534 ms`** (`1.025 ms` p50), `SplitPause` p999 dropped **3.46×** (`123.166 -> 35.584 ms`, max `156.797 -> 37.035 ms`), `MergePause` p99 dropped **2.51×** (`11.192 -> 4.466 ms`, `1.191 ms` p50), `AdminSplit` p99 dropped **3.22×** (`126.909 -> 39.428 ms`, `4.415 ms` p50), and `MaxCommitGapMS` dropped **4.65×** (`91.532 -> 19.691 ms`). `SplitBarrier` apply itself took **`0.025 ms` p50 / `0.091 ms` p99**.

With `fsync=true`, `SplitPause` p99 still stands at **`17.633 ms`** (`1.220 ms` p50; vs `15.956 ms` before) rather than under `5 ms`. That pause does not come from key copying; it comes from `BootSplitRight` synchronously creating and `fsync`ing the right child's initial `GroupWALStore` `HardState` while queued behind `c=64` concurrent NVMe writers.

## Zero-S3 P2P rebalancing vs opt-in off-leader R2 and S3 hydration

Rebalancing a range onto a new replica requires transferring its point-in-time key-value state before replaying the Raft WAL tail. TreeDB supports two modes behind the same `node.RangeSeeder` and `virtuallog.ObjStoreRangeSnapshotSource` interface:

- **Zero-S3 bare-metal default:** An object store is never required. When `Backend` is `nil`, joining nodes stream range snapshots directly over peer-to-peer TCP from an existing replica so bare-metal and air-gapped clusters operate with zero external storage dependencies.
- **Opt-in off-leader Cloudflare R2 or AWS S3 seeding:** When an `objstore.Backend` is configured, a Raft **follower** stages a rate-paced range snapshot into content-addressed immutable chunks under `<prefix>/objects/<sha256>` (`256 KiB` target chunk size) and publishes a CAS-fenced manifest at `<prefix>/ranges/<rangeID>/manifest.json`. Joining replicas hydrate those chunks in parallel (`8` concurrent fetch workers by default) and catch up the trailing WAL delta over Raft, so the active OLTP leader serves **0 snapshot bytes**. On Cloudflare R2 (`$0` egress), multi-replica fan-out also incurs zero object-store egress charges.

```text
Zero-S3 P2P TCP baseline:
  Clients ---> Leader (OLTP + 256 MiB snapshot stream) ===TCP===> Joiner
               [leader disk & NIC contend with writes]

Opt-in off-leader R2 / S3 seeding:
  Clients ---> Leader (OLTP only · 0 snapshot bytes served)
                  | Raft WAL
                  v
              Follower ---stage 256 KiB chunks---> R2 / S3 (objects/<sha256>)
                                                       |
                                              8 parallel GETs
                                                       v
                                                    Joiner (+ Raft WAL tail)
```

Pooling chunk buffers inside `virtuallog/range_objstore.go` via `sync.Pool` (`256 KiB` default, `1 MiB` pooled cap) cut `io.ReadAll` cumulative `alloc_space` by **`-48.7%`**, from `1,170.1 MB` (`9.56%`) down to **`600.3 MB`** (`5.11%`).

Both paths were benchmarked on `256 MiB` ranges (`16,384` keys, `fsync=true`, `c=16` continuous OLTP writers, unique `runNonce` per invocation, and 100% key verification on both S3 and P2P joiners).

On single-host `host171` (`256 MiB`, `fsync=true`), S3/R2 hydration throughput rose **`+80.3%`** from `356.2 MB/s` (`746.4 ms`) to **`642.3 MB/s`** (`411.4 ms`), staging time fell **`-21.0%`** (`385.8 -> 304.9 ms`), and leader OLTP p99 during hydration measured **`6.169 ms`** (`14,088` writes/s) versus `9.819 ms` (`8,944` writes/s) baseline (**`-37.18%`** p99 delta), with **`0` leader snapshot bytes** and **`16,384 / 16,384` keys verified** on both S3 and P2P. Under P2P TCP on the same host, leader p99 rose `+17.59%` to `11.547 ms` at `529.8 MB/s`.

Across the three-host bare-metal cluster (`host111` OLTP leader, `host185` staging follower plus local `S3Sim` and joiner, `host171` third voter; 3 fresh clusters with zero cross-run deduplication):

- **S3/R2 off-leader hydration:** Reached **`343.7 MB/s`** median (`340.3 / 343.7 / 354.6 MB/s`, `726.5–760.5 ms`; `+8.6%` over `316.6 MB/s` before) and staging dropped **`-27.6%`** (`453.4 -> 328.4 ms` median), with **`0` leader snapshot bytes** and **`16,384 / 16,384` keys verified** on both S3 and P2P.
- **P2P TCP baseline:** Streamed at **`5.7 MB/s`** median (`5.9 / 5.7 / 4.2 MB/s`, `44.4–61.5 s`). Serving that stream off `host111` collapsed leader OLTP throughput **4.5×–4.6×** (from `1,568.5–1,676.5` down to `351.5–360.6` writes/s in the two uncontended runs) and spiked leader p99 by **`+387.61%` to `+436.29%`** (`112.50–114.66 ms`). Relative to P2P TCP, off-leader S3/R2 hydrated **58–60× faster** (`343.7` vs `5.7 MB/s`) with **4.6–5.0× higher leader throughput** and **4.9–5.8× lower leader p99**.
- **Per-run 3-host leader p99 behavior:** Uncontended Run 1 cut leader p99 by **`-16.23%`** (`23.07 -> 19.33 ms`, `1,676.5 -> 1,806.0` writes/s), passing the `< +2.0%` target. Uncontended Run 2 (the 3-run aggregate median) recorded **`+9.65%`** p99 delta (`21.38 -> 23.44 ms`, `+2.06 ms`), exceeding `< +2.0%` even though leader p50 improved `-1.6%` (`8.80 -> 8.65 ms`), throughput climbed `+3.9%` (`1,568.5 -> 1,629.9` writes/s), and the leader served `0` snapshot bytes. In a three-machine cluster, `host185` simultaneously hosted `host111`'s fast `1.31 ms` Raft quorum follower (`node-2`), `S3Sim`, and the hydrating joiner (`node-4`) on one NVMe drive; burst writes from staging, S3 simulation, and hydration briefly delayed `host185`'s Raft follower `fsync` acknowledgment by ~2 ms at p99. Run 3 ran after the compute lease window ended (`13:17:32Z`) under concurrent host activity, degrading even the pre-seeding baseline leader from `~1,620` writes/s (`22 ms` p99) to `318.6` writes/s (`98.70 ms` p99, `+96.11%` during seeding), though S3 hydration still completed at `354.6 MB/s` (`726.5 ms`) with `0` leader bytes and `16,384 / 16,384` verified keys. In production clusters where R2 or S3 is external and the joining node is a distinct host, the quorum follower incurs no joiner or object-store NVMe contention.

## Three-host horizontal scaling and transport allocation profiling

To evaluate multi-host sharded write scaling and server-side allocation costs, we ran `24` ranges (`8` primaries per host across `host111`, `host185`, and `host171`) against a `1`-range unsharded control on `host111` (`c=64`, `fsync=true`, 5-run median, 3 s windows with live 15 s server `pprof` captures).

Replacing standard protobuf decoding on the hot Raft TCP receive path with a `protowire` slab unmarshaler (`transport/tcp.unmarshalRaftMessageFast`) reduced cumulative server `mallocs` across all three hosts by **`-20.4%` to `-22.7%`**:

- **`host111` (Node 1, AMD Ryzen 7 9700X):** Total `mallocs` dropped **`-20.4%`** (`17.30M -> 13.78M`), `alloc_space` dropped **`-12.0%`** (`888.04 -> 781.25 MB`), and 15 s CPU samples moved from `3.00 s` to **`2.88 s`** (`19.2%` of 1 core).
- **`host185` (Node 2, Intel Core i5-11400F):** Total `mallocs` dropped **`-22.7%`** (`16.03M -> 12.39M`), with `alloc_space` at `697.99 MB` (was `696.34 MB`) and CPU samples at **`3.68 s`** (`24.5%` of 1 core, was `3.75 s`).
- **`host171` (Node 3, Intel Core Ultra 5 225F):** Total `mallocs` dropped **`-22.6%`** (`16.57M -> 12.84M`), with `alloc_space` at `707.88 MB` (was `696.88 MB`) and CPU samples at **`2.93 s`** (`19.5%` of 1 core, was `3.02 s`).

Unsharded single-range write `p99` dropped **`-14.6%`**, from `113.22 ms` to **`96.73 ms`** (`1,604.6` writes/s, `34.12 ms` p50). Across the 24-range sharded run, cluster throughput measured **`1,270.2` writes/s** (`46.67 ms` p50, `108.37 ms` p99; exact success-only per-host sum `424.17 + 422.50 + 423.50 = 1,270.17` writes/s, `0` errors, `0` lost), a **`0.79×`** ratio against the unsharded baseline rather than the `>= 2.2×` multi-host target.

Live `pprof` profiles on all three hosts ruled out CPU or lock bottlenecks (`~98%` idle CPU and `< 1%` mutex contention) and pinned the `0.79×` ratio to two structural properties of this 3-host lab topology:

1. **Asymmetric link latency (`51.4 ms` vs `1.31 ms`):** `host111 <-> host185` sits at `1.31 ms` LAN RTT, whereas `host111 <-> host171` sits at `51.4 ms` RTT. The unsharded control places its single primary on `host111` and closes its 2-of-3 Raft quorum over the `1.31 ms` link to `host185`. In the 24-range run, client workers rotate across all 24 ranges (`8` led on `host171`), paying `51.4 ms` client RTT plus `51.4 ms` quorum RTT (`> 100 ms`) on every third write and pacing all three hosts in lockstep at `~423` writes/s each.
2. **Replication factor equal to node count (`RF=3` on `N=3`):** Every host holds all 24 replicas (`8` primary plus `16` follower) and commits 100% of cluster Raft entries into its single local `SharedDB` and `GroupWALStore`. Realizing `>= 2.2×` horizontal write scaling requires either a symmetric `< 2 ms` 3-host LAN (so 24 independent Raft groups break single-leader serialization) or `N > RF` (such as 6–9 nodes at `RF=3`) so each node persists only a fraction of cluster writes.

## Current limits and next optimizations

Three measured gaps remain open after these optimizations:

- **Right-child WAL initialization during `fsync=true` splits:** Pre-allocating `R_right`'s `GroupWALStore` state before `ProposeSplitBarrier`, or moving `BootSplitRight`'s initial `HardState` sync outside the barrier window, is needed to bring `fsync=true` `SplitPause` p99 from `17.633 ms` down below `5 ms`.
- **Coalesced multi-group Raft heartbeats:** At 25 co-located Raft groups, per-group `go.etcd.io/raft/v3` heartbeat handling (`sendHeartbeat`, `handleHeartbeat`, `hardState`) still accounts for roughly `10%` of `alloc_space`. Batching per-peer heartbeats across co-located groups on `TCPTransport` removes that per-group overhead.
- **Symmetric LAN and `N > RF` cluster measurements:** Re-running the 24-range horizontal scaling benchmark on a symmetric `< 2 ms` LAN or a 6-node `RF=3` cluster without the `51.4 ms` asymmetric link will measure horizontal scaling without WAN pacing, and separating the joining replica and object store from the fast quorum follower onto a fourth host will eliminate the co-hosted `host185` NVMe p99 jitter observed during Run 2 of 3-host seeding.

## Related notes

Range splits, merges, and `SharedDB` density build directly on the WAL-only Raft quorum, `RWF_DSYNC` commit batching, `SafeTime` follower reads, and `TransferLeader` path covered in [sub-millisecond follower reads and fast leadership handoff in pure-Go disaggregated Raft](/blog/sub-millisecond-follower-reads-pure-go-raft). For how `treedb.dev/objstore` enforces immutable `<prefix>/objects/<sha256>` layouts, conditional manifest swaps, and fail-closed mark-and-sweep reclamation under concurrent readers, see [crash-safe snapshot publishing and mark-and-sweep GC on object storage](/blog/crash-safe-snapshot-publishing-and-gc), or visit [Distributed TreeDB](/distributed) for deployment modes and quickstart instructions.
