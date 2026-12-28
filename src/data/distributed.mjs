// Single source of truth for Distributed TreeDB architecture, multi-protocol HA,
// dynamic range sharding, two-speed auto-balancing, optional S3/R2 cold tiering,
// 1-RTT distributed ACID (SSI/SI), S3/R2 PITR & zero-copy branching, multi-region
// topologies & DR, opt-in async active-active CRDTs, and bare-metal benchmarks.
// Shared by src/pages/distributed.astro, src/content/distributed-tables.ts,
// src/pages/index.astro, src/pages/benchmarks.astro, scripts/markdown.mjs,
// scripts/search/build-corpus.mjs, and test/distributed.test.mjs.

export const distributedLinks = {
  repo: "https://github.com/tree-db/treedb-distributed",
  readme: "https://github.com/tree-db/treedb-distributed/blob/main/README.md",
  docArchitecture: "https://github.com/tree-db/treedb-distributed/blob/main/docs/architecture.md",
  docMultiProtocol: "https://github.com/tree-db/treedb-distributed/blob/main/docs/multi-protocol-ha-mtls.md",
  docSharding: "https://github.com/tree-db/treedb-distributed/blob/main/docs/sharding-and-autobalancing.md",
  docColdTiering: "https://github.com/tree-db/treedb-distributed/blob/main/docs/s3-r2-cold-tiering.md",
  docTransactions: "https://github.com/tree-db/treedb-distributed/blob/main/docs/distributed-transactions-ssi-si.md",
  docBranching: "https://github.com/tree-db/treedb-distributed/blob/main/docs/s3-r2-branching-and-query-workers.md",
  docMultiRegion: "https://github.com/tree-db/treedb-distributed/blob/main/docs/multi-region-topologies-and-dr.md",
  docAsyncCrdts: "https://github.com/tree-db/treedb-distributed/blob/main/docs/async-active-active-crdts.md",
  safekeeper: "https://github.com/tree-db/treedb-distributed/tree/main/loglet/safekeeper",
  s3cas: "https://github.com/tree-db/treedb-distributed/tree/main/loglet/s3cas",
  virtuallog: "https://github.com/tree-db/treedb-distributed/tree/main/virtuallog",
  controlplane: "https://github.com/tree-db/treedb-distributed/tree/main/controlplane",
  sim: "https://github.com/tree-db/treedb-distributed/tree/main/sim",
  firewall: "https://github.com/tree-db/treedb-distributed/blob/main/internal/repoguards/firewall_test.go",
};

export const distributedBlogLinks = {
  architectureOverview: "/blog/single-cut-distributed-treedb-architecture",
  standaloneBareMetal: "/blog/running-standalone-treedb-distributed-on-bare-metal",
  correctnessDstElle: "/blog/proving-distributed-correctness-with-go-dst-and-jepsen-elle",
  pprofPerfSprint: "/blog/profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal",
  sevenPprofWaves: "/blog/seven-pprof-waves-distributed-treedb-oltp",
  raftFollowerReads: "/blog/sub-millisecond-follower-reads-pure-go-raft",
  rangeSplitsSeeding: "/blog/zero-copy-btree-range-splits-and-r2-seeding",
  distributedTxnsBranching: "/blog/one-rtt-distributed-transactions-and-s3-branching",
  multiRegionWitnessDr: "/blog/multi-region-active-active-wal-witnesses-and-r2-dr",
  asyncCrdts: "/blog/mixing-strict-serializable-raft-and-field-level-crdts",
};

export const distributedMeta = {
  revision: "3d8e8c20",
  baselineRevision: "88b4e50a",
  wave2Revision: "e3c2df8e",
  docsRevision: "ccb7f48e",
  distributedSuiteRevision: "46a0ea4d",
  goVersion: "Go 1.26+",
  raftLibrary: "go.etcd.io/raft/v3",
  totalRuns: 107,
  matrixRuns: 52,
  controlRuns: 55,
  oneNodeSyncC64: "38,780 ops/s",
  oneNodeSyncC64P50: "1.57 ms",
  oneNodeSyncC64P95: "1.79 ms",
  oneNodeSyncC1: "1,303 ops/s",
  oneNodeSyncC1P50: "0.75 ms",
  oneNodeSyncC1P95: "0.81 ms",
  oneNodeWave2C1P95: "3.85 ms",
  oneNodeC1P95ReductionVsWave2: "79.0%",
  bareNonRaftSyncC64: "30,800 ops/s",
  bareNonRaftControlSyncC64: "30,758 ops/s",
  oneNodeControlSyncC64: "38,617 ops/s",
  noopRaftDiskSyncC64: "39,563 ops/s",
  noopRaftMemC64: "291,593 ops/s",
  oneNodeSpeedupVsWave0: "40.8×",
  oneNodeSpeedupVsWave2: "4.74×",
  oneNodeAdvantageOverNonRaft: "+25.9%",
  oneNodeControlAdvantageOverNonRaft: "+25.6%",
  oneNodeControlEfficiencyVsNoop: "97.6%",
  oneNodeControlDeltaVsNoop: "2.4%",
  safeTimeReadOps: "298,245 r/s",
  safeTimeReadP99: "0.317 ms",
  transferLeaderP99: "20.27 ms",
  dense2kIncRss: "42.71 MiB",
  reclaim4gPct: "99.89%",
  parallelCommitP50: "42.94 ms",
  parallelCommitRatio: "1.006×",
  flashSaleOps: "144,824.6 ops/s",
  zeroCopyClone4g: "13.26 ms",
  regionalWriteP50: "4.65 ms",
  globalReadMaxP99: "0.039 ms",
  drCutoverRto: "3.072 s",
  crdtMergeRelaxed: "536,664.0 mut/s",
  crdtMergeDurable: "71,356.0 mut/s",
};

/** @type {readonly (readonly [string, string, string])[]} */
export const distributedHeadlineMetrics = [
  ["38,780 ops/s", "1-node durable Raft (c=64, fsync=true) · +25.9% vs. bare sync", "#benchmarks"],
  ["42.94 ms p50", "3-shard 1-RTT ACID (1.006× 1-shard at 40 ms RTT, fsync=true)", "#transactions"],
  ["13.26 ms", "Zero-copy 4.00 GiB clone · 0 data bytes copied (local S3-compatible simulator)", "#branching"],
  ["4.65 ms p50", "3-region local writes (0 WAN hops, fsync=true) · 0.039 ms p99 global reads", "#multiregion"],
  ["537k mut/s", "Async CRDT merge (fsync=false; 71.4k fsync=true) · 1,000/1,000 converged", "#crdts"],
];

/** @type {readonly (readonly [string, string, string])[]} */
export const compactDistributedMetrics = [
  ["38,780 ops/s", "1-node durable Raft (c=64, fsync=true)", "/distributed#benchmarks"],
  ["42.94 ms p50", "3-shard 1-RTT ACID (1.006× 1-shard)", "/distributed#transactions"],
  ["4.65 ms p50", "3-region local writes · 0.039 ms p99 global reads", "/distributed#multiregion"],
  ["13.26 ms", "Zero-copy 4.00 GiB clone (0 data bytes copied)", "/distributed#branching"],
];

export const distributedWalkthrough = [
  {
    label: "1. Replicate",
    code: "safekeeper · go.etcd.io/raft/v3 · mTLS 1.3",
    detail: "WAL-only Raft quorums batch concurrent writes with written-extent pwritev2(RWF_DSYNC) and serve HTTP, native, PostgreSQL, and MongoDB clients over one router.",
  },
  {
    label: "2. Shard & transact",
    code: "SharedDB · SplitBarrier · 1-RTT Parallel Commit",
    detail: "Thousands of contiguous [StartKey, EndKey) ranges share one ordered TreeDB B+Tree, split in O(1) metadata with zero key copies, and commit cross-shard SSI or SI transactions in one round-trip.",
  },
  {
    label: "3. Span regions",
    code: "REGIONAL BY ROW · 2+2+1 Witness · Async CRDTs",
    detail: "Pin local regional quorums for sub-5 ms writes, serve sub-millisecond global learner reads, survive region loss via WAL-only witnesses or S3/R2 DR, or opt into per-table CRDT active-active convergence.",
  },
  {
    label: "4. Tier & branch",
    code: "Optional -objstore · s3cas · -role=query-only",
    detail: "Demote idle ranges to conditional S3 or R2 logs to reclaim local NVMe, create sub-second zero-copy database clones, and isolate analytical scans on stateless -role=query-only workers or embedded QueryOnlyHostManager.",
  },
];

export const deploymentModes = [
  {
    mode: "selfhosted",
    binary: "treedb-node -mode=selfhosted",
    logTier: "Embedded WAL-only Raft quorum (safekeeper, go.etcd.io/raft/v3)",
    objectStore: "Local P2P snapshots (zero S3)",
    bestFor: "Bare-metal or VM 3-node HA clusters without external object storage.",
  },
  {
    mode: "cloud-hot",
    binary: "treedb-node + treedb-safekeeper + treedb-controlplane",
    logTier: "Standalone 3-AZ treedb-safekeeper Raft WAL pool",
    objectStore: "Opt-in S3 / R2 or filesystem snapshots",
    bestFor: "Disaggregated stateless compute with independent WAL scaling, PITR branching, and DR.",
  },
  {
    mode: "cloud-cold",
    binary: "treedb-node -mode=cloud-cold",
    logTier: "Conditional object-store CAS WAL (loglet/s3cas, zero Raft)",
    objectStore: "Opt-in S3 / R2 or filesystem snapshots",
    bestFor: "Idle or archive tenants with HTTP 412 single-writer fencing; bounded cold WAL compaction requires BoundedColdWALCompactor or an embedded trigger.",
  },
  {
    mode: "query-only",
    binary: "treedb-node -role=query-only",
    logTier: "None (zero Raft quorums, zero WAL writes)",
    objectStore: "Published S3 / R2 snapshots + NodeColdCache",
    bestFor: "Stateless read-offload workers serving authenticated POST /v1/query/plan (GROUP BY) and POST /v1/query/hybrid (BM25 + vector) over snapshots with fail-closed write rejection.",
  },
];

export const haOperationsRows = [
  {
    operation: "In-epoch TransferLeader (c=32, 3-node NVMe fsync=true, 5-run median)",
    throughput: "2,500.1 w/s",
    latency: "16.09 / 20.27 ms p50/p99 pause",
    notes: "11.10 ms transfer control, 8.99 ms max commit gap, 3,503/3,503 keys verified, 0 errors, Porcupine passed.",
  },
  {
    operation: "Planned-epoch AdminDrain (c=32, 3-node NVMe fsync=true, 3-run median run / Run 1)",
    throughput: "2,059.5 w/s",
    latency: "13.75 / 96.21 ms p50/p99 pause",
    notes: "Independent pause p50 median 11.44 ms; uncontended runs 89.9–96.2 ms (successor-epoch WAL create and fsync), Run 3 outlier 679.9 ms under host load; loopback fsync=false 4.19 ms p99 and 4.11 ms drain.",
  },
  {
    operation: "SafeTime follower reads (nativewire ConsistencyLeaseRead, c=32, fsync=true, 5-run median)",
    throughput: "298,245 r/s",
    latency: "0.098 / 0.317 ms p50/p99",
    notes: "Client co-located on follower host; 0 leader ReadIndex RPCs, 0 staleness violations, Porcupine passed.",
  },
  {
    operation: "Cross-host mTLS 1.3 vs. plaintext (1.31 ms RTT, 1024 B MsgApp, 5-run median)",
    throughput: "3,069.4 vs. 3,062.5 msg/s",
    latency: "18.33 vs. 20.85 ms p99",
    notes: "Within LAN variance across 5 paired runs (+2.47% median paired delta, -1.91% mean, +5.85% max, 1 handshake); loopback reference 482,616 vs. 748,767 msg/s.",
  },
];

export const multiProtocolRows = [
  {
    protocol: "nativewire",
    topology: "3-node primary (fsync=true)",
    writeOps: "1,706.7 w/s",
    latency: "16.81 / 57.17 ms write · 0.08 / 7.14 ms read",
    allocs: "35,608 B/op (153.3 allocs)",
  },
  {
    protocol: "pgwire",
    topology: "3-node primary (fsync=true)",
    writeOps: "1,087.2 w/s",
    latency: "13.20 / 40.78 ms write · 11.98 / 52.77 ms read",
    allocs: "44,270 B/op (296.3 allocs)",
  },
  {
    protocol: "mongo_gateway",
    topology: "3-node primary (fsync=true)",
    writeOps: "1,158.7 w/s",
    latency: "11.55 / 46.20 ms write · 9.94 / 47.64 ms read",
    allocs: "37,877 B/op (261.7 allocs)",
  },
  {
    protocol: "pgwire",
    topology: "3-node forwarded (fsync=true)",
    writeOps: "561.3 w/s",
    latency: "37.90 / 95.03 ms write · 14.50 / 34.58 ms read",
    allocs: "44,435 B/op (400.5 allocs)",
  },
  {
    protocol: "mongo_gateway",
    topology: "3-node forwarded (fsync=true)",
    writeOps: "480.1 w/s",
    latency: "42.34 / 104.50 ms write · 15.99 / 59.80 ms read",
    allocs: "45,795 B/op (379.9 allocs)",
  },
];

export const shardingMetricsRows = [
  {
    benchmark: "O(1) cascading splits & merges (128 MiB, 1→32→28 ranges, c=64, fsync=false, 5-run median)",
    measurement: "167,444 w/s · 2.07 ms split p99",
    tail: "3.39 ms p999 · 0.842 ms max commit gap · 2.13 ms AdminSplit p99",
    caveats: "Single-host NVMe (Intel Core Ultra 5 225F); 0 lost/failed writes, 177,574 ops Porcupine passed.",
  },
  {
    benchmark: "O(1) cascading splits & merges (128 MiB, 1→32→28 ranges, c=64, fsync=true, 5-run median)",
    measurement: "44,221 w/s · 17.63 ms split p99",
    tail: "6.53 ms steady p99 · 4.47 ms merge p99 · 0.091 ms barrier apply p99",
    caveats: "Remaining split pause is booting the right child range (BootSplitRight) initial GroupWALStore NVMe HardState fsync; 0 lost/failed, Porcupine passed.",
  },
  {
    benchmark: "2,000-range SharedDB density (fsync=true NVMe, 5-run median)",
    measurement: "42.71 MiB incremental RSS · 486.0 ms mount",
    tail: "+12 open FDs (7→19) · 22 goroutines · 24.8 ns/op RangeCache.Lookup",
    caveats: "Scavenged with debug.FreeOSMemory() before baseline (56.16 MiB) and final (98.87 MiB) VmRSS; 39.86 MiB live heap, 0 write errors across 256 probed ranges.",
  },
  {
    benchmark: "Off-leader S3/R2 seeding vs. P2P TCP (256 MiB, single-host fsync=true, local in-memory S3-compatible store S3Sim)",
    measurement: "642.3 MB/s hydrate (411.4 ms)",
    tail: "304.9 ms stage · -37.18% leader p99 delta · 0 leader bytes",
    caveats: "Local in-memory S3-compatible simulator (S3Sim, not live cloud R2/S3 bandwidth); 16,384/16,384 keys verified on both S3 and P2P (529.8 MB/s, +17.59% leader p99 delta).",
  },
  {
    benchmark: "Off-leader S3/R2 seeding vs. P2P TCP (256 MiB, 3-node fsync=true, local S3Sim, 3 fresh clusters)",
    measurement: "343.7 MB/s median hydrate vs. 5.7 MB/s P2P",
    tail: "328.4 ms median stage · 0 leader bytes · Run 1 -16.23% / Run 2 +9.65% leader p99 delta",
    caveats: "3-run medians across 3 fresh clusters (Run 1 & Run 2 uncontended; Run 3 hit host contention); local S3Sim co-hosted with follower and joiner on Node 2 NVMe (16,384/16,384 verified); P2P raised leader p99 +388% to +436% (351–361 w/s, 112.5–114.7 ms p99).",
  },
  {
    benchmark: "3-node 24-range sharded throughput ([8, 8, 8] primaries, c=64, fsync=true, 5-run median)",
    measurement: "1,270.2 vs. 1,604.6 w/s (0.79×)",
    tail: "424 / 423 / 424 w/s per node · 108.37 ms sharded vs. 96.73 ms unsharded p99",
    caveats: "Bounded by asymmetric 51.4 ms RTT to Node 3 (1.31 ms between Nodes 1–2) and RF=3 on N=3 hosts (~98% idle CPU); 0 errors/lost.",
  },
];

export const balancerResultsRows = [
  {
    scenario: "Fast hotspot mitigation (18 RF=3 ranges, c=64, fsync=true NVMe, 3-run median)",
    convergence: "p99 1,321.21 → 125.89 ms (10.50×) · p50 663.65 → 53.39 ms",
    moves: "5 lease transfers (1 cycle) · 0 replica bytes copied · 0 streams",
    integrity: "Single-host 3-node model limiting each co-located node to 2 concurrent ops (perNodeCap=2, 1.08× open-loop Zipfian); QPS [2,610, 0, 0] → [1,058, 1,136, 988]; 7,753 writes verified, 0 oscillations.",
  },
  {
    scenario: "Fast hotspot mitigation (18 RF=3 ranges, c=64, fsync=false, 3-run median)",
    convergence: "p99 507.67 → 10.31 ms (49.24×) · p50 198.07 → 0.08 ms",
    moves: "5 lease transfers (1 cycle) · 0 replica bytes copied · 0 streams",
    integrity: "Single-host 3-node model limiting each co-located node to 2 concurrent ops (perNodeCap=2, 1.08× open-loop Zipfian); QPS [58,876, 0, 0] → [20,955, 22,971, 19,953]; 156,186 writes verified, 0 oscillations.",
  },
  {
    scenario: "Online 3→5 scale-out + live Hot↔Cold (60 RF=3 + 1 tiering range, fsync=true, 3-run median)",
    convergence: "Byte skew 100.0% → 8.33% · QPS skew 100.0% → 0.00%",
    moves: "66 replica moves (66 streams) + 21 lease transfers across 18 cycles",
    integrity: "0 soak moves / 0 oscillations across 30 × 10s = 300s simulated virtual-clock soak (2.41 s wall-clock, 2.39% live EWMA QPS skew); 1 live Hot↔Cold cycle; 13,525 ops Porcupine passed.",
  },
];

export const coldMountRows = [
  {
    dataset: "8.0 MiB (0.8 MiB/range, 8/10 demoted, fsync=true, single run)",
    fullGets: "0",
    mountRead: "65.44 ms (+2.53 ms 1st read)",
    warmRam: "4.2 µs (1,054.4× vs. 4.43 ms miss)",
    warmDisk: "53 µs (83.6×)",
  },
  {
    dataset: "256.9 MiB (25.7 MiB/range, 8/10 demoted, fsync=true, 3-run median)",
    fullGets: "0",
    mountRead: "81.44 ms (+2.59 ms 1st read)",
    warmRam: "4.5 µs (1,000.0× vs. 4.46 ms miss)",
    warmDisk: "47 µs (95.2×)",
  },
  {
    dataset: "4,099.6 MiB (205.0 MiB/range, 16/20 demoted, fsync=true, single run)",
    fullGets: "0",
    mountRead: "175.51 ms (+2.63 ms 1st read)",
    warmRam: "5.7 µs (783.3× vs. 4.45 ms miss)",
    warmDisk: "58 µs (76.7×)",
  },
];

export const nvmeReclamationRows = [
  {
    dataset: "256.9 MiB (8/10 ranges demoted, 3-run median, fsync=true)",
    beforeAfter: "261.93 → 56.05 MiB",
    reclaimed: "205.88 MiB (98.25%)",
    maintenance: "282.6 ms",
    verification: "0 cold keys left in SharedDB, 0 errors.",
  },
  {
    dataset: "4.00 GiB (4,099.6 MiB, 16/20 demoted, single run, fsync=true)",
    beforeAfter: "4,109.27 → 825.45 MiB",
    reclaimed: "3,283.82 MiB (99.89%)",
    maintenance: "232.2 ms",
    verification: "0 cold keys left; 1,095/1,095 hot & 512/512 cold keys verified, 0 errors.",
  },
];

export const distributedTxnRows = [
  {
    workload: "1-shard 1-phase fast path (CommitSingleRange, 40.0 ms RTT, c=16, fsync=true, 3-run median, n=128)",
    latency: "42.69 / 44.96 ms (1.000×)",
    throughput: "Single-shard baseline",
    verification: "SingleRangeFastPath = 128; 0 errors.",
  },
  {
    workload: "3-shard 1-RTT Parallel Commit (STAGING, 40.0 ms RTT, c=16, fsync=true, 3-run median, n=128)",
    latency: "42.94 / 46.51 ms (1.006×)",
    throughput: "128 parallel · 128 async resolved",
    verification: "384/384 keys verified across 3 shards; pgwire & nativewire multi-shard smoke passed, 0 errors.",
  },
  {
    workload: "3-shard sequential 2-RTT 2PC comparator (40.0 ms RTT, c=16, fsync=true, 3-run median, n=64)",
    latency: "85.36 / 100.57 ms (1.999×)",
    throughput: "Sequential Stage + Finalize",
    verification: "Comparator baseline paying 2 sequential consensus RTTs; 0 errors.",
  },
  {
    workload: "Contended qty=1 flash-sale + Jepsen Elle (100,000 attempted txns, 4 shards, c=64, fsync=false, single-GetAt SSI + inline CoordinatorTx + latchKey reuse)",
    latency: "0.11 / 2.91 ms p50/p99 (5.33× lower alloc_space @ 46a0ea4d: 8,663.7 → 1,626.73 MB)",
    throughput: "144,765.2 ops/s @ 46a0ea4d (2.07× vs. 70,081.6 ops/s baseline; peak 144,824.6 ops/s @ df26a342)",
    verification: "27,573 sold, 27,560 restocked, 45,540 out-of-stock, 36,194 retried conflict aborts; 0 double-sells, 0 balance leaks, 0 deadlocks; Elle: 976 committed, 8 nemesis events, 2 live splits, +40 ms skew, 0 anomalies (3,910-line baseline history).",
  },
  {
    workload: "Contended qty=1 flash-sale + Jepsen Elle (10,000 attempted txns, 4 shards, c=32, fsync=true NVMe, single-fsync resolve + COW span latch + single-GetAt SSI)",
    latency: "7.38 / 100.54 ms p50/p99 (5.06 / 47.59 ms @ 7d5336f6 vs. 171.29 ms pre-group-commit)",
    throughput: "1,575.8 ops/s (3.19× vs. 493.9 ops/s pre-group-commit; +24.6% vs. 1,264.2 ops/s)",
    verification: "2,985 sold, 2,977 restocked, 4,982 out-of-stock, 2,993 retried conflict aborts; 0 double-sells, 0 balance leaks, 0 deadlocks; Elle: 370 committed, 8 nemesis events, 2 splits, 0 anomalies.",
  },
  {
    workload: "SI vs. SSI read-heavy 8R + 2W across 4 shards (2.0 ms RTT, c=32, fsync=false, 3-run median)",
    latency: "SI 22.31 / 24.67 ms vs. SSI 29.10 / 40.44 ms",
    throughput: "SI 1,422.3 vs. SSI 708.7 ops/s (2.01×; 1,398.9 vs. 621.7 / 2.25× pre-grace)",
    verification: "0 vs. 51,320 RefreshReadSpans RPCs; 3 vs. 2,605 conflict aborts (-91.4% SI aborts vs. 35 pre-grace); SI trades G2 write-skew protection for 0 refresh RPCs.",
  },
  {
    workload: "SI vs. SSI read-heavy 8R + 2W across 4 shards (2.0 ms RTT, c=32, fsync=true NVMe, 3-run median, single shared NVMe)",
    latency: "SI 26.87 / 53.25 ms vs. SSI 28.23 / 63.36 ms",
    throughput: "SI 1,090.8 vs. SSI 876.3 ops/s (1.24× PASS across all 3 repeats; 1.21× @ 7d5336f6, 1,095.4 vs. 904.2)",
    verification: "0 vs. 18,291 refresh RPCs; mutex.pprof collapsed to 877.93 ms total (1,384× lower than 1,214.80 s baseline; 109.45 s @ 7d5336f6) with LatchManager absent from top 15.",
  },
];

export const pitrQueryOnlyRows = [
  {
    scenario: "Zero-copy CloneDatabaseZeroCopy (4,098.67 MiB / 4.00 GiB, 16 ranges, local S3Sim 4 ms PUT / 2 ms GET)",
    latency: "13.26 ms (0.013 s)",
    isolation: "0 data-blob PUTs / 0 B copied · 16 manifest PUTs (27,568 B)",
    audit: "Clone-only write unseen by source; MultiRootGC swept 1 orphan blob while keeping <prefix>/wal/... intact.",
  },
  {
    scenario: "OS-isolated -role=query-only worker vs. 3-node OLTP (fsync=true NVMe, 3-run median, local S3Sim)",
    latency: "OLTP p50/p99 5.08 / 9.64 → 4.53 / 8.29 ms (-13.98% p99 delta; -14.58% pre-scanner)",
    isolation: "0 OLTP primary RPCs · 0 Raft votes · 0 WAL bytes",
    audit: "20,206 verified distexec GROUP BY queries (20,209,250 rows scanned, 0.275/0.703 ms p50/p99) — 2.07× faster than pre-scanner 9,742 queries (9,745,250 rows).",
  },
  {
    scenario: "Co-located single-process diagnostic (fsync=true NVMe, 3-run median, shared Go heap)",
    latency: "OLTP p50/p99 5.13 / 9.18 → 5.06 / 8.21 ms (-10.67% p99 delta vs. +11.91% before)",
    isolation: "0 OLTP primary RPCs · 0 Raft votes · 0 WAL bytes",
    audit: "19,709 verified queries (19,710,000 rows, 2.11× vs. 9,352); projected JSON scanner eliminated encoding/json.Unmarshal (18.07 GB) and buildGroupKey (1.36 GB) from top profiles, cutting allocs 8.23× (3,086 → 375 B/row).",
  },
];

export const multiRegionRows = [
  {
    scenario: "REGIONAL BY ROW local writes (3 regions × 3-node Raft, 1 writer/region, fsync=true, 5-run median)",
    latency: "4.65 ms p50 all 3 regions · 5.51 / 5.76 / 5.44 ms p99",
    impact: "640.6 ops/s aggregate · 0 cross-region Raft hops",
    audit: "18.0×–33.7× faster than cross-region comparators (83.48 ms eu-central → us-east, 156.72 ms ap-northeast → us-east); c=12 fsync=false companion reached 2,459.8 ops/s (4.86–4.87 ms p50); c=12 fsync=true queued on 1 shared NVMe at 21.30–21.40 ms p50 (556.7 ops/s).",
  },
  {
    scenario: "GLOBAL local learner reads (5,000 reads/region via SafeTime ReadBoundedStaleness, fsync=true, 5-run median)",
    latency: "0.001–0.002 ms p50 · 0.008 / 0.029 / 0.039 ms p99",
    impact: "1.13M–2.02M ops/s · 0 WAN read RPCs",
    audit: "2,080× faster than 81.18 ms WAN linearizable read comparator; verified under hard transport-layer WAN isolation.",
  },
  {
    scenario: "SURVIVE REGION 2+2+1 WAL-only witness failover (100% us-east kill + WAN partition, fsync=true, 5-run median)",
    latency: "4,680.3 ms failover (Epoch 1 → Epoch 2)",
    impact: "0 TreeDB dirs & 0 open DBs on witness (512 KiB vs. 4.53 MiB = 89.0% disk savings)",
    audit: "0 lost committed transactions (80 pre-kill + 168 post-kill = 248); 0 Jepsen Elle anomalies across a 510-line verified history.",
  },
  {
    scenario: "Dual-lane WAN priority mux (256.00 MiB ClassBulk MsgSnap flood, 80 ms RTT / 128 MiB/s pipe, 64 groups, fsync=true)",
    latency: "1.17 / 2.00 ms p50/p99 ClassControl jitter · +1.16% OLTP p99 (81.44 → 82.38 ms)",
    impact: "78.9 MiB/s bulk stream · 20,544 heartbeats · 0 drops · 0 elections",
    audit: "30.2× lower control tail jitter than single-lane FIFO (60.47 ms p99); 0.00 ms mutex contention inside MultiLanePeerPool and BulkPacer.",
  },
  {
    scenario: "64-range S3/R2 DR cutover (256 accounts, total us-east + S3 503 blackout, local S3Sim, fsync=true, 5-run median)",
    latency: "3.072 s (3,071.71 ms; 3.080 s pre-fix) RTO across 64/64 ranges",
    impact: "64 WAL segments replayed · 16 intents rolled forward · 2 pending stripped · MirrorRangeSnapshot mutex wait cut 3.97× (12.64 s → 3.18 s)",
    audit: "RPO = 0 at T_safe (0 missing keys <= T_safe, 0 torn transfers, 100% balance conservation); zombie AsyncWALShipper and ObjStoreMetadataStore fenced with HTTP 412.",
  },
];

export const asyncCrdtRows = [
  {
    mode: "Synchronous SSI 3-region Raft comparator (150 ms WAN RTT, 1 WAN hop, linearizable ACID / CP)",
    latency: "156.04 / 157.06 ms p50/p99 (fsync=false; 157.81 ms earlier pass) · 154.09 / 154.99 ms p50/p99 (fsync=true)",
    throughput: "~6.4 ops/s (single-key serialized)",
    convergence: "Zero write skew; minority partition rejects writes (CP comparator for same-key CRDT rows below).",
  },
  {
    mode: "Async CRDT same-key local commit (ProfileCommandWALRelaxed, fsync=false, 0 WAN hops, eventual AP)",
    latency: "0.023 ms p50 · 0.043–0.067 ms p99 (2,327.4× lower vs. 157.06 ms SSI; 0.124–0.160 ms pre-scratch)",
    throughput: "37,267–39,762 ops/s per region (111,768 agg; scratch decode + wire merge cut CPU 39.5%: 760 → 460 ms)",
    convergence: "100% bit-identical SHA-256 across 3 regions; 3,000/3,000 PN-Counter clicks conserved; 0 echo loops.",
  },
  {
    mode: "Async CRDT same-key local commit (ProfileCommandWALDurable, fsync=true, 3 regions sharing 1 NVMe, 0 WAN hops, eventual AP)",
    latency: "1.239–1.240 ms p50 · 3.314–3.445 ms p99 (45.0× lower vs. SSI; 3.415–3.646 ms pre-scratch)",
    throughput: "749–751 ops/s per region (2,247 agg; +3.5% vs. 725–726 ops/s pre-scratch)",
    convergence: "100% bit-identical SHA-256 across snapshots & on-disk DB; 3,000/3,000 clicks conserved; 0 echo loops.",
  },
  {
    mode: "Inbound CRDT batch merge (250,000 mixed mutations, 32,768 keys, 512/batch, fsync=false vs. fsync=true)",
    latency: "1.026 / 1.805 ms p50/p99 batch (fsync=false, -28.7% p99) · 10.197 / 13.625 ms p50/p99 (fsync=true, -5.6% p99)",
    throughput: "536,664.0 mut/s (478,126.0 pre-scratch, fsync=false) · 71,356.0 mut/s (69,939.4 pre-scratch, fsync=true)",
    convergence: "217,734 conflicts merged, 0 outbound WAL echoes, 100% on-disk TreeDB SHA-256 parity.",
  },
  {
    mode: "Multi-seed split-brain soak (1,000 seeds × 3 regions, 84,000 ops, 6,000 WAL gaps, 3,621 reorders, 7,533 duplicates)",
    latency: "97.3–98.7 ms full 1,000-seed convergence (-22.3% vs. 125.1 ms baseline)",
    throughput: "1,000/1,000 (100%) converged",
    convergence: "0 diverged seeds, 0 echo loops, exact PN-Counter conservation.",
  },
  {
    mode: "256-bucket SipHash-2-4-128 Range Merkle repair (250,000 LWW_FIELD keys)",
    latency: "In-sync 0.023–0.025 ms · sparse 37.1–39.5 ms · heavy 505.2–508.6 ms",
    throughput: "196,617–197,948 repaired keys/s (+10.7% vs. 178,831.7–181,135.9 baseline)",
    convergence: "Sparse 64-op diff (8/256 buckets) saved 96.84% WAN bandwidth; BitIdentical=true; 0.74 ms mutex delay in asyncmm.",
  },
];

export const distributedScorecards = [
  {
    suite: "Live 3-host standalone binaries (mTLS 1.3, query-only, pgwire clone, DR, CRDTs)",
    environment: "3 physical Linux NVMe hosts (zero tc netem, real WAL fsync, cross-host S3Sim HTTP)",
    headline: "140.1–161.1 ops/s serial mTLS quorum writes; 9.86 ms leader transfer; 0.25–0.31 ms p50 warm query-only; 36.96 ms pgwire CLONE DATABASE (0 blobs copied); 192.66 ms dr-recover; 23.62 ms CRDT convergence",
    sourceLabel: "Live 3-host scorecard (0f808b9d)",
    href: "https://github.com/tree-db/treedb-bench/blob/0f808b9d61a03bbd971aa25758bf429f646eecb4/docs/benchmarks/live-3host-s3-r2-scorecard.md",
  },
  {
    suite: "Multi-protocol HA, SafeTime reads & mTLS 1.3",
    environment: "3-node bare-metal Linux NVMe LAN (1.31 ms fast quorum), fsync=true, 5-run medians",
    headline: "298,245 r/s SafeTime reads (0.317 ms p99); 20.27 ms p99 TransferLeader; +2.47% mTLS delta",
    sourceLabel: "HA scorecard (1f3ccab4)",
    href: "https://github.com/tree-db/treedb-bench/blob/1f3ccab493e01addaf2bdc30fdc823c8e9d61b90/docs/benchmarks/m1-ha-multiprotocol-scorecard.md",
  },
  {
    suite: "O(1) range sharding, 2k density & off-leader seeding",
    environment: "1-host & 3-node Linux NVMe + local S3Sim, fsync=true & fsync=false, 5-run medians",
    headline: "42.71 MiB RSS for 2,000 SharedDB ranges; 2.07 ms (fsync=false) / 17.63 ms (fsync=true) split p99; 343.7–642.3 MB/s S3Sim hydrate",
    sourceLabel: "Sharding scorecard (11224abc)",
    href: "https://github.com/tree-db/treedb-bench/blob/11224abc24f4bc5a05a6558fad512b028e3a716f/docs/benchmarks/m2-sharding-splits-scorecard.md",
  },
  {
    suite: "Two-speed auto-balancer & 4 GiB S3/R2 cold tiering",
    environment: "AMD Ryzen 7 9700X NVMe + local S3Sim (4 ms PUT / 2 ms GET), fsync=true, 3-run medians",
    headline: "10.50× (fsync=true) / 49.24× (fsync=false) hotspot p99 drop; 8.33% byte / 0.00% QPS skew; 99.89% NVMe reclaimed on 4.00 GiB",
    sourceLabel: "Balancer & tiering (3a778786)",
    href: "https://github.com/tree-db/treedb-bench/blob/3a778786a33c94c9a63a73607eee690a8e9d9b6b/docs/benchmarks/m3-balancer-tiering-scorecard.md",
  },
  {
    suite: "1-RTT distributed ACID, Jepsen Elle, zero-copy clone & query-only OLAP",
    environment: "AMD Ryzen 7 9700X NVMe + local S3Sim, fsync=true & fsync=false, 3-run medians (audited @9940d458)",
    headline: "42.94 ms p50 3-shard 1-RTT (1.006× 1-shard); 70,081.6 (fsync=false) / 817.2 ops/s (fsync=true) qty=1 flash-sale, 0 Elle anomalies; 13.26 ms 4 GiB clone; 20,206 OLAP queries (-13.98% p99 delta)",
    sourceLabel: "Distributed txns (ca443aaf)",
    href: "https://github.com/tree-db/treedb-bench/blob/ca443aaf643847f7cb7b87367e10d8e654ced21a/docs/benchmarks/m4-distributed-txns-scorecard.md",
  },
  {
    suite: "3-region WAN active-active, GLOBAL reads, 2+2+1 witness & DR cutover",
    environment: "AMD Ryzen 7 9700X NVMe, emulated 80/150/170 ms WAN + local S3Sim, fsync=true, 5-run medians (audited @9940d458)",
    headline: "4.65 ms p50 3-region local writes; 0.008–0.039 ms GLOBAL reads; 89.0% witness disk savings & 0 Elle anomalies; 30.2× lower WAN jitter; 3.072 s 64-range DR (RPO=0 at T_safe)",
    sourceLabel: "Multi-region WAN (ca443aaf)",
    href: "https://github.com/tree-db/treedb-bench/blob/ca443aaf643847f7cb7b87367e10d8e654ced21a/docs/benchmarks/m5-multiregion-wan-scorecard.md",
  },
  {
    suite: "Opt-in async active-active CRDTs, 1,000-seed soak & Range Merkle heal",
    environment: "AMD Ryzen 7 9700X NVMe, emulated 150 ms WAN, fsync=false & fsync=true, 5-run medians (audited @9940d458)",
    headline: "0.113–0.129 ms (fsync=false) / 3.332–3.588 ms (fsync=true) local p99; 470,252.4 / 70,901.4 merged mut/s; 1,000/1,000 converged; 96.84% sparse Merkle savings",
    sourceLabel: "Async CRDTs (ca443aaf)",
    href: "https://github.com/tree-db/treedb-bench/blob/ca443aaf643847f7cb7b87367e10d8e654ced21a/docs/benchmarks/m6-async-active-active-scorecard.md",
  },
];

export const raftFeatures = [
  {
    area: "Multi-protocol gateway & mTLS",
    components: "gateway, transport/tlsconfig",
    details: "Serves HTTP KV, nativewire, pgwire (with PostgreSQL SSLRequest STARTTLS), and mongo_gateway over one router with transparent follower-to-leader forwarding, TLS 1.3 mTLS DynamicCertBundle reload, and X.509 SAN role authorization.",
  },
  {
    area: "Consensus, HA handoff & SafeTime reads",
    components: "loglet/safekeeper, virtuallog",
    details: "Apache-2.0 go.etcd.io/raft/v3 with CheckQuorum, PreVote, non-voting learners (ConfChangeV2), in-epoch TransferLeader, planned-epoch AdminDrain, linearizable ReadIndex, and local SafeTime bounded-staleness follower reads.",
  },
  {
    area: "Dense SharedDB & O(1) range sharding",
    components: "node.RangeManager, rangedir, RangeSeeder",
    details: "Hosts thousands of contiguous [StartKey, EndKey) ranges in one SharedDB and one safekeeper.Engine with GroupWALStore, lock-free atomic.Pointer RangeCache, zero-copy SplitBarrier/MergeBarrier, and P2P or follower-staged S3/R2 seeding.",
  },
  {
    area: "Two-speed auto-balancing",
    components: "controlplane, RangeMetricsCollector",
    details: "Constraint-first placement (dead-node recovery, draining evacuation, 85% disk ceiling) followed by a 10s zero-byte lease-transfer hotspot loop and a 60s learner-staged capacity loop using per-range EWMA telemetry.",
  },
  {
    area: "1-RTT distributed ACID transactions",
    components: "hlc, txn, gateway",
    details: "Lock-free Hybrid Logical Clocks on NTP (with optional ClockBound v2 / Linux PTP via hlc.OpenClockSource), 256-stripe LatchManager, Wound-Wait IntentWaitQueue, 1-RTT STAGING Parallel Commit with PreventIntentGuard recovery, and SSI/SI across pgwire, mongo_gateway, and nativewire.",
  },
  {
    area: "S3/R2 PITR, zero-copy branching & distexec",
    components: "controlplane.PITRBranchManager, distexec, node.QueryOnlyHostManager",
    details: "Transactionally atomic S3/R2 WAL archiving and RestoreAsOf (requiring complete archived WAL coverage), snapshot-bound CloneDatabaseZeroCopy (and pgwire CLONE DATABASE) with MultiRootGC and PinnedSnapshotIDs(), split-resilient ScatterGatherIterator / ScannerPushdownExecutor / DistributedHybridSearch, and standalone -role=query-only or embedded QueryOnlyHostManager analytical offload.",
  },
  {
    area: "Multi-region localities, WAN mux & DR",
    components: "controlplane, transport/tcp, dr",
    details: "Hierarchical Locality, declarative REGIONAL / REGIONAL BY ROW / GLOBAL / SURVIVE REGION 2+2+1 WAL-only witnesses (synchronous RPO = 0), follow-the-workload, dual-lane WAN priority muxing (EnableWANLanes: true with positive MaxBulkBytesPerSec), and asynchronous S3/R2 DR cutover (RPO = 0 at T_safe via treedb-controlplane dr-recover).",
  },
  {
    area: "Opt-in async active-active CRDTs",
    components: "crdt, asyncmm, gateway",
    details: "Per-table CONFLICT POLICY DDL persisting policy metadata with fail-closed FK/UNIQUE/CHECK guardrails (ErrConflictPolicyGuardrail), join-semilattice WholeRowLWW / FieldLWWEnvelope / PNCounter / ORSet / CompositeCRDT types, loop-free PeerReplicationShipper, and explicit 256-bucket SipHash RangeMerkleTree repair.",
  },
  {
    area: "Written-extent WAL & RWF_DSYNC",
    components: "DiskWALStore, GroupWALStore, wal_sync_linux.go",
    details: "Geometric chunked zero-fill (256 KiB → 1 MiB → 4 MiB → maxSeg) avoids ext4 unwritten-extent stalls, fuses synced writes into Linux pwritev2(RWF_DSYNC), encodes single-buffer frames, and preserves physical-EOF torn-tail recovery.",
  },
  {
    area: "Optional S3/R2 cold tiering & cache",
    components: "VirtualLog, loglet/s3cas, NodeColdCache",
    details: "Opt-in per-range Hot↔Cold epoch handoff with zero-TOCTOU ETag fencing, bounded cold WAL depth under <prefix>/wal/... for snapshot GC safety, and shared RAM plus NVMe block caching.",
  },
  {
    area: "Pure-Go & dependency guard",
    components: "internal/repoguards/firewall_test.go",
    details: "Compiles cleanly with CGO_ENABLED=0 on Linux and macOS. Automated AST and go.mod checks keep virtuallog consensus-library-agnostic and block hashicorp/*, bbolt, dragonboat, and treedb.dev/internal/* imports.",
  },
];

export const scopeBoundaryRows = [
  {
    area: "Standalone CLI binaries (treedb-node, treedb-safekeeper, treedb-controlplane)",
    included: "Single-partition Raft (selfhosted / cloud-hot), HTTP/native/pgwire/mongo listeners with TLS 1.3 mTLS, -locality / -az and -clock-source / -clock-max-offset peer /healthz self-fencing, opt-in -objstore + mode-0600 -config cold tiering, stateless -role=query-only serving POST /v1/query/plan and POST /v1/query/hybrid, pgwire CLONE DATABASE, live cross-host -async-crdt-* replication, Meta-Raft control plane, and dr-recover -config.",
    excluded: "Point-in-time WAL replay (RestoreAsOf / RestoreDatabaseAsOf), multi-range SharedDB auto-balancing, multi-shard TxnCoordinator orchestration, and 2+2+1 witness placement remain Go library APIs; live Cloudflare R2/S3 runs require external bucket credentials.",
  },
  {
    area: "Composable Go library packages",
    included: "Multi-range SharedDB sharding (node.RangeManager, rangedir), two-speed auto-balancing, 1-RTT ACID (hlc.OpenClockSource, hlc.OffsetMonitor with CheckHealthy, txn.TxnCoordinator, distributed gateway adapters), controlplane.PITRBranchManager, distexec + QueryOnlyHostManager, ParseLocality, WAN priority mux (EnableWANLanes: true with positive MaxBulkBytesPerSec), dr.AsyncWALShipper, and crdt/ + asyncmm/.",
    excluded: "Async active-active tables provide eventual AP convergence, never linearizable ACID or SSI (callers pass *TableSchemaConstraints, wire CommitHook + OriginStamp, and schedule DiffAndRepairBuckets); MultiRootGCOptions.PITRRetention: 0 does not default to 24h and GarbageCollectRemote requires passing PinnedSnapshotIDs().",
  },
  {
    area: "Verified profiling improvements & next targets",
    included: "Baton-handoff IntentStore group commit (+65.5% durable flash-sale ops/s, -60.5% p99, -68.1% mutex wait), projected JSON scanner in distexec (2.07×–2.11× OLAP throughput, 8.23× fewer allocs/row), unlocked DR snapshot blob mirroring (-74.8% mirror mutex wait), and MergeScratch composite CRDT streaming (-31.2% merge allocs, -19.4% relaxed p99).",
    excluded: "Next profiled targets: eager RecoverStagingTxn grace window under fsync=true (223.36 s cumulative overlapping wait), indexed cold-mount headers replacing meta.tar.zst unpacking, and scratch-backed DecodeCompositeCRDT / DecodeORSet (209.06 MB).",
  },
];

// Compact 5-column WAL throughput and control tables rendered on /distributed
// so desktop tables fit 1024-1440px with 0px horizontal overflow.
export const walBenchCompactRows = [
  {
    workload: "Bare non-Raft sync · 256 B c=64 (control)",
    initial: "31,002 (1.79 ms)",
    relaxed: "30,738 (1.79 ms)",
    current: "30,800 (1.79 ms)",
    gain: "0.99×",
  },
  {
    workload: "1-node durable Raft · 256 B c=1",
    initial: "99.6 (10.14 ms)",
    relaxed: "913.3 (0.76 ms)",
    current: "1,302.9 (0.75 ms · p95 0.81 ms)",
    gain: "13.08×",
  },
  {
    workload: "1-node durable Raft · 256 B c=16",
    initial: "589.6 (23.92 ms)",
    relaxed: "2,867.1 (4.58 ms)",
    current: "10,757.7 (1.45 ms · p95 1.53 ms)",
    gain: "18.24×",
  },
  {
    workload: "1-node durable Raft · 256 B c=64",
    initial: "949.9 (67.01 ms)",
    relaxed: "8,173.5 (7.78 ms)",
    current: "38,780.4 (1.57 ms · p95 1.79 ms)",
    gain: "40.83×",
  },
  {
    workload: "1-node durable Raft · 4 KiB c=16",
    initial: "689.8 (20.02 ms)",
    relaxed: "2,060.5 (7.71 ms)",
    current: "9,629.3 (1.50 ms · p95 1.64 ms)",
    gain: "13.96×",
  },
  {
    workload: "1-node durable Raft · mixed 80r/20w c=16",
    initial: "3,942 (0.20 ms)",
    relaxed: "13,309 (0.04 ms)",
    current: "52,778 (0.03 ms · p95 1.41 ms)",
    gain: "13.39×",
  },
  {
    workload: "2-node durable Raft (Nodes 1+3) · 256 B c=64",
    initial: "581.1 (108.68 ms)",
    relaxed: "4,199.4 (14.30 ms)",
    current: "4,854.0 (12.12 ms)",
    gain: "8.35×",
  },
  {
    workload: "2-node durable Raft (Nodes 1+2) · 256 B c=64",
    initial: "802.4 (78.25 ms)",
    relaxed: "2,926.5 (21.09 ms)",
    current: "4,495.3 (12.17 ms)",
    gain: "5.60×",
  },
  {
    workload: "3-node durable Raft · 256 B c=64",
    initial: "821.0 (76.85 ms)",
    relaxed: "2,175.0 (28.54 ms)",
    current: "2,766.5 (21.88 ms)",
    gain: "3.37×",
  },
  {
    workload: "3-node durable Raft · mixed 80r/20w c=16",
    initial: "2,723 (0.08 ms)",
    relaxed: "4,328 (0.06 ms)",
    current: "6,516 (0.04 ms)",
    gain: "2.39×",
  },
];

export const controlCompactRows = [
  {
    layer: "Bare TreeDB, no Raft (relaxed, zero fsync)",
    c1: "62,739 (0.015 ms)",
    c16: "353,060 (0.038 ms)",
    c64: "481,672 (0.078 ms)",
    takeaway: "Local HTTP + TreeDB memory/WAL upper bound without fsync.",
  },
  {
    layer: "No-op Raft, 1 node (in-memory WAL)",
    c1: "47,640 (0.020 ms)",
    c16: "220,150 (0.069 ms)",
    c64: "291,593 (0.194 ms)",
    takeaway: "3.43× lift over pre-batching (84.9k); 268,437 ops/s linearizable read at c=16.",
  },
  {
    layer: "No-op Raft, 1 node (disk WAL, no fsync)",
    c1: "43,965 (0.022 ms)",
    c16: "205,143 (0.074 ms)",
    c64: "285,489 (0.202 ms)",
    takeaway: "Adds single-buffer DiskWAL encode + page-cache pwrite; 271,987 ops/s linearizable read.",
  },
  {
    layer: "Bare TreeDB, no Raft (SetSync NVMe)",
    c1: "1,369 (0.726 ms)",
    c16: "8,742 (1.727 ms)",
    c64: "30,758 (1.786 ms)",
    takeaway: "Single-node NVMe fdatasync floor (0.726 ms on AMD Ryzen 7 9700X).",
  },
  {
    layer: "No-op Raft, 1 node (RWF_DSYNC disk WAL)",
    c1: "1,366 (0.722 ms)",
    c16: "10,843 (1.453 ms)",
    c64: "39,563 (1.584 ms)",
    takeaway: "3.92× lift over fallocate WAL (10.1k); group-commits 64 writers into 1 RWF_DSYNC; 273,633 ops/s read.",
  },
  {
    layer: "Full treedb-node, 1 node (durable Raft)",
    c1: "1,308 (0.752 ms)",
    c16: "10,743 (1.453 ms)",
    c64: "38,617 (1.567 ms)",
    takeaway: "97.6% of synced no-op Raft (2.4% delta) and +25.6% over bare sync (+25.9% in matrix); 217,893 ops/s read.",
  },
  {
    layer: "No-op Raft, 2 nodes (Nodes 1+3, synced disk WAL)",
    c1: "170 (3.38 ms)",
    c16: "1,927 (7.42 ms)",
    c64: "5,180 (11.48 ms)",
    takeaway: "Only 0.16 ms (1.5%) WAL sync delta above in-memory 2-node Raft (5,259 ops/s) over shared Wi-Fi.",
  },
  {
    layer: "No-op Raft, 3 nodes (synced disk WAL)",
    c1: "156 (5.65 ms)",
    c16: "1,402 (10.32 ms)",
    c64: "3,053 (19.88 ms)",
    takeaway: "Full 3-node treedb-node (2,767 ops/s) captures 90.6% of this ceiling; 3-node in-memory Raft hit 3,893 ops/s over shared Wi-Fi.",
  },
];

// Backward-compatible exports retained for scripts/search/build-corpus.mjs
export const waveMatrixRows = [
  {
    workload: "non-raft-sync · 256 B c=1 (control)",
    w0: "1,366 (0.72 ms)",
    w2: "1,370 (0.72 ms)",
    w3: "1,361 (0.72 ms)",
    w3w2: "0.99×",
    w3w0: "1.00×",
  },
  {
    workload: "non-raft-sync · 256 B c=64 (control)",
    w0: "31,002 (1.79 ms)",
    w2: "30,738 (1.79 ms)",
    w3: "30,800 (1.79 ms)",
    w3w2: "1.00×",
    w3w0: "0.99×",
  },
  {
    workload: "raft-1node · 256 B c=1",
    w0: "99.6 (10.14 ms)",
    w2: "913.3 (0.76 ms)",
    w3: "1,302.9 (0.75 ms · p95 0.81 ms)",
    w3w2: "1.43×",
    w3w0: "13.08×",
  },
  {
    workload: "raft-1node · 256 B c=16",
    w0: "589.6 (23.92 ms)",
    w2: "2,867.1 (4.58 ms)",
    w3: "10,757.7 (1.45 ms · p95 1.53 ms)",
    w3w2: "3.75×",
    w3w0: "18.24×",
  },
  {
    workload: "raft-1node · 256 B c=64",
    w0: "949.9 (67.01 ms)",
    w2: "8,173.5 (7.78 ms)",
    w3: "38,780.4 (1.57 ms · p95 1.79 ms)",
    w3w2: "4.74×",
    w3w0: "40.83×",
  },
  {
    workload: "raft-1node · 4 KiB c=16",
    w0: "689.8 (20.02 ms)",
    w2: "2,060.5 (7.71 ms)",
    w3: "9,629.3 (1.50 ms · p95 1.64 ms)",
    w3w2: "4.67×",
    w3w0: "13.96×",
  },
  {
    workload: "raft-1node · mixed 80r/20w c=16",
    w0: "3,942 (0.20 ms)",
    w2: "13,309 (0.04 ms)",
    w3: "52,778 (0.03 ms · p95 1.41 ms)",
    w3w2: "3.97×",
    w3w0: "13.39×",
  },
  {
    workload: "raft-2node (Nodes 1+3) · 256 B c=64",
    w0: "581.1 (108.68 ms)",
    w2: "4,199.4 (14.30 ms)",
    w3: "4,854.0 (12.12 ms)",
    w3w2: "1.16×",
    w3w0: "8.35×",
  },
  {
    workload: "raft-2node (Nodes 1+2) · 256 B c=16",
    w0: "390.2 (39.50 ms)",
    w2: "927.2 (16.80 ms)",
    w3: "1,596.7 (9.11 ms)",
    w3w2: "1.72×",
    w3w0: "4.09×",
  },
  {
    workload: "raft-2node (Nodes 1+2) · 256 B c=64",
    w0: "802.4 (78.25 ms)",
    w2: "2,926.5 (21.09 ms)",
    w3: "4,495.3 (12.17 ms)",
    w3w2: "1.54×",
    w3w0: "5.60×",
  },
  {
    workload: "raft-3node-sync · 256 B c=16",
    w0: "519.4 (29.70 ms)",
    w2: "839.4 (17.96 ms)",
    w3: "1,251.1 (11.20 ms)",
    w3w2: "1.49×",
    w3w0: "2.41×",
  },
  {
    workload: "raft-3node-sync · 256 B c=64",
    w0: "821.0 (76.85 ms)",
    w2: "2,175.0 (28.54 ms)",
    w3: "2,766.5 (21.88 ms)",
    w3w2: "1.27×",
    w3w0: "3.37×",
  },
  {
    workload: "raft-3node-sync · mixed 80r/20w c=16",
    w0: "2,723 (0.08 ms)",
    w2: "4,328 (0.06 ms)",
    w3: "6,516 (0.04 ms)",
    w3w2: "1.51×",
    w3w0: "2.39×",
  },
  {
    workload: "raft-3node-nosync · 256 B c=64",
    w0: "1,132.3 (57.96 ms)",
    w2: "3,028.0 (19.41 ms)",
    w3: "3,842.2 (16.10 ms)",
    w3w2: "1.27×",
    w3w0: "3.39×",
  },
];

export const controlDecompositionRows = [
  {
    layer: "bare-non-raft-relaxed (zero-fsync TreeDB)",
    c1: "62,739 (0.015 ms)",
    c16: "353,060 (0.038 ms)",
    c64: "481,672 (0.078 ms)",
    lin16: "—",
    takeaway: "Upper bound of local HTTP + TreeDB memory/WAL write without fsync.",
  },
  {
    layer: "noop-raft-1node-mem (zero disk)",
    c1: "47,640 (0.020 ms)",
    c16: "220,150 (0.069 ms)",
    c64: "291,593 (0.194 ms)",
    lin16: "268,437 ops/s",
    takeaway: "3.43× faster than pre-batching (84.9k); pure HTTP + Safekeeper + etcd/raft.",
  },
  {
    layer: "noop-raft-1node-disknosync",
    c1: "43,965 (0.022 ms)",
    c16: "205,143 (0.074 ms)",
    c64: "285,489 (0.202 ms)",
    lin16: "271,987 ops/s",
    takeaway: "Adds single-buffer DiskWAL frame encode + page-cache pwrite without sync.",
  },
  {
    layer: "treedb-node-1node-nosync",
    c1: "23,020 (0.041 ms)",
    c16: "98,981 (0.152 ms)",
    c64: "126,299 (0.462 ms)",
    lin16: "—",
    takeaway: "Full PartitionHost + StateApplier + TreeDB relaxed profile with WAL sync off.",
  },
  {
    layer: "bare-non-raft-sync (TreeDB SetSync)",
    c1: "1,369 (0.726 ms)",
    c16: "8,742 (1.727 ms)",
    c64: "30,758 (1.786 ms)",
    lin16: "—",
    takeaway: "Single-node NVMe fdatasync control (0.726 ms hardware floor on AMD Ryzen 7 9700X).",
  },
  {
    layer: "noop-raft-1node-disksync (RWF_DSYNC)",
    c1: "1,366 (0.722 ms)",
    c16: "10,843 (1.453 ms)",
    c64: "39,563 (1.584 ms)",
    lin16: "273,633 ops/s",
    takeaway: "3.92× faster than fallocate WAL (10.1k); group-commits 64 writers into 1 RWF_DSYNC.",
  },
  {
    layer: "treedb-node-1node (full durable Raft)",
    c1: "1,308 (0.752 ms)",
    c16: "10,743 (1.453 ms)",
    c64: "38,617 (1.567 ms)",
    lin16: "217,893 ops/s",
    takeaway: "97.6% of noop-raft-1node-disksync (2.4% lower c=64 write throughput); beats bare non-Raft sync by +25.6% (+25.9% in the 4s matrix).",
  },
  {
    layer: "tcp-ping Nodes 1→3 (raw TCP control)",
    c1: "11.3 (99.70 ms)",
    c16: "172 (100.00 ms)",
    c64: "4,652 (11.51 ms)",
    lin16: "—",
    takeaway: "Exposes 802.11 Wi-Fi 100 ms DTIM power-save sleep when idle; 11.5 ms active RTT.",
  },
  {
    layer: "noop-raft-2node Nodes 1+3 (mem)",
    c1: "173 (3.60 ms)",
    c16: "2,239 (6.39 ms)",
    c64: "5,259 (11.32 ms)",
    lin16: "2,731 ops/s",
    takeaway: "Zero-disk 2-node ceiling; exceeds raw tcp-ping c=64 via Raft batching.",
  },
  {
    layer: "noop-raft-2node Nodes 1+3 (disksync)",
    c1: "170 (3.38 ms)",
    c16: "1,927 (7.42 ms)",
    c64: "5,180 (11.48 ms)",
    lin16: "2,663 ops/s",
    takeaway: "Only 0.16 ms (1.5%) WAL sync delta above in-memory Raft.",
  },
  {
    layer: "tcp-ping Nodes 1→2 (raw TCP control)",
    c1: "47.8 (20.00 ms)",
    c16: "768 (20.00 ms)",
    c64: "7,347 (7.63 ms)",
    lin16: "—",
    takeaway: "Exposes 20 ms Wi-Fi power-save sleep on Node 2 link; 7.63 ms active RTT.",
  },
  {
    layer: "noop-raft-3node (mem)",
    c1: "251 (2.99 ms)",
    c16: "2,215 (5.71 ms)",
    c64: "3,893 (15.18 ms)",
    lin16: "3,648 ops/s",
    takeaway: "Shared Wi-Fi AP airtime contention across 2 concurrent follower streams.",
  },
  {
    layer: "noop-raft-3node (disksync)",
    c1: "156 (5.65 ms)",
    c16: "1,402 (10.32 ms)",
    c64: "3,053 (19.88 ms)",
    lin16: "2,606 ops/s",
    takeaway: "Full treedb-node 3-node sync (2,767 ops/s) captures 90.6% of this ceiling.",
  },
];

export const optimizationWaves = [
  {
    wave: "Transport & WAL batching",
    href: "https://github.com/tree-db/treedb-distributed/blob/main/docs/architecture.md",
    changes: "TCP framing coalescing, DiskWALStore preallocation and fdatasync, ReadIndex fast-path batching, and pipelined Raft replication.",
  },
  {
    wave: "Relaxed local TreeDB under Raft",
    href: "https://github.com/tree-db/treedb-distributed/blob/main/docs/architecture.md",
    changes: "Default command_wal_relaxed profile for local TreeDB under Raft (eliminating redundant double-fsync), PartitionHost applyMu/opMu decoupling, baton handoff, and cached applied watermark.",
  },
  {
    wave: "Written-extent RWF_DSYNC & fire-and-forget enqueue",
    href: "https://github.com/tree-db/treedb-distributed/tree/main/loglet/safekeeper",
    changes: "Geometric chunked zero-fill written extents, fused Linux pwritev2(RWF_DSYNC), single-buffer WAL framing, fire-and-forget Append enqueueContext, wake coalescing, pooled retry timer, and sorted-slice MemoryWALStore.",
  },
];

export const distributedCommands = {
  buildAndVerify: [
    "git clone https://github.com/tree-db/treedb-distributed.git",
    "cd treedb-distributed",
    "go vet -trimpath ./...",
    "go test -trimpath -race -count=1 ./...",
    "CGO_ENABLED=0 go build -trimpath -o ./bin/treedb-node ./cmd/treedb-node",
    "CGO_ENABLED=0 go build -trimpath -o ./bin/treedb-safekeeper ./cmd/treedb-safekeeper",
    "CGO_ENABLED=0 go build -trimpath -o ./bin/treedb-controlplane ./cmd/treedb-controlplane",
  ].join("\n"),
  threeNodeLocal: [
    'PEERS="1=127.0.0.1:7401,2=127.0.0.1:7402,3=127.0.0.1:7403"',
    'PEER_HTTP="1=http://127.0.0.1:8081,2=http://127.0.0.1:8082,3=http://127.0.0.1:8083"',
    "",
    "./bin/treedb-node -mode=selfhosted -node-id=1 -partition=p0 -role=primary \\",
    "  -data-dir=/tmp/tdb-n1 -http-addr=127.0.0.1:8081 -raft-addr=127.0.0.1:7401 \\",
    "  -native-addr=127.0.0.1:9101 -pg-addr=127.0.0.1:5431 -mongo-addr=127.0.0.1:27011 \\",
    '  -peers="$PEERS" -peer-http-addrs="$PEER_HTTP" &',
    "./bin/treedb-node -mode=selfhosted -node-id=2 -partition=p0 -role=follower \\",
    "  -data-dir=/tmp/tdb-n2 -http-addr=127.0.0.1:8082 -raft-addr=127.0.0.1:7402 \\",
    "  -native-addr=127.0.0.1:9102 -pg-addr=127.0.0.1:5432 -mongo-addr=127.0.0.1:27012 \\",
    '  -peers="$PEERS" -peer-http-addrs="$PEER_HTTP" &',
    "./bin/treedb-node -mode=selfhosted -node-id=3 -partition=p0 -role=follower \\",
    "  -data-dir=/tmp/tdb-n3 -http-addr=127.0.0.1:8083 -raft-addr=127.0.0.1:7403 \\",
    "  -native-addr=127.0.0.1:9103 -pg-addr=127.0.0.1:5433 -mongo-addr=127.0.0.1:27013 \\",
    '  -peers="$PEERS" -peer-http-addrs="$PEER_HTTP" &',
    "",
    "# Wait for node 1 readiness, then write to primary (PUT /kv/{key} targets node 1 directly)",
    "for i in $(seq 1 20); do",
    "  curl -sf http://127.0.0.1:8081/healthz >/dev/null && break",
    "  sleep 0.5",
    "done",
    "curl -sS -X PUT http://127.0.0.1:8081/kv/hello -d 'world'",
    "curl -sS http://127.0.0.1:8081/kv/hello",
    "curl -sS http://127.0.0.1:8081/admin/status",
  ].join("\n"),
  optInColdStore: [
    "# Store private bucket credentials in a mode 0600 JSON file (never in CLI query strings)",
    "install -m 0600 /dev/null /etc/treedb/node-s3.json",
    "cat > /etc/treedb/node-s3.json <<'EOF'",
    "{",
    '  "s3": {',
    '    "access_key_id": "replace-with-access-key-id",',
    '    "secret_access_key": "replace-with-secret-access-key"',
    "  }",
    "}",
    "EOF",
    "",
    "# Start a zero-Raft cloud-cold node on Cloudflare R2",
    "./bin/treedb-node -config=/etc/treedb/node-s3.json \\",
    "  -mode=cloud-cold -node-id=cold-1 -partition=archive-0 \\",
    "  -data-dir=/var/lib/treedb/cold-1 -http-addr=127.0.0.1:8090 \\",
    '  -objstore="r2://my-bucket/prod-cold?account=0123456789abcdef0123456789abcdef"',
  ].join("\n"),
  drRecoverDryRun: [
    "# Store primary and DR bucket credentials in a mode 0600 JSON file (never in CLI flags)",
    "install -m 0600 /dev/null /etc/treedb/dr.json",
    "cat > /etc/treedb/dr.json <<'EOF'",
    "{",
    '  "s3": {',
    '    "region": "us-east-1",',
    '    "access_key_id": "replace-with-primary-access-key",',
    '    "secret_access_key": "replace-with-primary-secret-key"',
    "  },",
    '  "dr_s3": {',
    '    "region": "eu-central-1",',
    '    "access_key_id": "replace-with-dr-access-key",',
    '    "secret_access_key": "replace-with-dr-secret-key"',
    "  }",
    "}",
    "EOF",
    "",
    "# Inspect consistent T_safe frontier without mutating or fencing the DR bucket.",
    "# For live cutover (-dry-run=false), pass -restore-dir=/var/lib/treedb/dr-recovered.",
    "./bin/treedb-controlplane dr-recover \\",
    "  -config=/etc/treedb/dr.json \\",
    '  -objstore="s3://prod-primary-us-east/cluster-a" \\',
    '  -objstore-dr-mirror="s3://prod-dr-eu-central/cluster-a" \\',
    "  -region=eu-central -primary-timeout=2s -dry-run",
  ].join("\n"),
};
