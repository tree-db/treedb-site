// Single source of truth for Distributed TreeDB architecture, multi-protocol HA,
// dynamic range sharding, two-speed auto-balancing, optional S3/R2 cold tiering,
// and bare-metal benchmark measurements.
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
  safekeeper: "https://github.com/tree-db/treedb-distributed/tree/main/loglet/safekeeper",
  s3cas: "https://github.com/tree-db/treedb-distributed/tree/main/loglet/s3cas",
  virtuallog: "https://github.com/tree-db/treedb-distributed/tree/main/virtuallog",
  controlplane: "https://github.com/tree-db/treedb-distributed/tree/main/controlplane",
  sim: "https://github.com/tree-db/treedb-distributed/tree/main/sim",
  firewall: "https://github.com/tree-db/treedb-distributed/blob/main/internal/repoguards/firewall_test.go",
};

export const distributedBlogLinks = {
  raftFollowerReads: "/blog/sub-millisecond-follower-reads-pure-go-raft",
  rangeSplitsSeeding: "/blog/zero-copy-btree-range-splits-and-r2-seeding",
};

export const distributedMeta = {
  revision: "3d8e8c20",
  baselineRevision: "88b4e50a",
  wave2Revision: "e3c2df8e",
  docsRevision: "9b3d2aa1",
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
};

/** @type {readonly (readonly [string, string, string])[]} */
export const distributedHeadlineMetrics = [
  ["38,780 ops/s", "1-node durable Raft (c=64) · +25.9% vs. bare sync", "#benchmarks"],
  ["298k reads/s", "SafeTime follower reads · 0.317 ms p99 · 0 ReadIndex RPCs", "#protocols"],
  ["20.27 ms p99", "3-node planned leader transfer · 0 lost writes", "#protocols"],
  ["42.71 MiB", "2,000 ranges on 1 SharedDB · +12 open FDs · 22 goroutines", "#sharding"],
  ["99.89%", "NVMe reclaimed on 80% cold demotion (4.00 GiB dataset)", "#cold-tiering"],
];

/** @type {readonly (readonly [string, string, string])[]} */
export const compactDistributedMetrics = [
  ["38,780 ops/s", "1-node durable Raft (c=64)", "/distributed#benchmarks"],
  ["298k reads/s", "SafeTime follower reads (0.317 ms p99)", "/distributed#protocols"],
  ["42.71 MiB", "2,000 ranges on 1 SharedDB (+12 FDs)", "/distributed#sharding"],
  ["4 modes", "Self-hosted, Cloud-Hot, Cold CAS, Query-Only", "/distributed#modes"],
];

export const distributedWalkthrough = [
  {
    label: "1. Replicate",
    code: "safekeeper · go.etcd.io/raft/v3 · mTLS 1.3",
    detail: "WAL-only Raft quorums batch concurrent writes with written-extent pwritev2(RWF_DSYNC) and serve HTTP, native, PostgreSQL, and MongoDB clients over one router.",
  },
  {
    label: "2. Shard in place",
    code: "SharedDB · SplitBarrier / MergeBarrier",
    detail: "Thousands of contiguous [StartKey, EndKey) ranges share one ordered TreeDB B+Tree in the embedded multi-range layer and split or merge in O(1) metadata with zero user-key copies.",
  },
  {
    label: "3. Balance load",
    code: "Two-speed AutoBalancer · EWMA telemetry",
    detail: "A fast lease loop moves hot primaries with zero byte copies, while a slow capacity loop migrates replicas through non-voting Raft learners.",
  },
  {
    label: "4. Tier cold data",
    code: "Optional -objstore · s3cas + NodeColdCache",
    detail: "Idle ranges demote online to conditional S3 or R2 logs to reclaim local NVMe space while serving cached point reads without full-object downloads.",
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
    bestFor: "Disaggregated stateless compute with independent WAL scaling and dynamic placement.",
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
    objectStore: "Published S3 / R2 snapshots + NodeColdCache (RAM-only standalone)",
    bestFor: "Stateless read-offload workers isolated from writes; standalone disables wire listeners and forwards HTTP /v1/kv/read via Control Plane.",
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
    operation: "SafeTime follower reads (nativewire ConsistencyLeaseRead, c=32, 5-run median)",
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
    topology: "3-node primary",
    writeOps: "1,706.7 w/s",
    latency: "16.81 / 57.17 ms write · 0.08 / 7.14 ms read",
    allocs: "35,608 B/op (153.3 allocs)",
  },
  {
    protocol: "pgwire",
    topology: "3-node primary",
    writeOps: "1,087.2 w/s",
    latency: "13.20 / 40.78 ms write · 11.98 / 52.77 ms read",
    allocs: "44,270 B/op (296.3 allocs)",
  },
  {
    protocol: "mongo_gateway",
    topology: "3-node primary",
    writeOps: "1,158.7 w/s",
    latency: "11.55 / 46.20 ms write · 9.94 / 47.64 ms read",
    allocs: "37,877 B/op (261.7 allocs)",
  },
  {
    protocol: "pgwire",
    topology: "3-node forwarded",
    writeOps: "561.3 w/s",
    latency: "37.90 / 95.03 ms write · 14.50 / 34.58 ms read",
    allocs: "44,435 B/op (400.5 allocs)",
  },
  {
    protocol: "mongo_gateway",
    topology: "3-node forwarded",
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
    benchmark: "Off-leader S3/R2 seeding vs. P2P TCP (256 MiB, single-host fsync=true, local S3Sim)",
    measurement: "642.3 MB/s hydrate (411.4 ms)",
    tail: "304.9 ms stage · -37.18% leader p99 delta · 0 leader bytes",
    caveats: "Local S3Sim simulator (not live cloud R2/S3 bandwidth); 16,384/16,384 keys verified on both S3 and P2P (529.8 MB/s, +17.59% leader p99 delta).",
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
    dataset: "8.0 MiB (0.8 MiB/range, 8/10 demoted, single run)",
    fullGets: "0",
    mountRead: "65.44 ms (+2.53 ms 1st read)",
    warmRam: "4.2 µs (1,054.4× vs. 4.43 ms miss)",
    warmDisk: "53 µs (83.6×)",
  },
  {
    dataset: "256.9 MiB (25.7 MiB/range, 8/10 demoted, 3-run median)",
    fullGets: "0",
    mountRead: "81.44 ms (+2.59 ms 1st read)",
    warmRam: "4.5 µs (1,000.0× vs. 4.46 ms miss)",
    warmDisk: "47 µs (95.2×)",
  },
  {
    dataset: "4,099.6 MiB (205.0 MiB/range, 16/20 demoted, single run)",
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
    area: "Written-extent WAL & RWF_DSYNC",
    components: "DiskWALStore, GroupWALStore, wal_sync_linux.go",
    details: "Geometric chunked zero-fill (256 KiB → 1 MiB → 4 MiB → maxSeg) avoids ext4 unwritten-extent stalls, fuses synced writes into Linux pwritev2(RWF_DSYNC), encodes single-buffer frames, and preserves physical-EOF torn-tail recovery.",
  },
  {
    area: "Optional S3/R2 cold tiering & cache",
    components: "VirtualLog, loglet/s3cas, NodeColdCache",
    details: "Opt-in per-range Hot↔Cold epoch handoff with zero-TOCTOU ETag fencing, bounded cold WAL depth under <prefix>/wal/... for snapshot GC safety, shared RAM and NVMe block caching, and stateless query-only read offload.",
  },
  {
    area: "Pure-Go & dependency guard",
    components: "internal/repoguards/firewall_test.go",
    details: "Compiles cleanly with CGO_ENABLED=0 on Linux and macOS. Automated AST and go.mod checks keep virtuallog consensus-library-agnostic and block hashicorp/*, bbolt, dragonboat, and treedb.dev/internal/* imports.",
  },
];

export const scopeBoundaryRows = [
  {
    area: "Replication, protocols & security",
    included: "Single-cluster WAL-only Raft (go.etcd.io/raft/v3), HTTP KV, nativewire, pgwire, mongo_gateway, TransferLeader, AdminDrain, SafeTime follower reads, non-voting learners, and TLS 1.3 mTLS.",
    excluded: "Multi-region locality pinning, witness placement, and cross-region disaster recovery.",
  },
  {
    area: "Sharding & auto-balancing",
    included: "Embedded Go library layer for dense SharedDB hosting, O(1) SplitBarrier/MergeBarrier, P2P or follower-staged S3/R2 seeding, EWMA telemetry, and two-speed auto-balancing; standalone daemons expose partition-level CLI and HTTP lifecycle APIs.",
    excluded: "Multi-range distributed transactions, 1-RTT atomic cross-range commits, and asynchronous active-active conflict resolution.",
  },
  {
    area: "Object storage & cold tiering",
    included: "Opt-in -objstore (s3://, r2://, file:///) with mode 0600 -config credentials, cloud-cold s3cas logs, and standalone query-only read isolation; per-range auto-tiering, bounded cold WAL compaction triggers, RangeCache query-only plans, and NVMe ColdCacheConfig.DiskDir run in the embedded multi-range layer.",
    excluded: "Point-in-time recovery (PITR) branches and zero-copy database cloning.",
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
    'cat > /etc/treedb/node-s3.json <<\'EOF\'',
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
};
