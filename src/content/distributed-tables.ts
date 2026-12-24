import type { TableData } from "../data/table";
import {
  controlDecompositionRows,
  deploymentModes,
  distributedMeta,
  optimizationWaves,
  raftFeatures,
  waveMatrixRows,
} from "../data/distributed.mjs";

export const deploymentModesTable: TableData = {
  caption: "Three treedb-distributed deployment modes and durability tiers",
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

export const raftFeaturesTable: TableData = {
  caption: "Supported Raft consensus, storage, and cluster operations in treedb-distributed",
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

export const waveMatrixTable: TableData = {
  caption: "Bare-metal Raft throughput and median latency across Waves 0, 2, and 3 (0 errors across all 52 runs)",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Topology and workload",
    { content: `Wave 0 (${distributedMeta.baselineRevision})`, align: "numeric" },
    { content: `Wave 2 (${distributedMeta.wave2Revision})`, align: "numeric" },
    { content: `Wave 3 (${distributedMeta.revision})`, align: "numeric" },
    { content: "W3 / W2", align: "numeric" },
    { content: "W3 / W0", align: "numeric" },
  ],
  rows: waveMatrixRows.map(row => [
    [["strong", row.workload]],
    row.w0,
    row.w2,
    [["strong", row.w3]],
    row.w3w2,
    [["strong", row.w3w0]],
  ]),
};

export const controlDecompositionTable: TableData = {
  caption: "Wave 3 control-layer decomposition from bare non-Raft and raw TCP to full treedb-node (55 control runs, 0 errors)",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Control or full stack layer",
    { content: "256 B c=1", align: "numeric" },
    { content: "256 B c=16", align: "numeric" },
    { content: "256 B c=64", align: "numeric" },
    { content: "Linearizable read c=16", align: "numeric" },
    "What this layer isolates",
  ],
  rows: controlDecompositionRows.map(row => [
    [["strong", row.layer]],
    row.c1,
    row.c16,
    [["strong", row.c64]],
    row.lin16,
    row.takeaway,
  ]),
};

export const optimizationWavesTable: TableData = {
  caption: "Three Raft performance engineering waves in treedb-distributed",
  stickyFirst: false,
  variant: "standard",
  columns: [
    "Wave",
    "Key architectural changes landed on main",
  ],
  rows: optimizationWaves.map(row => [
    [["link", row.href, row.wave, "external"]],
    row.changes,
  ]),
};
