---
title: "Multi-region active-active without the 3× compute tax: geo-pinned ranges, WAL-only witnesses, WAN muxing, and R2 DR"
slug: multi-region-active-active-wal-witnesses-and-r2-dr
date: "2026-12-25T18:00:00Z"
author: "TreeDB Engineering"
summary: "How TreeDB combines geo-pinned ranges (4.65 ms p50 writes), Raft learners (0.008–0.039 ms p99 reads), WAL-only witnesses (89.0% less disk, 0 TreeDB dirs), WAN muxing, and 3.080 s S3/R2 DR cutover. Measured over an emulated WAN (80/150/170 ms RTT) and local S3 simulator."
tags: [distributed, multi-region, replication, reliability]
canonical: "https://treedb.dev/blog/multi-region-active-active-wal-witnesses-and-r2-dr"
---

Running a strongly consistent database across North America, Europe, and Asia usually forces engineers to pick which operational tax they are willing to pay. Putting Raft voters across three oceans pushes every write behind an 80 to 170 ms round-trip. Serving global reference tables from a single primary region imposes 80 to 150 ms round-trips on remote readers, while expanding voting quorums across regions slows down every update. Running full B+Tree compute engines in three regions just to survive a regional outage multiplies compute and storage spend by 3× even when the third region only breaks Raft ties. Streaming multi-hundred-megabyte snapshots over the same WAN TCP socket as Raft heartbeats causes head-of-line blocking and spurious leader elections. And if an entire primary region and its object store go dark together, recovering dozens of ranges without torn cross-shard transactions often requires manual reconciliation.

`github.com/tree-db/treedb-distributed` addresses all five multi-region problems in pure Go (`CGO_ENABLED=0`) by combining geo-pinned range placement, non-voting regional Raft learners with `SafeTime` closed timestamps, disaggregated WAL-only tie-breaker witnesses, dual-lane WAN priority stream multiplexing, and CAS-fenced S3/R2 disaster recovery.

All multi-region measurements below ran on a single bare-metal Linux server (AMD Ryzen 7 9700X, 8 cores / 16 threads, 29 GiB RAM, Samsung SSD 990 EVO 2 TB NVMe, Go 1.26.0, `CGO_ENABLED=0`), auditing `tree-db/treedb-distributed@362dec21c5ad` (with CLI and package interfaces verified at `a7e049c1`) and `treedb.dev@417026ad`. Unless noted otherwise, every result is a 5-run median with real WAL `fsync=true`, and diagnostic `cpu.pprof`, `alloc_space.pprof`, `mutex.pprof`, and `block.pprof` profiles were captured in a separate unmixed pass. Inter-region WAN latencies (`us-east <-> eu-central = 80 ms`, `us-east <-> ap-northeast = 150 ms`, `eu-central <-> ap-northeast = 170 ms`, intra-region loopback `0 ms`) are emulated on one host using per-directed-link FIFO propagation delay and a shared-bandwidth loopback TCP bottleneck proxy (`128 MiB/s`, `80 ms` RTT). Disaster-recovery cutover runs against two local in-memory TCP HTTP/1.1 `S3Sim` servers (`4.0 ms` PUT / `2.0 ms` GET), not live AWS S3 or Cloudflare R2 over public WAN.

## Geo-pinned active-active writes in all three regions under 5 ms

A global application handling orders in `us-east`, `eu-central`, and `ap-northeast` does not need a Tokyo checkout to wait on a consensus quorum in Virginia. In `controlplane`, every node carries a hierarchical failure-domain `Locality` (`[]LocalityTier`, parsed via `ParseLocality("region=us-east,zone=us-east-1a")`), and tables or databases declare one of four placement modes (`REGIONAL`, `REGIONAL_BY_ROW`, `GLOBAL`, or `MULTI_REGION`) paired with `ZONE` or `REGION` survival goals.

When an operator configures a table with `gateway.ApplyLocalityDDL("ALTER TABLE orders SET LOCALITY REGIONAL BY ROW AS region_code")`, two control-plane steps keep every region's writes local:

1. **Zero-copy region-prefix splits:** `rangedir.EnsureRegionPrefixSplits` executes `O(1)` `SplitBarrier` cuts at the canonical half-open key spans `[orders/ap-northeast/, orders/ap-northeast0)`, `[orders/eu-central/, orders/eu-central0)`, and `[orders/us-east/, orders/us-east0)` (`6` splits across the three regions), tagging each `RangeDescriptor` with its `HomeRegion` without copying user keys.
2. **Geo-pinned quorum placement and follow-the-workload:** `controlplane.PlanGeoPinnedPlacement` pins all three Raft voters and the leaseholder inside each range's `HomeRegion` across distinct zones under `SURVIVE ZONE`, eliminating cross-region Raft hops on commit. Under `SURVIVE REGION`, the same planner anchors `2` voters and the leaseholder in `HomeRegion`, `2` voters in the nearest healthy compute region ranked by `RegionRTTMatrix`, and `1` WAL-only witness in a third region so writes commit in one shortest-WAN RTT. For ranges without fixed home pinning, `controlplane.PlanFollowTheWorkload` migrates leaseholder and voter affinity once a single origin region sustains at least `70%` of write traffic (`DefaultFollowWorkloadDominanceRatio = 0.70`, `DefaultFollowWorkloadMinQPS = 1.0`) over a `10 m` window (`DefaultFollowWorkloadWindow`).

```text
  us-east clients             eu-central clients           ap-northeast clients
         |                             |                             |
         v                             v                             v
  [orders/us-east/*]          [orders/eu-central/*]        [orders/ap-northeast/*]
  3 local voters + leader     3 local voters + leader      3 local voters + leader
  4.65 ms p50 · 0 WAN hops    4.65 ms p50 · 0 WAN hops     4.65 ms p50 · 0 WAN hops
         |                             |                             |
         +-------- 80 ms RTT ----------+-------- 170 ms RTT ---------+
         +----------------------- 150 ms RTT ------------------------+
```

We ran three live 3-node `SURVIVE ZONE` Raft `Safekeeper` quorums and `PartitionHost` instances concurrently across all three regions (`1,000` writes per region) over the emulated `80 / 150 / 170 ms` WAN matrix, routing every timed write through `RangeCache` after `EnsureRegionPrefixSplits` (`6` splits applied) and verifying `PlanFollowTheWorkload` migration on an `85%` `eu-central` workload:

- **Durable NVMe local writes (`fsync=true`, 5-run median, `c=3`, 1 writer per region):** `us-east` achieved **`4.65 ms` p50 / `5.51 ms` p99**, `eu-central` achieved **`4.65 ms` p50 / `5.76 ms` p99**, and `ap-northeast` achieved **`4.65 ms` p50 / `5.44 ms` p99** at `640.6 ops/s` aggregate with **`0` cross-region Raft hops**.
- **Unpinned cross-region comparator:** Cross-region writes over the same WAN matrix measured **`83.48 ms` p50** (`eu-central -> us-east`) and **`156.72 ms` p50** (`ap-northeast -> us-east`), making local geo-pinned writes **`18.0×` to `33.7×` faster**.
- **Buffered WAL active-active companion (`fsync=false`, 1-run, `c=12`, 4 writers per region):** Aggregate throughput reached **`2,459.8 ops/s`** (`4.86–4.87 ms` p50 / `5.56–5.88 ms` p99 across all three regions, `0` cross-region hops, versus `82.48 ms` and `155.49 ms` cross-region comparators).
- **Single-NVMe saturation diagnostic (`fsync=true`, `c=12`):** Because all three simulated regions share one physical NVMe drive on the test server, running 12 simultaneous `fsync=true` writers builds an artificial single-SSD queue (`21.30–21.40 ms` p50 / `30.45–30.74 ms` p99, `556.7 ops/s`, still `0` cross-region hops). Running 1 active writer per region (`c=3`) isolates true local-RTT `fsync=true` latency without single-drive contention.
- **Library vs standalone daemon boundary:** Hierarchical `controlplane.Locality`, `gateway.ApplyLocalityDDL`, `rangedir.EnsureRegionPrefixSplits`, `controlplane.PlanGeoPinnedPlacement`, and `controlplane.PlanFollowTheWorkload` are implemented and verified in the Go control-plane, rangedir, and gateway packages. The standalone `treedb-node` and `treedb-safekeeper` binaries currently expose `-az` for availability-zone labels and do not yet accept a `-locality` CLI flag.

## Global tables with sub-millisecond local reads everywhere

Reference tables such as product catalogs, feature flags, and currency rates are read continuously in every region and updated far less often. Replicating them across three voting regions slows down writes, while serving linearizable reads back to a single primary region forces `80 ms` to `150 ms` WAN round-trips on every lookup.

Setting `ALTER TABLE catalog SET LOCALITY GLOBAL` keeps the `3` Raft voters in the primary region (`us-east`) and attaches non-voting Raft Learners in `eu-central` (`80 ms` RTT) and `ap-northeast` (`150 ms` RTT). Learners receive the Raft commit stream asynchronously without expanding quorum size or affecting write availability, and each region's `PartitionHost` advances its local `SafeTime` frontier from piggybacked Raft heartbeat metadata so `ReadBoundedStaleness` serves verified point reads directly out of local TreeDB memory and disk.

Across `5,000` verified reads per region (5-run median, `fsync=true`):

- **`us-east` (primary voter, `0 ms` RTT):** **`0.001 ms` p50 / `0.008 ms` p99** at **`2,021,701.8 ops/s`**, `0` WAN read RPCs.
- **`eu-central` (non-voting learner, `80 ms` RTT):** **`0.002 ms` p50 / `0.029 ms` p99** at **`1,153,223.5 ops/s`**, `0` WAN read RPCs.
- **`ap-northeast` (non-voting learner, `150 ms` RTT):** **`0.002 ms` p50 / `0.039 ms` p99** at **`1,125,742.3 ops/s`**, `0` WAN read RPCs.
- **WAN linearizable comparator and isolation proof:** A linearizable `ReadLinearizable` probe from `eu-central` across the `80 ms` WAN link (`4` samples) measured **`81.18 ms` p50** (`2,080×` slower than the `0.039 ms` worst-region learner p99). Every region also passed reads with the WAN transport link to the primary blocked, confirming zero hidden RPCs to the primary.
- **Read-path `pprof` breakdown:** Separate profiling recorded `< 2.3 ms` of mutex wait during active reads (`13.76 ms` total including `11.48 ms` in `CloseLocalOnly` teardown) and zero WAN or Raft CPU on the read path (`caching.(*DB).Get` took `43.8%` and `PartitionHost.readBoundedStaleness` took `37.5%`).

## Surviving a full-region outage with a zero-TreeDB WAL-only witness

To survive the sudden loss of an entire cloud region without manual intervention, a Raft group needs voting members in at least three distinct regions so two surviving regions still hold a majority. In coupled storage-plus-Raft databases, placing full replicas in three regions forces operators to run a third region of B+Tree storage engines, page caches, and background compaction even if no application traffic runs in that third region.

Because `treedb-distributed` decouples its `Safekeeper` WAL consensus layer from `PartitionHost` compute engines, `ALTER DATABASE ledger SURVIVE REGION FAILURE` (solved by `controlplane.SolvePlacementPolicy` and verified by `ValidatePlacementPlan`) deploys a `2+2+1` topology: `2` compute plus `Safekeeper` voters in `us-east`, `2` compute plus `Safekeeper` voters in `eu-central`, and `1` WAL-only `Safekeeper` witness (`NodeRoleSafekeeper`) in `ap-northeast`.

```text
  us-east (2 voters)            eu-central (2 voters)         ap-northeast (1 witness)
  [TreeDB + Safekeeper]         [TreeDB + Safekeeper]         [Safekeeper WAL only]
  [TreeDB + Safekeeper]         [TreeDB + Safekeeper]         0 TreeDB dirs · 512 KiB
        |  (100% region killed mid-flight)                          |
        X  ====================== Epoch 1 -> Epoch 2 ===============+
                                  3-of-5 quorum survives (eu-central 2 + witness 1)
                                  PromoteToPrimary in 4,680.3 ms · 0 lost txns
```

The witness stores raw Raft WAL frames only. It never opens a `*treedb.DB` handle, never builds B+Tree pages, and never runs compaction. To test both witness resource footprint and failover correctness under live faults, we booted a `5`-node `2+2+1` cluster (`fsync=true`, `TickInterval = 25 ms`, `HeartbeatTick = 2`, `ElectionTick = 14` tuned for the `170 ms` worst-case `eu-central <-> ap-northeast` RTT) and drove a combined `rw-register` and `list-append` Jepsen `Elle` transactional workload while injecting an asymmetric WAN partition followed by a complete kill of both `us-east` nodes:

- **Zero-TreeDB witness resource footprint (5-run median):** The `ap-northeast` witness opened **`0` TreeDB directories** and **`0` `*treedb.DB` handles**, compared with `4` full TreeDB compute nodes. Witness disk usage totaled **`524,288 B` (`512 KiB`)** versus **`4,750,164 B` (`4.53 MiB`)** average per compute node, cutting third-region storage footprint by **`89.0%`**.
- **Full-region blackout failover:** After killing both `us-east` nodes mid-flight, the surviving `eu-central` compute pair plus the `ap-northeast` WAL-only witness formed a `3`-of-`5` majority and promoted `eu-central` via `Epoch 1 -> Epoch 2` `PromoteToPrimary` in **`4,680.3 ms`**.
- **Zero lost commits and Jepsen `Elle` verification:** The cluster committed **`80`** transactions before the kill and **`168`** after failover (**`248` committed**, `4` ambiguous `:info` outcomes with retired client processes, `4` nemesis events during the workload), with **`0` lost committed transactions** and **`0` Jepsen `Elle` anomalies** across `G0`, `G1a`, `G1b`, `G1c`, `G-single`, `G2`, and `strict-1SR`, producing a validated **`510`-line** EDN history.

## Dual-lane WAN priority stream muxing under a 256 MiB snapshot flood

When a multi-region node streams a Raft snapshot (`MsgSnap`) or large catch-up batch across a `1 Gbps` (`128 MiB/s`) transoceanic link, a single shared TCP connection creates severe head-of-line blocking. Megabytes of bulk payload sit ahead of `100`-byte Raft heartbeats inside both user-space send queues and the kernel TCP send buffer (`SO_SNDBUF`). Once heartbeat jitter exceeds the election timeout, healthy followers start campaigning and destabilize the cluster.

Enabling `TCPConfig{EnableWANLanes: true}` in `transport/tcp` activates `MultiLanePeerPool`, which opens two independent persistent TCP/mTLS sockets per remote peer and classifies every Raft message via `ClassifyRaftMessage`:

- **Express socket (`TCP_NODELAY`, `512 KiB` default `SO_SNDBUF` hint):** Drains `ClassControl` (heartbeats, `SafeTime` probes, votes, `ReadIndex`, `MsgTransferLeader`) from a bounded non-droppable priority ring (default `2,048` frames) ahead of `ClassOLTP` (foreground `MsgProp`, `MsgApp` up to `64 KiB`, and `MsgAppResp`).
- **Bulk socket (`4 MiB` high-BDP buffer hint):** Carries `ClassBulk` (`MsgSnap` and payloads above `64 KiB`) paced by `BulkPacer` in `<= 64 KiB` chunks through an RTT-aware token bucket. When observed `ClassControl` RTT exceeds `2.0×` baseline EWMA RTT (`DefaultPacerCongestionRatio = 2.0`), the pacer halves bulk rate (`DefaultPacerBackoffFactor = 0.5`) down to a `12.5%` liveness floor (`DefaultPacerMinRateFraction = 0.125`), and resumes additive recovery (`+12.5%` per healthy sample) once control RTT drops back to `<= 1.5×` baseline (`DefaultPacerRecoveryRatio = 1.5`).

```text
  Outbound Raft Frames (64 groups)
         |
   ClassifyRaftMessage
         |
         +---> [ClassControl ring (priority 1)] --+
         |                                        +--> Express TCP/mTLS (TCP_NODELAY)
         +---> [ClassOLTP queue  (priority 2)] ---+    ctrl jitter 2.00 ms p99 · 0 drops
         |
         +---> [ClassBulk queue] --> BulkPacer (<=64 KiB chunks, 80 MiB/s cap)
                                         +-----------> Bulk TCP/mTLS (4 MiB BDP)
                                                       256.00 MiB @ 78.9 MiB/s
```

We evaluated WAN stream isolation across `64` Raft groups over a loopback TCP bottleneck proxy enforcing `80 ms` RTT (`40 ms` each way) and `128 MiB/s` shared pipe bandwidth, capping `ClassBulk` at `80 MiB/s` via `BulkPacer` while flooding `256.00 MiB` of `MsgSnap` frames alongside continuous `10 ms` heartbeats (`150 ms` election deadline) and `1 KiB` foreground OLTP probes (5-run median):

- **Control-plane stability and jitter:** Across **`20,544` received heartbeats**, the dual-lane transport recorded **`0` spurious elections**, **`0` control drops**, and **`0` decode errors**. `ClassControl` queueing jitter stayed at **`1.17 ms` p50 / `2.00 ms` p99**, which is **`30.2×` lower tail jitter** than the single-lane FIFO comparator (`EnableWANLanes: false`, `8.00 MiB` diagnostic burst), whose control jitter spiked to **`60.47 ms` p99**.
- **OLTP write isolation and bulk throughput:** `ClassBulk` delivered **`256.00 MiB`** at **`78.9 MiB/s`** (`268,619,649` paced bytes, `0` congestion events). Foreground `ClassOLTP` write latency moved from `81.28 ms` p50 / `81.44 ms` p99 baseline to **`81.26 ms` p50 / `82.38 ms` p99** during the flood, a **`+1.16%` p99 delta**.
- **Transport `pprof` audit:** `mutex.pprof` measured **`0.00 ms`** mutex contention inside `MultiLanePeerPool` and `BulkPacer` (`1.69 ms` total Go runtime mutex delay, `1.63 ms` in GC). However, `alloc_space.pprof` (`889.04 MB` total) flagged **`TCPTransport.sendScoped` allocating `321.05 MB` (`36.1%`)** while marshaling `256 MiB` of `MsgSnap` frames, making protobuf marshal buffer pooling the clearest optimization target on the bulk path.

## Surviving total quorum loss with S3/R2 disaster recovery under 10 seconds

Even a multi-region Raft cluster can face a simultaneous catastrophe: an entire primary region loses quorum while its primary object-store endpoint returns HTTP `503`. Recovering from asynchronous object-store backups across `64` ranges introduces two hard correctness hazards. First, naive per-range recovery restores different shards to different points in time, creating torn cross-shard bank transfers where a debit appears on one range without its matching credit on another. Second, if the dead primary region later wakes up after a network heal, a zombie WAL shipper or metadata store could overwrite the newly promoted disaster-recovery generation.

Package `dr` solves both hazards with `AsyncWALShipper`, `objstore.FailoverBackend`, and `ExecuteDRRecover`:

1. **Off-lock WAL shipping and cross-bucket mirroring:** `AsyncWALShipper` drains committed MVCC entries, `WriteIntent` records, `TxnRecord` entries, and `ResolveIntent` records asynchronously off the foreground write lock into CRC32C- and SHA-256-checksummed segments under `<prefix>/wal/<RangeID>/g<gen>/...`, updating per-range `ShippedClosedTimestamp` in `<prefix>/wal/<RangeID>/dr_manifest.json` and cluster metadata in `<prefix>/wal/_cluster/epoch.json`. Because all DR artifacts stay under `<prefix>/wal/...`, remote snapshot garbage collection never touches them. Base snapshots mirror to the DR bucket via `MirrorRangeSnapshot` (`objstore.MirrorSnapshot`).
2. **CAS-fenced generation promotion before restore:** `ExecuteDRRecover` opens reads through `objstore.FailoverBackend` (tripping from the dead primary bucket to the DR mirror after `-primary-timeout`) and executes `PutIfMatch` conditional CAS to advance `DRGeneration` (`1 -> 2`) and `ConsensusEpoch` on both the cluster epoch manifest and every range manifest. Any returning zombie primary attempting a conditional write receives HTTP `412 Precondition Failed` (`objstore.ErrPreconditionFailed` / `dr.ErrFenced`).
3. **Global `T_safe` frontier cut and cross-shard intent resolution:** Recovery computes `T_safe = min(ShippedClosedTimestamp)` across all active ranges, restores base snapshots and replays shipped WAL segments in parallel (`-concurrency`, default `16`) up to `T_safe`, rolls forward committed cross-shard 1-RTT Parallel Commit intents at or before `T_safe`, and strips uncommitted pending intents as well as any unshipped asymmetric post-frontier writes above `T_safe`.

```text
  Primary Region (us-east)                      DR Region (eu-central)
  AsyncWALShipper --WAL + MirrorSnapshot-->  DR S3 / R2 Bucket (<prefix>/wal/...)
       |                                              |
       X  (Total quorum + primary S3 HTTP 503)        v
       |                                    treedb-controlplane dr-recover
       |                                      1. PutIfMatch CAS fence (Gen 1 -> 2)
       |  <-- Zombie shipper / meta gets 412  2. Compute T_safe = min(ShippedClosedTS)
                                              3. Restore 64 ranges + resolve intents
                                                 RTO 3.080 s · RPO=0 at T_safe
```

Operators run both dry-run frontier checks and live DR cutovers from the standalone `treedb-controlplane dr-recover` command. Note that `s3://` URIs require explicit `-s3-region`, `-s3-access-key`, and `-s3-secret-key` flags (and `-dr-s3-region`, `-dr-s3-access-key`, and `-dr-s3-secret-key` for the DR mirror, or access/secret keys for `r2://<account-id>/<bucket>[/<prefix>]`), because the CLI passes those flags directly to `objstore.NewS3Backend` and `objstore.NewR2Backend` rather than reading ambient AWS environment variables:

```sh
# 1. Dry-run frontier check (computes T_safe without fencing or mutating DR bucket)
treedb-controlplane dr-recover \
  -objstore s3://primary-bucket/prod \
  -s3-region us-east-1 -s3-access-key "$PRIMARY_KEY" -s3-secret-key "$PRIMARY_SECRET" \
  -objstore-dr-mirror s3://dr-bucket/prod \
  -dr-s3-region eu-central-1 -dr-s3-access-key "$DR_KEY" -dr-s3-secret-key "$DR_SECRET" \
  -region eu-central -dry-run

# 2. Live CAS-fenced cutover materializing all recovered ranges in parallel
treedb-controlplane dr-recover \
  -objstore s3://primary-bucket/prod \
  -s3-region us-east-1 -s3-access-key "$PRIMARY_KEY" -s3-secret-key "$PRIMARY_SECRET" \
  -objstore-dr-mirror s3://dr-bucket/prod \
  -dr-s3-region eu-central-1 -dr-s3-access-key "$DR_KEY" -dr-s3-secret-key "$DR_SECRET" \
  -region eu-central -restore-dir /var/lib/treedb/dr-restore \
  -primary-timeout 2s -concurrency 16
```

Security note: because shell-expanded `-s3-secret-key` and `-dr-s3-secret-key` flag values appear in the process argument list (`ps` and `/proc/<pid>/cmdline`) while `dr-recover` runs, execute this command only on a dedicated or isolated recovery host where untrusted local users cannot inspect process arguments. Loading object-store credentials from a `0600` credentials file or stdin instead of CLI flags is planned as an upstream CLI enhancement.

To measure full-scale cutover speed and cross-shard accounting invariants, we seeded `64` ranges (`256` bank accounts, `4` accounts per range, `$1,000` initial balance each) across two local TCP `S3Sim` servers (`4.0 ms` PUT / `2.0 ms` GET, not live cloud S3/R2) and shipped cross-shard committed transfers (both resolved and half-resolved intents) alongside uncommitted pending intents. After advancing all `64` ranges to `T_safe`, we injected an asymmetric post-frontier debit (`> T_safe`) on `r000` alone to simulate shipping lag, blackholed the primary `S3Sim` to return HTTP `503` for all requests, and ran `dr.ExecuteDRRecover` (5-run median):

- **Cutover RTO and completeness:** Recovered all **`64 / 64` ranges** and replayed **`64` WAL segments** in **`3,080.38 ms` (`3.080 s`)**, `3.25×` faster than a `10.0 s` RTO target, with `1` `FailoverBackend` circuit trip and `256` fallback reads.
- **Exact `RPO = 0 at T_safe` and cross-shard ACID conservation:** Recovery rolled forward **`16` committed intents**, stripped **`2` uncommitted pending intents**, and stripped the asymmetric post-frontier debit on `r000` above `T_safe`. Audit verification across all `256` accounts confirmed **`0` missing shipped-closed keys (`<= T_safe`)**, **`0` torn cross-shard transfers**, **`0` leaked intents**, and **`100%` bank balance conservation**. Scoping matters here: asynchronous S3/R2 shipping guarantees `RPO = 0` at the global shipped-closed frontier `T_safe = min(ShippedClosedTimestamp)`, while unshipped post-frontier writes above `T_safe` are discarded so cross-shard consistency never breaks.
- **Zombie fencing:** Both the zombie `AsyncWALShipper` and zombie `ObjStoreMetadataStore` failed closed with HTTP **`412 Precondition Failed`** (fenced generation `1`, promoted generation `2`).

## Current limits and next optimizations

Separate profiling across all five full-scale multi-region workloads identified three concrete engineering follow-ups:

- **Unlock concurrent range snapshot mirroring in `AsyncWALShipper`:** In the `64`-range DR setup profile (`10.51 s` wall time, `15.13 s` total mutex delay), `dr.(*AsyncWALShipper).MirrorRangeSnapshot` accounted for **`12.64 s` (`83.5%` of total mutex delay)** because it holds `flushMu` across the entire `objstore.MirrorSnapshot` cross-bucket network copy, serializing callers mirroring disjoint ranges. Snapshotting range metadata under `flushMu`, running `objstore.MirrorSnapshot` unlocked, and reacquiring `flushMu` only to CAS-update the manifest ETag will let multi-range mirroring scale linearly.
- **Pool protobuf marshal buffers on the WAN bulk path:** While `MultiLanePeerPool` and `BulkPacer` showed `0.00 ms` mutex contention under the `256 MiB` flood, `TCPTransport.sendScoped` allocated `321.05 MB` (`36.1%` of `889.04 MB` total `alloc_space`) marshaling `MsgSnap` frames. Pooling per-frame marshal buffers in `sendScoped` and `sendScopedWAN` will cut GC pressure during sustained snapshot streaming.
- **Standalone daemon locality flags and live cloud WAN validation:** Adding a `-locality` flag to `treedb-node` and `treedb-safekeeper` will expose hierarchical region/zone placement directly on the standalone CLI without Go wiring. Re-running the active-active WAN and 64-range DR suites across live multi-region VMs and production AWS S3 / Cloudflare R2 buckets will add real internet jitter and cloud object-store latency measurements alongside the emulated WAN and local `S3Sim` baselines.

## Related notes

Multi-region placement, WAL-only witnesses, and `T_safe` disaster recovery build directly on the disaggregated Raft `Safekeeper` and `SafeTime` follower-read layer in [sub-millisecond follower reads and fast leadership handoff in pure-Go disaggregated Raft](/blog/sub-millisecond-follower-reads-pure-go-raft), the `O(1)` `SplitBarrier` cuts on `SharedDB` in [zero-copy B+Tree range splits and off-leader rebalancing with Cloudflare R2 and S3](/blog/zero-copy-btree-range-splits-and-r2-seeding), and the 1-RTT Parallel Commit intent protocol in [one-RTT distributed transactions and zero-copy S3/R2 branching](/blog/one-rtt-distributed-transactions-and-s3-branching). Visit [Distributed TreeDB](/distributed) for deployment modes, verified cluster controls, and a local three-node quickstart.
