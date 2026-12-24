/** @typedef {import("./table.ts").TableContent} TableContent */
/** @typedef {import("./table.ts").TableData} TableData */

export const rlsBenchSource = {
  harness: "https://github.com/tree-db/treedb-bench/tree/main/cmd/rls_columnar_bench",
  wave1Scorecard: "https://github.com/tree-db/treedb-bench/blob/main/cmd/rls_columnar_bench/scorecard_host171_6de680df.json",
  wave2Scorecard: "https://github.com/tree-db/treedb-bench/blob/main/cmd/rls_columnar_bench/scorecard_host171_371aa9a7.json",
  wave1Tracker: "https://github.com/tree-db/treedb/issues/1157",
  wave2Tracker: "https://github.com/tree-db/treedb/issues/1236",
  wave2PR: "https://github.com/tree-db/treedb-bench/pull/101",
};

export const rlsBenchEvidence = {
  host: "host171 (Intel Core Ultra 5 225F 10c, 30 GiB RAM, NVMe, Go 1.26.0, Linux amd64)",
  baselineSha: "079673ad",
  wave1Sha: "6de680df",
  wave2Sha: "371aa9a7",
  benchSha: "15b57aa04e2d5f088e5a2ba1271d2a4832df702c",
  scaleRows: "300,000",
  scale1M: "1,000,200",
  burstConc: "60",
  clusteredSidecarMs: "0.127 ms",
  clusteredSidecarQps: "47,696 QPS",
  pureMetaMs: "0.194 ms",
  pureMetaDirectMs: "0.190 ms",
  indexedRlsMaxGain: "20.0×",
  indexedMaxGain: "30.3×",
  semiJoinGain: "62.9×",
  abac300kMs: "59.431 ms",
  abac1mMs: "186.867 ms",
  declarativeRangeMs: "0.371–0.920 ms",
};

/** @type {readonly (readonly [string, string])[]} */
export const rlsBenchMetrics = [
  ["47,696 QPS", "60-tenant clustered sidecar burst (0.127 ms single-query, 0 docs read)"],
  ["0.194 ms", "Compiled RLS global KPI from pure-part metadata (parts_pruned=1/1, 0 docs)"],
  ["20.0× / 30.3×", "Wave 2 indexed GROUP BY speedup (RLS multi-org / non-RLS IsNotNull, 0 docs)"],
  ["62.9×", "RLS columnar foreign semi-join vs. opaque fallback (0.174 ms vs. 10.944 ms)"],
];

/** @param {TableContent} value @param {string} [suffix] @returns {TableContent} */
const strong = (value, suffix) => suffix ? [["strong", value], suffix] : [["strong", value]];
/** @param {string} content */
const numeric = (content) => ({ content, align: /** @type {const} */ ("numeric") });

/** @satisfies {TableData} */
export const rlsQueryTable = {
  caption: "A. Single-Query Multi-Tenant RLS & Columnar Analytics (Wave 1 6de680df → Wave 2 371aa9a7 · host171)",
  stickyFirst: true,
  columns: [
    "Dataset · Workload",
    "Wave 1 (6de680df)",
    "Wave 2 (371aa9a7)",
    ...["Primary Docs", "Delta"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "mt_interleaved_idx"], " (300k, indexed) · ", ["code", "NoRLS_ExplicitTenant"]],
        [["code", "indexed_row_scan"], " 10.943 ms"],
        [["strong", "0.373 ms"], " (", ["code", "columnar_scan"], ")"],
        strong("0"),
        strong("29.4×"),
      ],
    },
    {
      highlight: true,
      cells: [
        [["strong", "mt_interleaved_idx"], " (300k, indexed) · ", ["code", "MixedResidual_IsNotNull_NoRLS"]],
        [["code", "indexed_row_scan"], " 10.501 ms"],
        [["strong", "0.347 ms"], " (", ["code", "columnar_scan"], ")"],
        strong("0"),
        strong("30.3×"),
      ],
    },
    {
      highlight: true,
      cells: [
        [["strong", "mt_interleaved_idx"], " (300k, indexed) · ", ["code", "RLS_MultiOrg_TenantIDs"]],
        [["code", "indexed_row_scan"], " 30.203 ms"],
        [["strong", "1.512 ms"], " (", ["code", "columnar_scan"], ")"],
        strong("0"),
        strong("20.0×"),
      ],
    },
    [
      [["strong", "mt_interleaved_idx"], " (300k, indexed) · ", ["code", "RLS_DefaultEq_QueryExecute"]],
      [["code", "indexed_row_scan"], " 10.433 ms"],
      [["strong", "1.208 ms"], " (", ["code", "columnar_scan"], ")"],
      "0",
      strong("8.6×"),
    ],
    [
      [["strong", "mt_interleaved_idx"], " (300k, indexed) · ", ["code", "RLS_Declarative_ReadFilter"]],
      [["code", "indexed_row_scan"], " 10.227 ms"],
      [["strong", "0.912 ms"], " (", ["code", "columnar_scan"], ")"],
      "0",
      strong("11.2×"),
    ],
    [
      [["strong", "mt_interleaved"], " (300k) · ", ["code", "RLS_Sidecar_GroupCount"]],
      [["code", "query_ready_base_delta"], " 4.005 ms"],
      [["strong", "1.782 ms"], " (", ["code", "query_ready_base_delta"], ")"],
      "0",
      strong("2.25×"),
    ],
    [
      [["strong", "mt_interleaved"], " (300k) · ", ["code", "MixedResidual_LateMatTopN_NoRLS"]],
      "Added in Wave 2",
      [["strong", "1.321 ms"], " (", ["code", "late_materialized_topn"], ")"],
      "10 / 300k",
      "Verified",
    ],
    [
      [["strong", "mt_clustered"], " (300k) · ", ["code", "RLS_DefaultEq_QueryExecute"]],
      [["code", "columnar_scan"], " 0.353 ms"],
      [["strong", "0.327 ms"], " (", ["code", "columnar_scan"], ")"],
      "0",
      "1.08× (64.4× vs. pre-sprint)",
    ],
    [
      [["strong", "mt_clustered"], " (300k) · ", ["code", "RLS_Sidecar_GroupCount"]],
      [["code", "query_ready_base_delta"], " 0.134 ms"],
      [["strong", "0.127 ms"], " (", ["code", "query_ready_base_delta"], ")"],
      "0",
      "1.05×",
    ],
    [
      [["strong", "mt_1m_clustered"], " (1M) · ", ["code", "RLS_DefaultEq_QueryExecute"]],
      [["code", "columnar_scan"], " 0.548 ms"],
      [["strong", "0.522 ms"], " (", ["code", "columnar_scan"], ")"],
      "0",
      "1.05×",
    ],
    {
      highlight: true,
      cells: [
        [["strong", "pure_tenant_parts"], " · ", ["code", "RLS_PurePart_QueryExecute_Meta"]],
        "Added in Wave 2",
        [["strong", "0.194 ms"], " (", ["code", "parts_pruned=1/1"], ")"],
        strong("0"),
        "Parity w/ direct 0.190 ms",
      ],
    },
    [
      [["strong", "covering_count"], " · ", ["code", "RLS_CoveringIndex_Count"]],
      [["code", "covering=true"], " 0.007 ms"],
      [["strong", "0.007 ms"], " (6 µs min)"],
      "0",
      "Parity",
    ],
    [
      [["strong", "join_semijoin_rls"], " · ", ["code", "LookupSemiJoin_ColumnarRLS"]],
      [["code", "parallel_projected_scan"], " 0.249 ms"],
      [["strong", "0.174 ms"], " vs. 10.944 ms opaque"],
      "40 vs. 374",
      [["strong", "1.43×"], " (62.9× vs. opaque)"],
    ],
  ],
};

/** @satisfies {TableData} */
export const rlsBurstTable = {
  caption: "B. Monday-Morning Concurrent Bursts (60 Concurrent Tenants × 2 Queries = 120 Queries · Wave 2: 0 Primary Docs · host171)",
  stickyFirst: true,
  columns: [
    "Dataset · Burst Mode",
    "Wave 2 Route",
    ...["Wave 1 QPS (p50)", "Wave 2 QPS", "Wave 2 p50 / p95", "Delta"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "mt_clustered"], " (300k) · ", ["code", "RLS_Sidecar_GroupCount"]],
        [["code", "query_ready_base_delta"]],
        "49,378 QPS (0.35 ms)",
        strong("47,696 QPS"),
        "0.37 / 1.37 ms",
        "Parity",
      ],
    },
    [
      [["strong", "mt_clustered"], " (300k) · ", ["code", "RLS_CountOnly_QueryExecute"]],
      [["code", "column_sidecar"]],
      "42,330 QPS (0.50 ms)",
      strong("42,982 QPS"),
      "0.53 / 1.88 ms",
      "+2%",
    ],
    {
      highlight: true,
      cells: [
        [["strong", "mt_clustered"], " (300k) · ", ["code", "RLS_DefaultEq_CountSum"]],
        [["code", "columnar_scan"]],
        "10,976 QPS (3.73 ms)",
        strong("13,405 QPS"),
        "2.85 / 6.31 ms",
        strong("+22%"),
      ],
    },
    [
      [["strong", "mt_1m_clustered"], " (1M) · ", ["code", "RLS_CountOnly_QueryExecute"]],
      [["code", "column_sidecar"]],
      "15,850 QPS (0.82 ms)",
      strong("15,601 QPS"),
      "1.01 / 2.97 ms",
      "Parity",
    ],
    [
      [["strong", "mt_1m_clustered"], " (1M) · ", ["code", "RLS_Sidecar_GroupCount"]],
      [["code", "query_ready_base_delta"]],
      "17,120 QPS (1.21 ms)",
      strong("15,000 QPS"),
      "1.50 / 5.14 ms",
      "-12%",
    ],
    [
      [["strong", "mt_1m_clustered"], " (1M) · ", ["code", "RLS_DefaultEq_CountSum"]],
      [["code", "columnar_scan"]],
      "3,964 QPS (12.68 ms)",
      strong("4,401 QPS"),
      "11.18 / 17.66 ms",
      strong("+11%"),
    ],
    {
      highlight: true,
      cells: [
        [["strong", "mt_interleaved_idx"], " (300k) · ", ["code", "RLS_DefaultEq_CountSum"]],
        [["code", "columnar_scan"]],
        "1,098 QPS (36.85 ms · indexed_row_scan · 120k docs)",
        strong("1,430 QPS"),
        "20.11 / 62.66 ms",
        strong("+30%"),
      ],
    },
    [
      [["strong", "mt_interleaved"], " (300k) · ", ["code", "RLS_DefaultEq_CountSum"]],
      [["code", "columnar_scan"]],
      "1,193 QPS (19.86 ms)",
      strong("1,403 QPS"),
      "13.26 / 40.89 ms",
      strong("+18%"),
    ],
  ],
};

export const rlsBenchReproduction = `git clone https://github.com/tree-db/treedb-bench.git
cd treedb-bench
git checkout ${rlsBenchEvidence.benchSha}
cd cmd/rls_columnar_bench
go run . -rows 300000 -rows-1m 1000200 -burst-conc 60 -warmup 2 -iters 8 -out /tmp/rls_bench.json`;

export function rlsBenchMarkdown() {
  return `### Multi-tenant RLS & columnar analytics (\`treedb@${rlsBenchEvidence.wave2Sha}\`, \`host171\`)

Measured on exclusive bare-metal \`${rlsBenchEvidence.host}\` via [\`tree-db/treedb-bench/cmd/rls_columnar_bench\`](${rlsBenchSource.harness}) (commit \`${rlsBenchEvidence.benchSha}\`, \`-rows 300000 -rows-1m 1000200 -burst-conc 60 -warmup 2 -iters 8\`). Separate untimed correctness passes validated ground-truth parity across the query cases and each burst tenant, and all timed queries and bursts reported \`0\` execution errors. Raw artifacts: [Wave 1 \`6de680df\`](${rlsBenchSource.wave1Scorecard}) · [Wave 2 \`371aa9a7\`](${rlsBenchSource.wave2Scorecard}) · Trackers: [\`tree-db/treedb#1157\`](${rlsBenchSource.wave1Tracker}) & [\`#1236\`](${rlsBenchSource.wave2Tracker}).

- **Indexed \`GROUP BY\` columnar routing (\`#1246\`, \`mt_interleaved_idx\` 300k rows):** unbudgeted analytical \`GROUP BY\` over non-unique dictionary-encoded indexes switched from \`indexed_row_scan\` to \`columnar_scan\` (\`0\` primary docs) — RLS-enabled: \`RLS_MultiOrg_TenantIDs\` \`30.203 -> 1.512 ms\` (\`20.0x\`), \`RLS_Declarative_ReadFilter\` \`10.227 -> 0.912 ms\` (\`11.2x\`), \`RLS_DefaultEq_QueryExecute\` \`10.433 -> 1.208 ms\` (\`8.6x\`); non-RLS: \`NoRLS_ExplicitTenant\` \`10.943 -> 0.373 ms\` (\`29.4x\`), \`MixedResidual_IsNotNull_NoRLS\` \`10.501 -> 0.347 ms\` (\`30.3x\`); 60-tenant burst \`RLS_DefaultEq_CountSum\` rose \`1,098 -> 1,430 QPS\` (\`+30%\`).
- **Single-query RLS, metadata-direct, Top-N & foreign semi-join highlights:**
  - \`pure_tenant_parts_colonly\` (\`#1247\`): \`RLS_PurePart_QueryExecute_Meta\` runs in **\`0.194 ms\`** (\`parts_pruned=1/1\`, \`0\` docs), matching direct \`Collection.QueryColumnMetadataAggregates\` (\`0.190 ms\`); \`covering_count_rowschema\` \`RLS_CoveringIndex_Count\` hits **\`0.007 ms\`** (\`6 us\` min, \`0\` docs).
  - \`mt_clustered\` (300k) & \`mt_1m_clustered\` (1M): \`RLS_DefaultEq_QueryExecute\` runs in \`0.327 ms\` (\`64.4x\` vs. pre-sprint \`079673ad\` \`21.072 ms\`) and \`0.522 ms\` (\`0\` docs); \`RLS_Sidecar_GroupCount\` runs in \`0.127 ms\` (300k) and \`0.302 ms\` (1M, \`0\` docs).
  - \`mt_interleaved\` (300k): \`RLS_DefaultEq_QueryExecute\` runs in \`1.049 ms\` (\`20.5x\` vs. pre-sprint \`079673ad\` \`21.528 ms\`, \`0\` docs); \`RLS_Sidecar_GroupCount\` improved \`4.005 -> 1.782 ms\` (\`2.25x\` via \`#1244\` \`skipFlush\`, \`0\` docs); \`MixedResidual_LateMatTopN_NoRLS\` runs in \`1.321 ms\` reading only \`10\` of \`300,000\` docs (\`#1250\`).
  - \`join_semijoin_rls\`: \`LookupSemiJoin_ColumnarRLS\` improved \`0.249 -> 0.174 ms\` (\`1.43x\` Wave 1 -> Wave 2, \`40\` docs) vs. \`10.944 ms\` (\`374\` docs) for \`LookupSemiJoin_OpaqueFallback\` (**\`62.9x\`** faster than opaque fallback).
- **Monday-morning 60-tenant concurrent bursts (\`0\` primary docs):**
  - \`mt_clustered\` (300k): \`RLS_Sidecar_GroupCount\` **\`47,696 QPS\`** (\`p50=0.37 ms\`), \`RLS_CountOnly_QueryExecute\` **\`42,982 QPS\`** (\`p50=0.53 ms\`), \`RLS_DefaultEq_CountSum\` **\`13,405 QPS\`** (\`+22%\` vs. Wave 1 \`10,976 QPS\`, \`p50=2.85 ms\`).
  - \`mt_1m_clustered\` (1M rows): \`RLS_CountOnly_QueryExecute\` **\`15,601 QPS\`** (\`p50=1.01 ms\`), \`RLS_Sidecar_GroupCount\` **\`15,000 QPS\`** (\`p50=1.50 ms\`), \`RLS_DefaultEq_CountSum\` **\`4,401 QPS\`** (\`+11%\` vs. Wave 1 \`3,964 QPS\`, \`p50=11.18 ms\`).
  - \`mt_interleaved\` (300k): \`RLS_DefaultEq_CountSum\` **\`1,403 QPS\`** (\`+18%\` vs. Wave 1 \`1,193 QPS\`, \`p50=13.26 ms\`).
  - \`mt_interleaved_idx\` (300k, indexed): \`RLS_DefaultEq_CountSum\` **\`1,430 QPS\`** (\`columnar_scan\`, \`0\` docs; \`+30%\` vs. Wave 1 \`1,098 QPS\` on \`indexed_row_scan\` reading \`120,000\` docs, \`p50=20.11 ms\`).
- **Security parity (\`#1248\`):** unified JSON duplicate-key (last-key-wins) and strict \`encoding/json\` Unicode/UTF-8 parity across RLS, \`RowFieldProjector\`, flat & nested secondary indexes, covering guards, hybrid Template-V1 ingest, and oracle-free retained-document fallback.
- **Honest caveats:** arbitrary Go \`ReadPredicate\` closures (\`RLS_CustomABAC_Closure\`) cannot push down into columnar parts and evaluate fail-closed row-by-row (\`${rlsBenchEvidence.abac300kMs}\` at 300k, \`${rlsBenchEvidence.abac1mMs}\` at 1M) — express ABAC rules via declarative \`RLSPolicy.ReadFilter\` (\`${rlsBenchEvidence.declarativeRangeMs}\`, \`0\` docs) for columnar pushdown; bound RLS integer \`AVG\` declines metadata-direct to keep exact float64 rounding parity across pure vs. mixed/indexed layouts.`;
}
