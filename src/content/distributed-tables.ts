import type { TableData } from "../data/table";
import {
  asyncCrdtRows,
  balancerResultsRows,
  coldMountRows,
  controlCompactRows,
  deploymentModes,
  distributedMeta,
  distributedScorecards,
  distributedTxnRows,
  haOperationsRows,
  multiProtocolRows,
  multiRegionRows,
  nvmeReclamationRows,
  pitrQueryOnlyRows,
  raftFeatures,
  scopeBoundaryRows,
  shardingMetricsRows,
  walBenchCompactRows,
} from "../data/distributed.mjs";

export const deploymentModesTable: TableData = {
  caption: "Four treedb-distributed deployment modes across bare metal and optional object storage",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Mode",
    "Binaries",
    "Durability log",
    "Snapshots",
    "Recommended fit",
  ],
  rows: deploymentModes.map(row => [
    [["strong", row.mode]],
    [["code", row.binary]],
    row.logTier,
    row.objectStore,
    row.bestFor,
  ]),
};

export const haOperationsTable: TableData = {
  caption: "3-node bare-metal NVMe failover, SafeTime follower reads, and cross-host mTLS 1.3 overhead",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Operation and test condition",
    { content: "Throughput", align: "numeric" },
    { content: "Latency", align: "numeric" },
    "Verification and caveats",
  ],
  rows: haOperationsRows.map(row => [
    [["strong", row.operation]],
    row.throughput,
    row.latency,
    row.notes,
  ]),
};

export const multiProtocolTable: TableData = {
  caption: "Multi-protocol 3-node bare-metal write and read performance (c=32, NVMe fsync=true, 5-run median)",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Protocol",
    "Topology",
    { content: "Write rate", align: "numeric" },
    "Write and read latency (p50 / p99)",
    { content: "Server allocs", align: "numeric" },
  ],
  rows: multiProtocolRows.map(row => [
    [["code", row.protocol]],
    row.topology,
    [["strong", row.writeOps]],
    row.latency,
    row.allocs,
  ]),
};

export const shardingMetricsTable: TableData = {
  caption: "Dynamic range splits, 2,000-range SharedDB density, off-leader S3Sim seeding, and 3-node sharding",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Benchmark and configuration",
    "Key measurement",
    "Tail and resource overhead",
    "Conditions and caveats",
  ],
  rows: shardingMetricsRows.map(row => [
    [["strong", row.benchmark]],
    [["strong", row.measurement]],
    row.tail,
    row.caveats,
  ]),
};

export const balancerResultsTable: TableData = {
  caption: "Two-speed auto-balancer hotspot mitigation and 3-to-5 scale-out convergence (3-run medians)",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Scenario and durability",
    "Latency or skew convergence",
    "Moves and data copied",
    "Soak and integrity verification",
  ],
  rows: balancerResultsRows.map(row => [
    [["strong", row.scenario]],
    [["strong", row.convergence]],
    row.moves,
    row.integrity,
  ]),
};

export const coldMountTable: TableData = {
  caption: "Lazy cold mount scaling and NodeColdCache speedup against local S3Sim (4 ms PUT / 2 ms GET)",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Dataset (per-range size)",
    { content: "Mount full GETs", align: "numeric" },
    { content: "Mount + 1st read p99", align: "numeric" },
    "Warm RAM p50",
    "Warm NVMe disk p50",
  ],
  rows: coldMountRows.map(row => [
    [["strong", row.dataset]],
    row.fullGets,
    [["strong", row.mountRead]],
    row.warmRam,
    row.warmDisk,
  ]),
};

export const nvmeReclamationTable: TableData = {
  caption: "Physical NVMe reclamation after 80% cold demotion from compacted steady state (stat.Blocks*512)",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Dataset (80% demoted)",
    "Compacted NVMe (before to after)",
    { content: "Reclaimed (% demoted)", align: "numeric" },
    { content: "Post-demotion cleanup", align: "numeric" },
    "Integrity check",
  ],
  rows: nvmeReclamationRows.map(row => [
    [["strong", row.dataset]],
    row.beforeAfter,
    [["strong", row.reclaimed]],
    row.maintenance,
    row.verification,
  ]),
};

export const distributedTxnTable: TableData = {
  caption: "1-RTT Parallel Commit latency, 100,000-txn qty=1 flash-sale with Jepsen Elle, and SI vs. SSI throughput",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Workload and durability",
    "Latency (p50 / p99)",
    "Throughput or path",
    "Verification and caveats",
  ],
  rows: distributedTxnRows.map(row => [
    [["strong", row.workload]],
    [["strong", row.latency]],
    row.throughput,
    row.verification,
  ]),
};

export const pitrQueryOnlyTable: TableData = {
  caption: "Zero-copy 4.00 GiB CloneDatabaseZeroCopy and OS-isolated query-only OLAP impact on local S3Sim",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Scenario and configuration",
    "Measured latency or OLTP impact",
    "Data copied or OLTP isolation",
    "Verification and profiling notes",
  ],
  rows: pitrQueryOnlyRows.map(row => [
    [["strong", row.scenario]],
    [["strong", row.latency]],
    row.isolation,
    row.audit,
  ]),
};

export const multiRegionTable: TableData = {
  caption: "Emulated 3-region WAN active-active writes, global learner reads, 2+2+1 witness failover, WAN muxing, and DR cutover",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Multi-region scenario",
    "Primary latency or RTO",
    "Throughput or resource impact",
    "Comparator and integrity audit",
  ],
  rows: multiRegionRows.map(row => [
    [["strong", row.scenario]],
    [["strong", row.latency]],
    row.impact,
    row.audit,
  ]),
};

export const asyncCrdtTable: TableData = {
  caption: "Opt-in async active-active CRDT latency vs. synchronous SSI, batch merge throughput, 1,000-seed convergence, and Range Merkle heal",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Consistency mode and workload",
    "Measured latency",
    "Throughput or convergence",
    "Parity and conflict audit",
  ],
  rows: asyncCrdtRows.map(row => [
    [["strong", row.mode]],
    [["strong", row.latency]],
    row.throughput,
    row.convergence,
  ]),
};

export const raftFeaturesTable: TableData = {
  caption: "Implemented distributed consensus, multi-protocol, sharding, ACID, branching, multi-region, and CRDT capabilities",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Capability",
    "Packages and types",
    "Implemented behavior and invariants",
  ],
  rows: raftFeatures.map(row => [
    [["strong", row.area]],
    [["code", row.components]],
    row.details,
  ]),
};

export const scopeBoundaryTable: TableData = {
  caption: "Standalone binary boundaries, composable Go library layers, and tracked profiling follow-ups",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Layer",
    "Available today",
    "Explicit boundaries and follow-up work",
  ],
  rows: scopeBoundaryRows.map(row => [
    [["strong", row.area]],
    row.included,
    row.excluded,
  ]),
};

export const distributedScorecardsTable: TableData = {
  caption: "Verified bare-metal benchmark scorecards published in tree-db/treedb-bench",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Benchmark suite",
    "Hardware and durability",
    "Verified headline results",
    "Source",
  ],
  rows: distributedScorecards.map(row => [
    [["strong", row.suite]],
    row.environment,
    row.headline,
    [["link", row.href, row.sourceLabel, "external"]],
  ]),
};

export const walBenchCompactTable: TableData = {
  caption: `Bare-metal Raft WAL throughput and median latency across three baselines (main@${distributedMeta.revision}, 52 runs, 0 errors)`,
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Topology and workload",
    { content: `Initial (${distributedMeta.baselineRevision})`, align: "numeric" },
    { content: `Relaxed WAL (${distributedMeta.wave2Revision})`, align: "numeric" },
    { content: `RWF_DSYNC (${distributedMeta.revision})`, align: "numeric" },
    { content: "Gain vs. initial", align: "numeric" },
  ],
  rows: walBenchCompactRows.map(row => [
    [["strong", row.workload]],
    row.initial,
    row.relaxed,
    [["strong", row.current]],
    [["strong", row.gain]],
  ]),
};

export const controlCompactTable: TableData = {
  caption: "Control-layer decomposition from bare non-Raft and no-op Raft to full treedb-node (55 control runs, 0 errors)",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Control or stack layer",
    { content: "256 B c=1", align: "numeric" },
    { content: "256 B c=16", align: "numeric" },
    { content: "256 B c=64", align: "numeric" },
    "What this layer isolates",
  ],
  rows: controlCompactRows.map(row => [
    [["strong", row.layer]],
    row.c1,
    row.c16,
    [["strong", row.c64]],
    row.takeaway,
  ]),
};
