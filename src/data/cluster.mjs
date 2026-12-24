// Single source of truth for TreeDB Raft consensus, clustering architecture,
// and Wave 0-3 bare-metal benchmark + control-layer measurements.
// Shared by src/pages/cluster.astro, src/content/cluster-tables.ts,
// src/pages/index.astro, scripts/markdown.mjs, scripts/reader-guides.mjs,
// and test/cluster.test.mjs.

export const clusterLinks = {
  repo: "https://github.com/tree-db/treedb-cluster",
  readme: "https://github.com/tree-db/treedb-cluster/blob/main/README.md",
  safekeeper: "https://github.com/tree-db/treedb-cluster/tree/main/loglet/safekeeper",
  s3cas: "https://github.com/tree-db/treedb-cluster/tree/main/loglet/s3cas",
  virtuallog: "https://github.com/tree-db/treedb-cluster/tree/main/virtuallog",
  controlplane: "https://github.com/tree-db/treedb-cluster/tree/main/controlplane",
  sim: "https://github.com/tree-db/treedb-cluster/tree/main/sim",
  firewall: "https://github.com/tree-db/treedb-cluster/blob/main/internal/repoguards/firewall_test.go",
  wave1: "https://github.com/tree-db/treedb-cluster/issues/77",
  wave2: "https://github.com/tree-db/treedb-cluster/issues/86",
  wave3: "https://github.com/tree-db/treedb-cluster/issues/91",
  pr94: "https://github.com/tree-db/treedb-cluster/pull/94",
  pr95: "https://github.com/tree-db/treedb-cluster/pull/95",
};

export const clusterMeta = {
  revision: "e72d1579",
  baselineRevision: "f3bb8720",
  wave2Revision: "e3f468d8",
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
  bareNonRaftSyncC64: "30,800 ops/s",
  noopRaftDiskSyncC64: "39,563 ops/s",
  noopRaftMemC64: "291,593 ops/s",
  oneNodeSpeedupVsWave0: "40.8×",
  oneNodeSpeedupVsWave2: "4.74×",
  oneNodeAdvantageOverNonRaft: "+25.9%",
  oneNodeEfficiencyVsNoop: "98.0%",
};

/** @type {readonly (readonly [string, string, string])[]} */
export const clusterHeadlineMetrics = [
  ["38,780 ops/s", "1-node durable Raft (c=64) · 40.8× vs. Wave 0", "#benchmarks"],
  ["+25.9%", "Faster than bare non-Raft sync (30,800 ops/s)", "#controls"],
  ["0.75 ms", "1-node synced write p50 (p95 0.81 ms)", "#benchmarks"],
  ["291.6k ops/s", "In-memory no-op Raft control (c=64) · 3.43×", "#controls"],
  ["CGO_ENABLED=0", "Pure-Go MIT / Apache-2.0 dependency firewall", "#features"],
];

/** @type {readonly (readonly [string, string, string])[]} */
export const compactClusterMetrics = [
  ["38,780 ops/s", "1-node durable Raft (c=64)", "/cluster#benchmarks"],
  ["+25.9%", "vs. bare non-Raft sync", "/cluster#controls"],
  ["0.75 ms", "1-node synced write p50", "/cluster#benchmarks"],
  ["3 modes", "Self-hosted, Cloud-Hot, Cold CAS", "/cluster#modes"],
];

export const clusterWalkthrough = [
  {
    label: "1. VirtualLog",
    code: "EpochCoordinator · Promote / Demote",
    detail: "Monotonic epoch fencing lets partitions switch online between hot Raft quorums and serverless S3 CAS logs without split-brain.",
  },
  {
    label: "2. Safekeeper",
    code: "go.etcd.io/raft/v3 · sharded skWorker",
    detail: "Fixed sharded worker pool with group quiescence, linearizable ReadIndex, online ConfChangeV2 membership, and zero goroutine-per-group scaling.",
  },
  {
    label: "3. Linux WAL",
    code: "Written-extent zero-fill · pwritev2(RWF_DSYNC)",
    detail: "Geometric chunked zero-fill eliminates ext4 unwritten-extent JBD2 stalls and fuses synced writes into a single RWF_DSYNC syscall.",
  },
  {
    label: "4. Simulation",
    code: "go-dst-kit · sim/ + firewall_test.go",
    detail: "Seeded deterministic simulation verifies crashes, minority partitions, message reorders, HTTP 412 fencing, and torn-tail WAL recovery.",
  },
];

export const deploymentModes = [
  {
    mode: "Mode A · selfhosted",
    binary: "treedb-node --mode=selfhosted",
    logTier: "Embedded Safekeeper Raft quorum + P2P HTTP snapshots",
    objectStore: "Zero S3 required",
    bestFor: "Single-binary HA clusters on bare metal, VMs, or Kubernetes without external object storage.",
  },
  {
    mode: "Mode B · cloud-hot",
    binary: "treedb-node + treedb-safekeeper + treedb-controlplane",
    logTier: "Disaggregated 3-AZ Safekeeper Raft WAL pool",
    objectStore: "S3 / R2 COW snapshots",
    bestFor: "Low-latency OLTP with independent compute failover, online ConfChangeV2 member replacement, and dynamic placement.",
  },
  {
    mode: "Mode C · cloud-cold",
    binary: "treedb-node --mode=cloud-cold",
    logTier: "Serverless S3 CAS WAL (PutIfAbsent / If-Match ETag)",
    objectStore: "S3 / R2 / FS backend",
    bestFor: "Zero-Raft cold tenants with strict single-writer HTTP 412 fencing and bounded WAL depth snapshot cuts.",
  },
];

export const raftFeatures = [
  {
    area: "Consensus & read consistency",
    components: "loglet/safekeeper, virtuallog",
    details: "Apache-2.0 go.etcd.io/raft/v3 with CheckQuorum, PreVote, proposal forwarding, linearizable reads (?consistency=linearizable via LinearizableWatermark / ReadIndex), local eventual reads, and safe skipping of leader-election no-op and conf-change entries.",
  },
  {
    area: "Sharded scaling & multi-tenancy",
    components: "skWorker, GroupWALStore, SharedDB",
    details: "Fixed sharded worker pool with Raft group quiescence (no goroutine-per-partition explosion), GroupWALStore cross-group commit batching, and opt-in PartitionHostConfig.SharedDB dense hosting with mandatory distinct key prefixes.",
  },
  {
    area: "Written-extent WAL & RWF_DSYNC",
    components: "DiskWALStore, GroupWALStore, wal_sync_linux.go",
    details: "Geometric chunked zero-fill (256 KiB -> 1 MiB -> 4 MiB -> maxSeg) avoids ext4 unwritten-extent splits, fused Linux pwritev2(RWF_DSYNC) gated on !unsynced, single-buffer WAL frame encoding, deferred boundary commit-only frames, and physical-EOF torn-tail safety for oversized writes.",
  },
  {
    area: "Hot-to-Cold epoch handoff",
    components: "VirtualLog, PartitionHost, loglet/s3cas",
    details: "Online Promote and Demote seal epoch E, replay committed tail records, export a zero-TOCTOU CAS-fenced snapshot cut (ExpectedETag / If-None-Match: *), advance to epoch E+1, and store cold WAL segments strictly under <prefix>/wal/... for GC safety.",
  },
  {
    area: "Control plane & cluster APIs",
    components: "treedb-controlplane, cluster/node",
    details: "Node registration and heartbeats, dynamic partition mounting, online ConfChangeV2 Safekeeper add/remove (--join, /v1/safekeeper/members), /v1/admin/* lifecycle endpoints, and Jepsen-compatible /v1/kv/{write,read,cas,delete} and /v1/txn/append handlers.",
  },
  {
    area: "Pure-Go & OSS firewall",
    components: "internal/repoguards/firewall_test.go",
    details: "Builds cleanly with CGO_ENABLED=0 on Linux and macOS. Automated AST and go.mod firewall enforces permissive OSS licenses (MIT, Apache-2.0, BSD) and blocks hashicorp/*, bbolt, dragonboat, and treedb.dev/internal/* imports.",
  },
];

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
    workload: "raft-2host (111+171) · 256 B c=64",
    w0: "581.1 (108.68 ms)",
    w2: "4,199.4 (14.30 ms)",
    w3: "4,854.0 (12.12 ms)",
    w3w2: "1.16×",
    w3w0: "8.35×",
  },
  {
    workload: "raft-2host (111+185) · 256 B c=16",
    w0: "390.2 (39.50 ms)",
    w2: "927.2 (16.80 ms)",
    w3: "1,596.7 (9.11 ms)",
    w3w2: "1.72×",
    w3w0: "4.09×",
  },
  {
    workload: "raft-2host (111+185) · 256 B c=64",
    w0: "802.4 (78.25 ms)",
    w2: "2,926.5 (21.09 ms)",
    w3: "4,495.3 (12.17 ms)",
    w3w2: "1.54×",
    w3w0: "5.60×",
  },
  {
    workload: "raft-3host-sync · 256 B c=16",
    w0: "519.4 (29.70 ms)",
    w2: "839.4 (17.96 ms)",
    w3: "1,251.1 (11.20 ms)",
    w3w2: "1.49×",
    w3w0: "2.41×",
  },
  {
    workload: "raft-3host-sync · 256 B c=64",
    w0: "821.0 (76.85 ms)",
    w2: "2,175.0 (28.54 ms)",
    w3: "2,766.5 (21.88 ms)",
    w3w2: "1.27×",
    w3w0: "3.37×",
  },
  {
    workload: "raft-3host-sync · mixed 80r/20w c=16",
    w0: "2,723 (0.08 ms)",
    w2: "4,328 (0.06 ms)",
    w3: "6,515.9 (0.04 ms)",
    w3w2: "1.51×",
    w3w0: "2.39×",
  },
  {
    workload: "raft-3host-nosync · 256 B c=64",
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
    layer: "noop-raft-1node-mem (RP-8, zero disk)",
    c1: "47,640 (0.020 ms)",
    c16: "220,150 (0.069 ms)",
    c64: "291,593 (0.194 ms)",
    lin16: "268,437 ops/s",
    takeaway: "3.43× faster than pre-Wave-3 (84.9k); pure HTTP + Safekeeper + etcd/raft.",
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
    takeaway: "Single-node NVMe fdatasync control (0.726 ms hardware floor on host111).",
  },
  {
    layer: "noop-raft-1node-disksync (RP-7)",
    c1: "1,366 (0.722 ms)",
    c16: "10,843 (1.453 ms)",
    c64: "39,563 (1.584 ms)",
    lin16: "273,633 ops/s",
    takeaway: "3.92× faster than pre-Wave-3 (10.1k); group-commits 64 writers into 1 RWF_DSYNC.",
  },
  {
    layer: "treedb-node-1node (full durable Raft)",
    c1: "1,308 (0.752 ms)",
    c16: "10,743 (1.453 ms)",
    c64: "38,617 (1.567 ms)",
    lin16: "217,893 ops/s",
    takeaway: "97.6%–98.0% of noop-raft-1node-disksync; beats bare non-Raft sync by +25.9%.",
  },
  {
    layer: "tcp-ping 111->171 (raw TCP control)",
    c1: "11.3 (99.70 ms)",
    c16: "172 (100.00 ms)",
    c64: "4,652 (11.51 ms)",
    lin16: "—",
    takeaway: "Exposes 802.11 Wi-Fi 100 ms DTIM power-save sleep when idle; 11.5 ms active RTT.",
  },
  {
    layer: "noop-raft-2host 111+171 (mem)",
    c1: "173 (3.60 ms)",
    c16: "2,239 (6.39 ms)",
    c64: "5,259 (11.32 ms)",
    lin16: "2,731 ops/s",
    takeaway: "Zero-disk 2-host ceiling; exceeds raw tcp-ping c=64 via Raft batching.",
  },
  {
    layer: "noop-raft-2host 111+171 (disksync)",
    c1: "170 (3.38 ms)",
    c16: "1,927 (7.42 ms)",
    c64: "5,180 (11.48 ms)",
    lin16: "2,663 ops/s",
    takeaway: "Only 0.16 ms (1.5%) WAL sync delta above in-memory Raft after RP-7.",
  },
  {
    layer: "tcp-ping 111->185 (raw TCP control)",
    c1: "47.8 (20.00 ms)",
    c16: "768 (20.00 ms)",
    c64: "7,347 (7.63 ms)",
    lin16: "—",
    takeaway: "Exposes 20 ms Wi-Fi power-save sleep on host185 link; 7.63 ms active RTT.",
  },
  {
    layer: "noop-raft-3host (mem)",
    c1: "251 (2.99 ms)",
    c16: "2,215 (5.71 ms)",
    c64: "3,893 (15.18 ms)",
    lin16: "3,648 ops/s",
    takeaway: "Shared Wi-Fi AP airtime contention across 2 concurrent follower streams.",
  },
  {
    layer: "noop-raft-3host (disksync)",
    c1: "156 (5.65 ms)",
    c16: "1,402 (10.32 ms)",
    c64: "3,053 (19.88 ms)",
    lin16: "2,606 ops/s",
    takeaway: "Full treedb-node raft-3host-sync (2,767 ops/s) captures 90.6% of this ceiling.",
  },
];

export const optimizationWaves = [
  {
    wave: "Wave 1 (#77)",
    href: "https://github.com/tree-db/treedb-cluster/issues/77",
    changes: "TCP framing coalescing, DiskWALStore preallocation and fdatasync, ReadIndex fast-path batching, and pipelined Raft replication.",
  },
  {
    wave: "Wave 2 (#86)",
    href: "https://github.com/tree-db/treedb-cluster/issues/86",
    changes: "Default ProfileCommandWALRelaxed for local TreeDB under Raft (eliminating redundant double-fsync), PartitionHost applyMu/opMu decoupling, baton handoff, and cached appliedWM.",
  },
  {
    wave: "Wave 3 (#91)",
    href: "https://github.com/tree-db/treedb-cluster/issues/91",
    changes: "RP-7 (#94): geometric chunked zero-fill written extents + fused Linux pwritev2(RWF_DSYNC) + single-buffer WAL framing. RP-8 (#95): fire-and-forget Append enqueueContext, wake coalescing, lazy pooled retryTimer, and sorted-slice MemoryWALStore.",
  },
];

export const clusterCommands = {
  buildAndVerify: [
    "git clone https://github.com/tree-db/treedb-cluster.git",
    "cd treedb-cluster",
    "go vet -trimpath ./...",
    "go test -trimpath -race -count=1 ./...",
    "CGO_ENABLED=0 go build -trimpath -o ./bin/treedb-node ./cmd/treedb-node",
  ].join("\n"),
  threeNodeLocal: [
    'PEERS="1=127.0.0.1:17401,2=127.0.0.1:17402,3=127.0.0.1:17403"',
    "./bin/treedb-node --mode=selfhosted --node-id=1 --role=primary --partition=demo \\",
    '  --data-dir=/tmp/tdb-n1 --http-addr=127.0.0.1:18401 --raft-addr=127.0.0.1:17401 --peers="$PEERS" &',
    "./bin/treedb-node --mode=selfhosted --node-id=2 --role=follower --partition=demo \\",
    '  --data-dir=/tmp/tdb-n2 --http-addr=127.0.0.1:18402 --raft-addr=127.0.0.1:17402 --peers="$PEERS" &',
    "./bin/treedb-node --mode=selfhosted --node-id=3 --role=follower --partition=demo \\",
    '  --data-dir=/tmp/tdb-n3 --http-addr=127.0.0.1:18403 --raft-addr=127.0.0.1:17403 --peers="$PEERS" &',
    "",
    "# Write through Raft quorum and perform a linearizable ReadIndex read",
    "curl -sf -X PUT -d 'Honolulu' http://127.0.0.1:18401/kv/city:hnl",
    "curl -sf 'http://127.0.0.1:18401/kv/city:hnl?consistency=linearizable'",
  ].join("\n"),
};
