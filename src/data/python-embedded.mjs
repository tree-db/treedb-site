/** @typedef {import("./table.ts").TableContent} TableContent */
/** @typedef {import("./table.ts").TableData} TableData */

const FROZEN_RESULTS_BASE = "https://github.com/tree-db/treedb-bench/blob/5cfee9f2cbda61fba640d80bf16090ec4e4c2a19/benchmarks/python_embedded/results";
const FROZEN_MAIN_RESULTS_BASE = "https://github.com/tree-db/treedb-bench/blob/15da8b3f9be4dfb2e93863f1034b20e373bd4af7/benchmarks/python_embedded/results";

export const pythonEmbeddedSource = {
  harness: "https://github.com/tree-db/treedb-bench/tree/15da8b3f9be4dfb2e93863f1034b20e373bd4af7/benchmarks/python_embedded",
  benchPr137: "https://github.com/tree-db/treedb-bench/pull/137",
  cb10mReport: `${FROZEN_RESULTS_BASE}/host171_2026-12-26_cb-10m/report.md`,
  cb10mPayload: `${FROZEN_RESULTS_BASE}/host171_2026-12-26_cb-10m/site_payload.json`,
  cb10mMem4gReport: `${FROZEN_RESULTS_BASE}/host171_2026-12-26_cb-10m_mem4g_gomemlimit/report.md`,
  cb1mReport: `${FROZEN_RESULTS_BASE}/host171_2026-12-26_cb-1m/report.md`,
  cb1mMem4gReport: `${FROZEN_RESULTS_BASE}/host171_2026-12-26_cb-1m_mem4g/report.md`,
  cb1mSqliteReport: `${FROZEN_RESULTS_BASE}/host171_2026-12-26_cb-1m_sqlite/report.md`,
  cb10mMainSummary: `${FROZEN_MAIN_RESULTS_BASE}/clickbench_post1531_cb10m_host171/summary.json`,
  cb1mMainSummary: `${FROZEN_MAIN_RESULTS_BASE}/clickbench_post1531_cb1m_host171/summary.json`,
  jb10mReport: `${FROZEN_MAIN_RESULTS_BASE}/jsonbench_jb10m_host171/jsonbench_report.md`,
  jb10mSummary: `${FROZEN_MAIN_RESULTS_BASE}/jsonbench_jb10m_host171/summary.json`,
  jb1mReport: `${FROZEN_MAIN_RESULTS_BASE}/jsonbench_jb1m_host171/jsonbench_report.md`,
  jb1mSummary: `${FROZEN_MAIN_RESULTS_BASE}/jsonbench_jb1m_host171/summary.json`,
  bindingsRepo: "https://github.com/tree-db/treedb-integrations/tree/main/python/treedb",
};

export const pythonEmbeddedEvidence = {
  host: "10-core Intel Core Ultra 5 225F (30.4 GiB RAM, NVMe SSD, Linux x86_64, Python 3.14.4)",
  treedbVersion: "v0.1.25",
  treedbCommit: "f6cac9a6",
  integrationsCommit: "d5de4f7f",
  benchCommit: "e8e5d92d",
  wheelSha256: "da37b878edab6c4f9e009d48aaca6549c441f345ab02ead06fd28daab1aee288",
  mainTreedbCommit: "3fb6fc69",
  mainIntegrationsCommit: "bc2504bf",
  mainBenchCommit: "15da8b3f",
  parquet10mSha256: "1b4770a9d49e497bd167c9dcf4e4638b682cccde5bda72a3a18b5c0fc3cb3968",
  parquet1mSha256: "cf98a2988fe44e8cb0a71fba7893c5f569ea6037edc5539ee691aab33a8adc98",
  parquet10mSize: "1.37 GiB",
  parquet1mSize: "113.7 MiB",
  bluesky10mSize: "4.52 GiB (4,633.4 MiB)",
  bluesky10mBytes: "4,858,503,609 bytes",
  bluesky1mSize: "458.5 MiB",
  bluesky1mBytes: "480,778,277 bytes",
  queryTotal10m: "0.563 s",
  queryTotal10mMain: "0.547 s",
  queryTotal10mDuckdb: "1.649 s",
  queryTotal10mPolars: "2.546 s",
  queryTotal10mParquetView: "3.210 s",
  q2210m: "0.026 s",
  q2210mMain: "0.0265 s",
  q2210mDuckdb: "0.060 s",
  compactedDisk10m: "918.4 MiB",
  compactedDisk10mTotal: "922.4 MiB",
  compactedDisk10mMain: "917.8 MiB",
  compactedDisk10mMainTotal: "921.8 MiB",
  compactRss10mBaseline: "8.45 GiB",
  compactRss10mMain: "4.34 GiB (4,446.8 MiB)",
  arrow10mColdBaseline: "0.223 s",
  arrow10mColdMain: "0.045 s",
  arrow1mColdBaseline: "0.084 s",
  arrow1mColdMain: "0.045 s",
  duckdbDisk10m: "1.7 GiB",
  loadRss10m: "3.4 GiB",
  duckdbLoadRss10m: "8.5 GiB",
  mem4gTotal10m: "0.530 s",
  mem4gRss10m: "3.5 GiB",
  goControl10m: "0.800 s",
  goControl10mQ22: "0.157 s",
  goControl1m: "0.154 s",
  jb10mQueryScan: "0.036 s",
  jb10mQueryAgg: "0.025 s",
  jb10mQueryDuckdb: "8.873 s",
  jb10mQueryPolars: "7.869 s",
  jb10mQueryJsonView: "12.095 s",
  jb10mDiskScan: "1,048.5 MiB",
  jb10mDiskDuckdb: "2,698.5 MiB",
  jb10mArrowScan: "0.012 s",
  jb1mQueryScan: "0.0062 s",
  jb1mDiskScan: "103.4 MiB",
};

/** @type {readonly (readonly [string, string])[]} */
export const pythonEmbeddedMetrics = [
  ["0.036 s", "5 warm Bluesky JSON queries on 10M events (main, forced scan; 247× vs. persistent DuckDB)"],
  ["0.563 s", "43 warm ClickBench queries on 10M rows (v0.1.25; 2.93× vs. persistent DuckDB; 0.547 s on main)"],
  ["4.34 GiB RSS", "10M ClickBench compaction peak memory on main (-48.6% vs. v0.1.25’s 8.45 GiB)"],
  ["0.045 s", "1M-row ClickBench Arrow export on main (fresh process, 4.98× faster than v0.1.25; 0.012 s warm on JSON)"],
];

/** @param {TableContent} value @param {string} [suffix] @returns {TableContent} */
const strong = (value, suffix) => suffix ? [["strong", value], suffix] : [["strong", value]];
/** @param {string} content */
const numeric = (content) => ({ content, align: /** @type {const} */ ("numeric") });

/** @satisfies {TableData} */
export const pythonJsonBench10mTable = {
  caption: "10M Bluesky Firehose JSON events (4.52 GiB NDJSON): ingest, lossless disk, 5 warm queries and warm 1M-row Arrow export",
  stickyFirst: false,
  columns: [
    "Engine & Durability",
    ...["Ingest & Compact", "Compacted Disk", "5 Warm Queries", "1M Arrow Extract"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "TreeDB (main · forced scan)"], ["br"], "Durable WAL · lossless JSON"],
        [["strong", "7.34 s"], " load (11.0 GiB RSS)", ["br"], "1.76 s compact (2.7 GiB RSS)"],
        [["strong", "1,048.5 MiB"], " WAL-excl (4.42×)", ["br"], "1,052.5 MiB total"],
        [["strong", "0.036 s"], " (247× vs. DuckDB)", ["br"], "731 MiB RSS"],
        [["strong", "0.012 s"], " warm", ["br"], "467 MiB RSS"],
      ],
    },
    {
      highlight: true,
      cells: [
        [["strong", "TreeDB (main · stored counts)"], ["br"], "Durable WAL · lossless JSON"],
        [["strong", "7.04 s"], " load (6.9 GiB RSS)", ["br"], "3.17 s compact (7.4 GiB RSS)"],
        ["1,049.7 MiB WAL-excl (4.41×)", ["br"], "1,053.7 MiB total"],
        [["strong", "0.025 s"], " (358× vs. DuckDB)", ["br"], "788 MiB RSS"],
        [["strong", "0.012 s"], " warm", ["br"], "448 MiB RSS"],
      ],
    },
    [
      [["strong", "DuckDB 2.0.1"], ["br"], "Durable · persistent JSON"],
      ["22.05 s load (6.5 GiB RSS)", ["br"], "0.04 s checkpoint"],
      ["2,698.5 MiB (1.72×)", ["br"], "No separate WAL"],
      ["8.873 s (baseline)", ["br"], "3.6 GiB RSS"],
      ["0.333 s warm", ["br"], "1.7 GiB RSS"],
    ],
    [
      [["strong", "Polars 2.2.0"], ["br"], "Ephemeral · NDJSON scan"],
      ["Lazy scan bind", ["br"], "No persistent store"],
      ["Reads NDJSON directly", ["br"], "4.52 GiB input file"],
      ["7.869 s", ["br"], "5.2 GiB RSS"],
      ["0.205 s warm", ["br"], "1.1 GiB RSS"],
    ],
    [
      [["strong", "DuckDB JSON View"], ["br"], "Ephemeral · NDJSON scan"],
      ["0.038 s view bind", ["br"], "No persistent store"],
      ["Reads NDJSON directly", ["br"], "4.52 GiB input file"],
      ["12.095 s", ["br"], "1.5 GiB RSS"],
      ["1.505 s warm", ["br"], "472 MiB RSS"],
    ],
  ],
};

/** @satisfies {TableData} */
export const pythonJsonBench10mPerQueryTable = {
  caption: "Per-query warm medians across 10M Bluesky Firehose JSON events (3 tries per query, UTC result hash parity vs. persistent DuckDB)",
  stickyFirst: false,
  columns: [
    "Query (10M Events)",
    ...["TreeDB (scan)", "TreeDB (counts)", "DuckDB", "Polars"].map(numeric),
  ],
  rows: [
    [
      "Events by collection",
      "0.0011 s",
      strong("0.0004 s"),
      "0.4564 s",
      "1.3775 s",
    ],
    [
      "Distinct authors by collection",
      "0.0110 s",
      strong("0.0105 s"),
      "2.6173 s",
      "1.7945 s",
    ],
    [
      "Posts, reposts and likes by hour",
      "0.0100 s",
      strong("0.0005 s"),
      "2.6131 s",
      "1.5483 s",
    ],
    [
      "First three authors to post",
      "0.0004 s",
      strong("0.0002 s"),
      "1.5585 s",
      "1.5788 s",
    ],
    [
      "Longest posting spans by author",
      "0.0134 s",
      strong("0.0131 s"),
      "1.6281 s",
      "1.5703 s",
    ],
    {
      highlight: true,
      cells: [
        [["strong", "Sum of 5 warm medians"]],
        strong("0.0360 s"),
        strong("0.0248 s"),
        "8.8734 s",
        "7.8695 s",
      ],
    },
  ],
};

/** @satisfies {TableData} */
export const pythonJsonBench1mTable = {
  caption: "1M Bluesky Firehose JSON events (458.5 MiB NDJSON): adding SQLite 3.46.1 (WAL/FULL) and 1,000-op mixed JSON OLTP",
  stickyFirst: false,
  columns: [
    "Engine & Durability",
    ...["Ingest & Compact", "Compacted Disk", "5 Warm Queries", "1k OLTP & 1M Extract"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "TreeDB (main · forced scan)"], ["br"], "Durable WAL · lossless JSON"],
        ["1.23 s load (3.9 GiB RSS)", ["br"], "0.30 s compact (652 MiB RSS)"],
        [["strong", "103.4 MiB"], " WAL-excl (4.43×)", ["br"], "107.4 MiB total"],
        [["strong", "0.0062 s"], " (149× vs. DuckDB)", ["br"], "230 MiB RSS"],
        ["1k lookups: 0.021 s", ["br"], "1k inserts: ", ["strong", "0.173 s"], ["br"], "1M Arrow: ", ["strong", "0.013 s"], " warm"],
      ],
    },
    {
      highlight: true,
      cells: [
        [["strong", "TreeDB (main · stored counts)"], ["br"], "Durable WAL · lossless JSON"],
        [["strong", "1.13 s"], " load (3.4 GiB RSS)", ["br"], "0.62 s compact (1.6 GiB RSS)"],
        ["104.2 MiB WAL-excl (4.40×)", ["br"], "108.2 MiB total"],
        ["0.0077 s (119× vs. DuckDB)", ["br"], "255 MiB RSS"],
        ["1k lookups: 0.031 s", ["br"], "1k inserts: 0.184 s", ["br"], "1M Arrow: ", ["strong", "0.013 s"], " warm"],
      ],
    },
    [
      [["strong", "DuckDB 2.0.1"], ["br"], "Durable · persistent JSON"],
      ["2.85 s load (1.5 GiB RSS)", ["br"], "0.04 s checkpoint"],
      ["241.0 MiB (1.90×)", ["br"], "No separate WAL"],
      ["0.919 s (baseline)", ["br"], "910 MiB RSS"],
      ["1k lookups: 0.273 s", ["br"], "1k inserts: 0.723 s", ["br"], "1M Arrow: 0.276 s warm"],
    ],
    [
      [["strong", "SQLite 3.46.1"], ["br"], "Durable · WAL/FULL"],
      ["1.75 s load (87 MiB RSS)", ["br"], "1.30 s VACUUM"],
      ["501.7 MiB (0.91×)", ["br"], "No separate WAL"],
      ["5.654 s", ["br"], "85 MiB RSS"],
      ["1k lookups: ", ["strong", "0.0026 s"], ["br"], "1k inserts: 0.251 s", ["br"], "1M Arrow: 1.812 s warm"],
    ],
    [
      [["strong", "Polars 2.2.0"], ["br"], "Ephemeral · NDJSON scan"],
      ["Lazy scan bind", ["br"], "No persistent store"],
      ["Reads NDJSON directly", ["br"], "458.5 MiB input file"],
      ["0.797 s", ["br"], "762 MiB RSS"],
      ["No durable OLTP", ["br"], "1M Arrow: 0.208 s warm"],
    ],
    [
      [["strong", "DuckDB JSON View"], ["br"], "Ephemeral · NDJSON scan"],
      ["0.038 s view bind", ["br"], "No persistent store"],
      ["Reads NDJSON directly", ["br"], "458.5 MiB input file"],
      ["1.322 s", ["br"], "1.1 GiB RSS"],
      ["No durable OLTP", ["br"], "1M Arrow: 0.358 s warm"],
    ],
  ],
};

/** @satisfies {TableData} */
export const python10mTable = {
  caption: "10M ClickBench rows (v0.1.25 baseline): Parquet ingest, compacted disk, 43 warm queries, 1k OLTP and fresh-process 1M-row extract",
  stickyFirst: false,
  columns: [
    "Engine & Durability",
    ...["Ingest & Compact", "Compacted Disk", "43 Warm Queries", "1k OLTP & 1M Extract"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "TreeDB v0.1.25"], ["br"], "Durable WAL · columnar"],
        ["13.83 s load (3.4 GiB RSS)", ["br"], "10.48 s compact (8.45 GiB RSS)"],
        [["strong", "918.4 MiB"], " WAL-excl", ["br"], "922.4 MiB total"],
        [["strong", "0.563 s"], " (Q22 0.026 s)", ["br"], "4.9 GiB RSS"],
        ["1k lookups: ", ["strong", "0.021 s"], ["br"], "1k inserts: ", ["strong", "0.188 s"], ["br"], "1M Arrow: 0.223 s fresh"],
      ],
    },
    [
      [["strong", "DuckDB 2.0.1"], ["br"], "Durable · persistent"],
      ["9.91 s load (8.5 GiB RSS)", ["br"], "No separate compact"],
      ["1.7 GiB", ["br"], "No separate WAL"],
      ["1.649 s (Q22 0.060 s)", ["br"], "2.7 GiB RSS"],
      ["1k lookups: 0.260 s", ["br"], "1k inserts: 0.900 s", ["br"], "1M Arrow: 0.073 s fresh"],
    ],
    [
      [["strong", "Polars 2.2.0"], ["br"], "Ephemeral · Parquet scan"],
      ["0.0001 s lazy bind", ["br"], "64.5 MiB RSS"],
      ["Reads Parquet directly", ["br"], "1.37 GiB input file"],
      ["2.546 s (Q22 0.119 s)", ["br"], "2.1 GiB RSS"],
      ["No durable OLTP", ["br"], "1M DataFrame: ", ["strong", "0.026 s"], " fresh"],
    ],
    [
      [["strong", "DuckDB Parquet View"], ["br"], "Ephemeral · Parquet scan"],
      ["0.042 s view bind", ["br"], "103.4 MiB RSS"],
      ["Reads Parquet directly", ["br"], "1.37 GiB input file"],
      ["3.210 s (Q22 0.184 s)", ["br"], "1.3 GiB RSS"],
      ["No durable OLTP", ["br"], "1M Arrow: 0.136 s fresh"],
    ],
  ],
};

/** @satisfies {TableData} */
export const pythonMainClickBenchUpdateTable = {
  caption: "Post-v0.1.25 ClickBench rerun on main (treedb@3fb6fc69, treedb-integrations@bc2504bf, TreeDB-only on the same host)",
  stickyFirst: false,
  columns: [
    "ClickBench Metric",
    ...["TreeDB v0.1.25", "TreeDB main", "Change"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "1M-row Arrow export (10M table)"], ["br"], "Fresh process, single call (8 cols, ~152 MiB)"],
        "0.223 s",
        strong("0.045 s"),
        strong("4.98× faster", " (vs. DuckDB 0.073 s)"),
      ],
    },
    {
      highlight: true,
      cells: [
        [["strong", "10M-row compaction peak memory"], ["br"], "Full compaction and garbage collection"],
        "8.45 GiB (10.48 s compact)",
        strong("4.34 GiB", " (11.72 s compact)"),
        strong("-48.6% peak RSS", " (-4.11 GiB)"),
      ],
    },
    [
      [["strong", "43 warm queries (10M table)"], ["br"], "TreeDB-only rerun · Q22 0.0265 s"],
      "0.563 s",
      "0.547 s",
      "43/43 OK (-2.8%)",
    ],
    [
      [["strong", "Compacted disk (10M table)"], ["br"], "Durable data excluding WAL (WAL-excl)"],
      "918.4 MiB",
      "917.8 MiB",
      "-0.66 MiB",
    ],
    [
      [["strong", "1M-row Arrow export (1M table)"], ["br"], "Fresh process, single call (8 cols)"],
      "0.084 s",
      strong("0.045 s"),
      strong("1.84× faster"),
    ],
  ],
};

/** @satisfies {TableData} */
export const pythonMem4gTable = {
  caption: "All 43 ClickBench queries (v0.1.25) under a hard 4 GiB Linux cgroup v2 memory cap with swap disabled (MemorySwapMax=0)",
  stickyFirst: false,
  columns: [
    "Dataset & Engine",
    "Runtime Setting",
    ...["43 Query Total", "Q22 Latency", "Peak Memory"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "10M rows · TreeDB v0.1.25"], ["br"], "Durable WAL · 43/43 pass"],
        "GOMEMLIMIT=2800MiB",
        strong("0.530 s"),
        strong("0.026 s"),
        "3.5 GiB (0 swap)",
      ],
    },
    [
      [["strong", "10M rows · DuckDB 2.0.1"], ["br"], "Durable · 43/43 pass"],
      "Default settings",
      "1.719 s",
      "0.064 s",
      "2.1 GiB (0 swap)",
    ],
    [
      [["strong", "10M rows · Polars 2.2.0"], ["br"], "Ephemeral · 43/43 pass"],
      "Default settings",
      "2.445 s",
      "0.116 s",
      "2.1 GiB (0 swap)",
    ],
    {
      highlight: true,
      cells: [
        [["strong", "1M rows · TreeDB v0.1.25"], ["br"], "Durable WAL · 43/43 pass"],
        "Default Go GC",
        strong("0.144 s"),
        strong("0.0047 s"),
        "1.0 GiB (0 swap)",
      ],
    },
    [
      [["strong", "1M rows · DuckDB 2.0.1"], ["br"], "Durable · 43/43 pass"],
      "Default settings",
      "0.256 s",
      "0.0082 s",
      "433.2 MiB (0 swap)",
    ],
    [
      [["strong", "1M rows · Polars 2.2.0"], ["br"], "Ephemeral · 43/43 pass"],
      "Default settings",
      "0.351 s",
      "0.0170 s",
      "495.9 MiB (2 host swap-in)",
    ],
  ],
};

/** @satisfies {TableData} */
export const python1mTable = {
  caption: "1M ClickBench rows (v0.1.25 baseline): adding SQLite 3.46.1 (WAL/FULL) and zero-ETL Parquet scanners",
  stickyFirst: false,
  columns: [
    "Engine & Durability",
    ...["Ingest & Compact", "Compacted Disk", "43 Warm Queries", "1k OLTP & 1M Extract"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "TreeDB v0.1.25"], ["br"], "Durable WAL · columnar"],
        [["strong", "1.57 s"], " load (2.2 GiB RSS)", ["br"], "1.33 s compact (2.9 GiB RSS)"],
        [["strong", "74.5 MiB"], " WAL-excl", ["br"], "78.5 MiB total"],
        [["strong", "0.158 s"], " (Q22 0.0047 s)", ["br"], "1.0 GiB RSS"],
        ["1k lookups: 0.021 s", ["br"], "1k inserts: 0.200 s", ["br"], "1M Arrow: 0.084 s fresh"],
      ],
    },
    [
      [["strong", "DuckDB 2.0.1"], ["br"], "Durable · persistent"],
      ["2.97 s load (1.5 GiB RSS)", ["br"], "No separate compact"],
      ["138.3 MiB", ["br"], "No separate WAL"],
      ["0.249 s (Q22 0.0081 s)", ["br"], "445.8 MiB RSS"],
      ["1k lookups: 0.258 s", ["br"], "1k inserts: 0.893 s", ["br"], "1M Arrow: 0.019 s fresh"],
    ],
    [
      [["strong", "SQLite 3.46.1"], ["br"], "Durable · WAL/FULL"],
      ["12.86 s load (538 MiB RSS)", ["br"], "1.48 s VACUUM"],
      ["615.6 MiB", ["br"], "No separate WAL"],
      ["Skipped", ["br"], "ClickBench SQL dialect"],
      ["1k lookups: ", ["strong", "0.0027 s"], ["br"], "1k inserts: ", ["strong", "0.195 s"], ["br"], "1M fetchall: 1.105 s fresh"],
    ],
    [
      [["strong", "Polars 2.2.0"], ["br"], "Ephemeral · Parquet scan"],
      ["0.0001 s lazy bind", ["br"], "64.3 MiB RSS"],
      ["Reads Parquet directly", ["br"], "113.7 MiB input file"],
      ["0.320 s (Q22 0.0143 s)", ["br"], "487.5 MiB RSS"],
      ["No durable OLTP", ["br"], "1M DataFrame: ", ["strong", "0.018 s"], " fresh"],
    ],
    [
      [["strong", "DuckDB Parquet View"], ["br"], "Ephemeral · Parquet scan"],
      ["0.017 s view bind", ["br"], "87.7 MiB RSS"],
      ["Reads Parquet directly", ["br"], "113.7 MiB input file"],
      ["0.432 s (Q22 0.0216 s)", ["br"], "410.8 MiB RSS"],
      ["No durable OLTP", ["br"], "1M Arrow: 0.042 s fresh"],
    ],
  ],
};

export const pythonEmbeddedReproduction = `git clone https://github.com/tree-db/treedb-bench.git

# 1. Unreleased main runs (use a Python env built from treedb@${pythonEmbeddedEvidence.mainTreedbCommit}
#    and treedb-integrations@${pythonEmbeddedEvidence.mainIntegrationsCommit}):
git -C treedb-bench checkout ${pythonEmbeddedEvidence.mainBenchCommit}
python -E -s treedb-bench/benchmarks/python_embedded/jsonbench_runner.py \\
  --tier jb-10m \\
  --source-gz-dir /path/to/bluesky_gz \\
  --data-dir /path/to/data \\
  --engines treedb,treedb:agg_meta,duckdb,duckdb:json_view,polars \\
  --stages 1,2,3a,3b --queries all --tries 3 \\
  --out ./out/jb-10m

# TreeDB-only post-v0.1.25 ClickBench rerun (same unreleased main Python env):
python -E -s treedb-bench/benchmarks/python_embedded/runner.py \\
  --tier cb-10m --engines treedb --stages 1,2,3a,3b \\
  --queries all --tries 3 --drop-caches auto \\
  --parquet /path/to/hits_cb-10m.parquet \\
  --out ./out/cb-10m-main

# 2. Released v0.1.25 4-engine ClickBench baseline (use a Python env with the v0.1.25 wheel):
git -C treedb-bench checkout ${pythonEmbeddedEvidence.benchCommit}
go -C treedb-bench build -trimpath -o ../clickbench_treedb ./cmd/clickbench_treedb
python -E -s treedb-bench/benchmarks/python_embedded/runner.py \\
  --tier cb-10m \\
  --engines duckdb,duckdb:parquet_view,polars,treedb \\
  --stages 1,2,3a,3b,4b,4c \\
  --queries all --tries 3 --drop-caches auto \\
  --parquet /path/to/hits_cb-10m.parquet \\
  --go-control-binary ./clickbench_treedb \\
  --out ./out/cb-10m-v0125

# 3. Hard 4 GiB cgroup v2 cap (MemorySwapMax=0) reusing the released v0.1.25 baseline store:
mkdir -p ./out/cb-10m-mem4g && ln -sfn "$(pwd)/out/cb-10m-v0125/work" ./out/cb-10m-mem4g/work
GOMEMLIMIT=2800MiB python -E -s treedb-bench/benchmarks/python_embedded/runner.py \\
  --tier cb-10m --engines duckdb,polars,treedb --stages 3a \\
  --queries all --tries 3 --drop-caches auto \\
  --memory-limit-gb 4 --require-memory-limit \\
  --parquet /path/to/hits_cb-10m.parquet \\
  --out ./out/cb-10m-mem4g`;

export function pythonEmbeddedMarkdown() {
  return `Python workloads on local Parquet and NDJSON files usually force a split between ephemeral file scanners (Polars, DuckDB views) that skip durable row writes and single-file embedded databases (persistent DuckDB, SQLite) that trade away disk compactness, query speed, or transactional updates. Embedded TreeDB (\`pip install treedb-embedded\`, \`import treedb\`) runs TreeDB's columnar and row-store engine directly inside Python with durable WAL storage, SQL analytics, Arrow zero-copy export, and fast point lookups and inserts in one local directory.

All benchmarks ran on the same ${pythonEmbeddedEvidence.host} in isolated child processes on a warm Linux page cache (dropping OS caches requires root). Key builds and measurement terms:

- **Builds:** Full 4-engine ClickBench and 4 GiB cgroup baselines use released TreeDB \`${pythonEmbeddedEvidence.treedbVersion}\` (\`${pythonEmbeddedEvidence.treedbCommit}\`); the Bluesky JSON benchmark and ClickBench Arrow-export and compaction-memory updates use unreleased \`main\` (\`${pythonEmbeddedEvidence.mainTreedbCommit}\`).
- **Query and export timing:** Analytical queries run 3 warm tries and sum per-query medians. Arrow export uses 3-try warm medians on JSONBench and a single fresh-process call (cold engine cache on a warm OS page cache, labeled \`fresh\` below) on ClickBench.
- **Disk and compression ratios:** \`WAL-excl\` measures durable storage excluding TreeDB's \`4.0 MiB\` write-ahead log alongside full directory size (\`total\`); compression ratios divide raw NDJSON input bytes by \`WAL-excl\` disk.
- **JSON storage and read mode:** *Lossless storage* keeps every raw JSON document on disk while shredding five queried paths into typed columns, and *forced scan* disables stored aggregate counts so every query scans those typed columns directly. TreeDB reopens compacted stores with \`read_only=True\` for analytical queries and Arrow export (like persistent DuckDB reopening its database file).

### Semi-structured JSON analytics on 10M Bluesky events (\`main\`)

Tested against 10,000,000 valid Bluesky Firehose events (\`${pythonEmbeddedEvidence.bluesky10mSize}\`, \`${pythonEmbeddedEvidence.bluesky10mBytes}\`, with 6 malformed upstream Jetstream lines filtered uniformly before ingest). TreeDB (\`tree-db/treedb@${pythonEmbeddedEvidence.mainTreedbCommit}\`, \`tree-db/treedb-integrations@${pythonEmbeddedEvidence.mainIntegrationsCommit}\`) retains each complete JSON document losslessly (\`document_format="json"\`, \`retained_payload="non-column"\`) while shredding the five queried paths (\`did\`, \`time_us\`, \`kind\`, \`commit.collection\` aliased as \`event\`, and \`commit.operation\`) into compressed typed columns sorted by \`time_us\`.

Persistent DuckDB stores raw \`JSON\` text and parses JSON paths during each query, while Polars streams raw NDJSON from disk on every run. That upfront column shredding lets TreeDB forced scan finish all five warm queries in **0.036 s** (**247× faster** than persistent DuckDB's \`8.873 s\` and **219× faster** than Polars's \`7.869 s\`) in **2.57× less** \`WAL-excl\` disk than DuckDB (\`1,048.5 MiB\` vs. \`2,698.5 MiB\`). Both TreeDB modes ingest JSON in parallel across 10 workers; stored counts flushes smaller parts during load (\`6.9 GiB\` vs. \`11.0 GiB\` load RSS) and builds rollup metadata during compaction (\`7.4 GiB\` vs. \`2.7 GiB\` compact RSS) so collection-count and hourly-activity queries skip column scans. Every query matched persistent DuckDB's UTC result hash; 1M-row Arrow export (\`did, time_us, kind, event, operation\`) reports the median of 3 warm tries.

| Engine & Durability | Ingest & Compact | Compacted Disk | 5 Warm Queries | 1M Arrow Extract |
| --- | ---: | ---: | ---: | ---: |
| TreeDB (\`main\` · forced scan · Durable WAL · lossless JSON) | **7.34 s** load (11.0 GiB RSS); 1.76 s compact (2.7 GiB RSS) | **1,048.5 MiB** WAL-excl (4.42×) / 1,052.5 MiB total | **0.036 s** (247× vs. DuckDB; 731 MiB RSS) | **0.012 s** warm (467 MiB RSS) |
| TreeDB (\`main\` · stored counts · Durable WAL · lossless JSON) | **7.04 s** load (6.9 GiB RSS); 3.17 s compact (7.4 GiB RSS) | 1,049.7 MiB WAL-excl (4.41×) / 1,053.7 MiB total | **0.025 s** (358× vs. DuckDB; 788 MiB RSS) | **0.012 s** warm (448 MiB RSS) |
| DuckDB \`2.0.1\` (Durable · persistent JSON) | 22.05 s load (6.5 GiB RSS); 0.04 s checkpoint | 2,698.5 MiB (1.72×; no separate WAL) | 8.873 s (baseline; 3.6 GiB RSS) | 0.333 s warm (1.7 GiB RSS) |
| Polars \`2.2.0\` (Ephemeral · NDJSON scan) | Lazy scan bind (no persistent store) | Reads NDJSON (4.52 GiB input) | 7.869 s (5.2 GiB RSS) | 0.205 s warm (1.1 GiB RSS) |
| DuckDB JSON View \`2.0.1\` (Ephemeral) | 0.038 s view bind (no persistent store) | Reads NDJSON (4.52 GiB input) | 12.095 s (1.5 GiB RSS) | 1.505 s warm (472 MiB RSS) |

Per-query warm medians across the 10M Bluesky events (DuckDB JSON View ranged from \`1.0319 s\` to \`3.2791 s\`, totaling \`12.0948 s\`):

| Query (10M Events) | TreeDB (scan) | TreeDB (counts) | DuckDB | Polars |
| --- | ---: | ---: | ---: | ---: |
| Events by collection | 0.0011 s | **0.0004 s** | 0.4564 s | 1.3775 s |
| Distinct authors by collection | 0.0110 s | **0.0105 s** | 2.6173 s | 1.7945 s |
| Posts, reposts and likes by hour | 0.0100 s | **0.0005 s** | 2.6131 s | 1.5483 s |
| First three authors to post | 0.0004 s | **0.0002 s** | 1.5585 s | 1.5788 s |
| Longest posting spans by author | 0.0134 s | **0.0131 s** | 1.6281 s | 1.5703 s |
| **Sum of 5 warm medians** | **0.0360 s** | **0.0248 s** | 8.8734 s | 7.8695 s |

### 1M Bluesky JSON events with SQLite 3.46.1 and mixed JSON OLTP (\`main\`)

At 1,000,000 events (\`${pythonEmbeddedEvidence.bluesky1mSize}\`, \`${pythonEmbeddedEvidence.bluesky1mBytes}\`), the suite adds SQLite \`3.46.1\` in durable \`WAL/FULL\` mode (\`json_extract\`) and times mixed JSON OLTP: 1,000 random point lookups (\`1k lookups\`) and 1,000 durable single-row JSON inserts (\`1k inserts\`) in autocommit mode. All six configurations matched persistent DuckDB on all five queries. SQLite leads point lookups via direct in-process C B-tree reads (\`0.0026 s\` vs. TreeDB's \`0.021 s\`), while TreeDB leads durable single-row inserts (\`0.173 s\` vs. SQLite's \`0.251 s\` and DuckDB's \`0.723 s\`). At 1M events, stored-counts metadata adds slight overhead on the distinct-authors query, raising the 5-query total from \`0.0062 s\` to \`0.0077 s\`.

| Engine & Durability | Ingest & Compact | Compacted Disk | 5 Warm Queries | 1k OLTP & 1M Extract |
| --- | ---: | ---: | ---: | ---: |
| TreeDB (\`main\` · forced scan · Durable WAL · lossless JSON) | 1.23 s load (3.9 GiB RSS); 0.30 s compact (652 MiB RSS) | **103.4 MiB** WAL-excl (4.43×) / 107.4 MiB total | **0.0062 s** (149× vs. DuckDB; 230 MiB RSS) | 1k lookups: 0.021 s; 1k inserts: **0.173 s**; 1M Arrow: **0.013 s** warm |
| TreeDB (\`main\` · stored counts · Durable WAL · lossless JSON) | **1.13 s** load (3.4 GiB RSS); 0.62 s compact (1.6 GiB RSS) | 104.2 MiB WAL-excl (4.40×) / 108.2 MiB total | 0.0077 s (119× vs. DuckDB; 255 MiB RSS) | 1k lookups: 0.031 s; 1k inserts: 0.184 s; 1M Arrow: **0.013 s** warm |
| DuckDB \`2.0.1\` (Durable · persistent JSON) | 2.85 s load (1.5 GiB RSS); 0.04 s checkpoint | 241.0 MiB (1.90×; no separate WAL) | 0.919 s (baseline; 910 MiB RSS) | 1k lookups: 0.273 s; 1k inserts: 0.723 s; 1M Arrow: 0.276 s warm |
| SQLite \`3.46.1\` (Durable · WAL/FULL) | 1.75 s load (87 MiB RSS); 1.30 s \`VACUUM\` | 501.7 MiB (0.91×; no separate WAL) | 5.654 s (85 MiB RSS) | 1k lookups: **0.0026 s**; 1k inserts: 0.251 s; 1M Arrow: 1.812 s warm |
| Polars \`2.2.0\` (Ephemeral · NDJSON scan) | Lazy scan bind (no persistent store) | Reads NDJSON (458.5 MiB input) | 0.797 s (762 MiB RSS) | No durable OLTP; 1M Arrow: 0.208 s warm |
| DuckDB JSON View \`2.0.1\` (Ephemeral) | 0.038 s view bind (no persistent store) | Reads NDJSON (458.5 MiB input) | 1.322 s (1.1 GiB RSS) | No durable OLTP; 1M Arrow: 0.358 s warm |

### 10M ClickBench rows and mixed OLTP (\`v0.1.25\` baseline)

Tested against ClickBench's 105-column \`hits.parquet\` prefix slice (10,000,000 rows, \`${pythonEmbeddedEvidence.parquet10mSize}\`, SHA-256 \`${pythonEmbeddedEvidence.parquet10mSha256}\`). TreeDB (\`profile="command_wal_durable"\`, \`sizing="columnar"\`) and persistent DuckDB ran in crash-durable mode, while Polars and DuckDB Parquet View scanned Parquet ephemerally. Sorted columnar parts with dictionary and bit-packed compression let TreeDB finish all 43 warm queries in **0.563 s** (**2.93× faster** than persistent DuckDB's \`1.649 s\`) in **918.4 MiB** \`WAL-excl\` disk (vs. DuckDB's \`1.7 GiB\`).

Tables also report \`Q22\` (ranking search phrases for titles matching \`%Google%\` outside \`.google.\` URLs), which stresses compressed string-dictionary decoding. On the final try, every query passed canonical parity against persistent DuckDB (129 engine-query pairs across the 3 other engines on uncapped runs; 86 pairs across 2 other engines on the 4 GiB capped runs), with accepted tie-sensitive row-ordering warnings on \`LIMIT\`/\`OFFSET\` queries lacking full tie-breakers (including \`Q22\` on 1M rows). Mixed OLTP times 1,000 random point lookups (\`1k lookups\`) and 1,000 durable single-row inserts (\`1k inserts\`); ClickBench extract projects 1,000,000 rows (8 columns, ~152 MiB) into Python in a single fresh-process call (Arrow for TreeDB and DuckDB; native \`DataFrame\` collection for Polars).

| Engine & Durability | Ingest & Compact | Compacted Disk | 43 Warm Queries | 1k OLTP & 1M Extract |
| --- | ---: | ---: | ---: | ---: |
| TreeDB \`v0.1.25\` (Durable WAL · columnar) | 13.83 s load (3.4 GiB RSS); 10.48 s compact (8.45 GiB RSS) | **918.4 MiB** WAL-excl / 922.4 MiB total | **0.563 s** (Q22 0.026 s; 4.9 GiB RSS) | 1k lookups: **0.021 s**; 1k inserts: **0.188 s**; 1M Arrow: 0.223 s fresh |
| DuckDB \`2.0.1\` (Durable · persistent) | 9.91 s load (8.5 GiB RSS); no compact | 1.7 GiB (no separate WAL) | 1.649 s (Q22 0.060 s; 2.7 GiB RSS) | 1k lookups: 0.260 s; 1k inserts: 0.900 s; 1M Arrow: 0.073 s fresh |
| Polars \`2.2.0\` (Ephemeral · Parquet scan) | 0.0001 s lazy bind (64.5 MiB RSS) | Reads Parquet (1.37 GiB input) | 2.546 s (Q22 0.119 s; 2.1 GiB RSS) | No durable OLTP; 1M DataFrame: **0.026 s** fresh |
| DuckDB Parquet View \`2.0.1\` (Ephemeral) | 0.042 s view bind (103.4 MiB RSS) | Reads Parquet (1.37 GiB input) | 3.210 s (Q22 0.184 s; 1.3 GiB RSS) | No durable OLTP; 1M Arrow: 0.136 s fresh |

### Post-\`v0.1.25\` Arrow streaming and compaction memory update (\`main\`)

Two changes landed on \`main\` (\`tree-db/treedb@${pythonEmbeddedEvidence.mainTreedbCommit}\`, \`tree-db/treedb-integrations@${pythonEmbeddedEvidence.mainIntegrationsCommit}\`) to close the Arrow-export and compaction-memory gaps in the \`v0.1.25\` ClickBench baseline. For Arrow export, TreeDB now parallelizes \`LIMIT\` scans, exports batches concurrently across the C boundary, and decodes non-null string dictionaries directly into pre-sized UTF-8 buffers. For compaction memory, TreeDB caps the automatic buffer budget for wide schemas at \`2.5 GiB\` (holding total process peak RSS to \`4.34 GiB\` instead of \`8.45 GiB\`), encodes column dictionaries in parallel, and releases oversized spill buffers after merges.

Re-running TreeDB alone in the same ClickBench harness on the same host cuts 1M-row fresh-process Arrow export from the 10M-row table \`4.98×\` to **0.045 s** (faster than persistent DuckDB's \`0.073 s\`) and trims compaction peak RSS by **48.6%** (\`-4.11 GiB\`, trading \`1.24 s\` of extra compaction wall time) while finishing all 43 warm queries in \`0.547 s\` inside \`917.8 MiB\` \`WAL-excl\` disk. DuckDB parity was not re-checked in this TreeDB-only rerun (it was verified in the full 4-engine \`v0.1.25\` baseline above).

| ClickBench Metric | TreeDB \`v0.1.25\` | TreeDB \`main\` | Change |
| --- | ---: | ---: | ---: |
| 1M-row Arrow export (10M table; fresh process, single call, 8 cols, ~152 MiB) | 0.223 s | **0.045 s** | **4.98× faster** (vs. DuckDB 0.073 s) |
| 10M-row compaction peak memory (full compaction and garbage collection) | 8.45 GiB (10.48 s compact) | **4.34 GiB** (11.72 s compact) | **-48.6% peak RSS** (-4.11 GiB) |
| 43 warm queries (10M table; TreeDB-only rerun · Q22 0.0265 s) | 0.563 s | 0.547 s | 43/43 OK (-2.8%) |
| Compacted disk (10M table; durable data excluding WAL, WAL-excl) | 918.4 MiB | 917.8 MiB | -0.66 MiB |
| 1M-row Arrow export (1M table; fresh process, single call, 8 cols) | 0.084 s | **0.045 s** | **1.84× faster** |

### Memory-capped ClickBench at 4 GiB RAM with swap disabled (\`v0.1.25\`)

All 43 ClickBench queries were re-run inside a Linux cgroup v2 scope capped at \`4 GiB\` RAM with \`MemorySwapMax=0\`. Swap counts come from host-wide \`/proc/vmstat\` deltas (\`MemorySwapMax=0\` forbids cgroup swap-out, so Polars's 2 swap-in pages at 1M rows reflect background host activity with zero swap-out). At 10M rows, Go's GC does not read cgroup limits automatically and reaches \`~4.9 GiB\` RSS when unconstrained; setting \`GOMEMLIMIT=2800MiB\` keeps peak RSS at \`3.5 GiB\` and finishes 3.24× faster than DuckDB.

| Dataset & Engine | Runtime Setting | 43 Query Total | Q22 Latency | Peak Memory |
| --- | --- | ---: | ---: | ---: |
| 10M rows · TreeDB \`v0.1.25\` (Durable WAL) | \`GOMEMLIMIT=2800MiB\` | **0.530 s** (43/43) | **0.026 s** | 3.5 GiB (0 swap) |
| 10M rows · DuckDB \`2.0.1\` (Durable) | Default settings | 1.719 s (43/43) | 0.064 s | 2.1 GiB (0 swap) |
| 10M rows · Polars \`2.2.0\` (Ephemeral) | Default settings | 2.445 s (43/43) | 0.116 s | 2.1 GiB (0 swap) |
| 1M rows · TreeDB \`v0.1.25\` (Durable WAL) | Default Go GC | **0.144 s** (43/43) | **0.0047 s** | 1.0 GiB (0 swap) |
| 1M rows · DuckDB \`2.0.1\` (Durable) | Default settings | 0.256 s (43/43) | 0.0082 s | 433.2 MiB (0 swap) |
| 1M rows · Polars \`2.2.0\` (Ephemeral) | Default settings | 0.351 s (43/43) | 0.0170 s | 495.9 MiB (2 host swap-in) |

### 1M-row ClickBench scale with SQLite 3.46.1 (\`v0.1.25\` baseline)

At 1,000,000 rows (\`${pythonEmbeddedEvidence.parquet1mSize}\`, SHA-256 \`${pythonEmbeddedEvidence.parquet1mSha256}\`), the suite adds SQLite \`3.46.1\` in durable \`WAL/FULL\` mode (omitted at 10M rows because durable SQLite ingest and disk already reach \`12.86 s\` and \`615.6 MiB\` at 1M rows). SQLite is skipped on the 43 ClickBench analytical queries because ClickBench SQL uses date and dialect functions SQLite does not implement.

| Engine & Durability | Ingest & Compact | Compacted Disk | 43 Warm Queries | 1k OLTP & 1M Extract |
| --- | ---: | ---: | ---: | ---: |
| TreeDB \`v0.1.25\` (Durable WAL · columnar) | **1.57 s** load (2.2 GiB RSS); 1.33 s compact (2.9 GiB RSS) | **74.5 MiB** WAL-excl / 78.5 MiB total | **0.158 s** (Q22 0.0047 s; 1.0 GiB RSS) | 1k lookups: 0.021 s; 1k inserts: 0.200 s; 1M Arrow: 0.084 s fresh |
| DuckDB \`2.0.1\` (Durable · persistent) | 2.97 s load (1.5 GiB RSS); no compact | 138.3 MiB (no separate WAL) | 0.249 s (Q22 0.0081 s; 445.8 MiB RSS) | 1k lookups: 0.258 s; 1k inserts: 0.893 s; 1M Arrow: 0.019 s fresh |
| SQLite \`3.46.1\` (Durable · WAL/FULL) | 12.86 s load (538 MiB RSS); 1.48 s \`VACUUM\` | 615.6 MiB (no separate WAL) | Skipped (ClickBench SQL dialect) | 1k lookups: **0.0027 s**; 1k inserts: **0.195 s**; 1M \`fetchall\`: 1.105 s fresh |
| Polars \`2.2.0\` (Ephemeral · Parquet scan) | 0.0001 s lazy bind (64.3 MiB RSS) | Reads Parquet (113.7 MiB input) | 0.320 s (Q22 0.0143 s; 487.5 MiB RSS) | No durable OLTP; 1M DataFrame: **0.018 s** fresh |
| DuckDB Parquet View \`2.0.1\` (Ephemeral) | 0.017 s view bind (87.7 MiB RSS) | Reads Parquet (113.7 MiB input) | 0.432 s (Q22 0.0216 s; 410.8 MiB RSS) | No durable OLTP; 1M Arrow: 0.042 s fresh |

### Where other engines lead and provenance

- **Zero-ETL scans and ClickBench ingest time:** For one-off queries over existing Parquet or NDJSON files, Polars and DuckDB views avoid TreeDB's ingest and compaction step (\`13.83 s\` + \`10.48 s\` on 10M ClickBench rows on \`v0.1.25\`, or \`11.72 s\` compact on \`main\`; \`7.34 s\` + \`1.76 s\` on 10M Bluesky JSON events on \`main\`). Among persistent stores, DuckDB loads 10M ClickBench rows faster in total (\`9.91 s\` with no separate compaction).
- **ClickBench query memory and cgroup tuning:** DuckDB and Polars use less query RAM on ClickBench across both tiers (\`1.3–2.7 GiB\` uncapped vs. TreeDB's \`4.9 GiB\` at 10M; \`2.1 GiB\` under the \`4 GiB\` cap with default settings vs. TreeDB's \`3.5 GiB\`, which requires setting \`GOMEMLIMIT=2800MiB\`; and \`411–496 MiB\` vs. \`1.0 GiB\` at 1M). At 1M rows, SQLite (\`87 MiB\` load, \`85 MiB\` query on JSON) and DuckDB (\`1.5 GiB\` load) also use less ingest RAM than TreeDB.
- **Point lookups, 1M ClickBench writes, and fresh-process ClickBench extraction:** SQLite leads 1,000 random point lookups at 1M rows (\`0.0027 s\` on ClickBench and \`0.0026 s\` on JSONBench vs. TreeDB's \`0.021 s\`) and edges out TreeDB on 1M ClickBench durable writes (\`0.195 s\` vs. \`0.200 s\`), while TreeDB leads durable JSON inserts (\`0.173 s\` vs. SQLite's \`0.251 s\` and DuckDB's \`0.723 s\`). On fresh-process ClickBench extraction, released \`v0.1.25\` (\`0.223 s\` at 10M, \`0.084 s\` at 1M) trails all three non-SQLite comparators (persistent DuckDB \`0.073 s\` / \`0.019 s\`, Polars \`0.026 s\` / \`0.018 s\`, DuckDB Parquet View \`0.136 s\` / \`0.042 s\`). On \`main\`, TreeDB (\`0.045 s\`) overtakes persistent DuckDB and DuckDB Parquet View at 10M, while Polars (\`0.026 s\` at 10M, \`0.018 s\` at 1M), persistent DuckDB at 1M (\`0.019 s\`), and DuckDB Parquet View at 1M (\`0.042 s\`) remain faster.
- **JSON ingest memory, declared paths, and \`read_only=True\`:** Parallel ingest of 10M Bluesky JSON events peaks at \`11.0 GiB\` RSS in TreeDB forced-scan mode (\`6.9 GiB\` with stored counts) vs. DuckDB's \`6.5 GiB\`. TreeDB's JSONBench speed depends on declaring the five queried paths as typed columns while preserving the remaining JSON losslessly; ad-hoc queries on undeclared JSON paths reconstruct retained JSON instead of scanning typed columns. Open compacted stores with \`sizing="columnar"\` and \`read_only=True\` for analytical queries and Arrow streaming (the default \`"embedded"\` sizing keeps \`read_only=True\` KV-only). On 64-bit hosts, the columnar block cache defaults to \`1.5 GiB\` (overridable via \`TREEDB_COLUMN_BLOCK_CACHE_MB\` and trimmed under \`GOMEMLIMIT\`), whereas a smaller explicit cap such as \`512 MiB\` (used by the separate Go-native reference below) can evict decoded string-dictionary blocks between wide queries.
- **Go-native reference and frozen artifacts:** A separate Go-native reference binary (\`cmd/clickbench_treedb\`, writable reopen, explicitly configured with a \`512 MiB\` column-block cache cap vs. the \`1.5 GiB\` 64-bit default, \`GOMEMLIMIT=8GiB\`) finished 10M ClickBench in \`${pythonEmbeddedEvidence.goControl10m}\` (\`Q22\` \`${pythonEmbeddedEvidence.goControl10mQ22}\`) and 1M in \`${pythonEmbeddedEvidence.goControl1m}\`, slower at 10M than Python \`read_only=True\` (\`0.563 s\`) because the smaller \`512 MiB\` cache cap evicts decoded dictionary blocks between queries. Frozen commits: \`v0.1.25\` baseline \`tree-db/treedb@${pythonEmbeddedEvidence.treedbCommit}\`, \`tree-db/treedb-integrations@${pythonEmbeddedEvidence.integrationsCommit}\` (wheel SHA-256 \`${pythonEmbeddedEvidence.wheelSha256}\`), harness \`${pythonEmbeddedEvidence.benchCommit}\`; latest \`main\` JSONBench & ClickBench update \`tree-db/treedb@${pythonEmbeddedEvidence.mainTreedbCommit}\`, \`tree-db/treedb-integrations@${pythonEmbeddedEvidence.mainIntegrationsCommit}\`, [harness](${pythonEmbeddedSource.harness}) (\`${pythonEmbeddedEvidence.mainBenchCommit}\`, [PR #137](${pythonEmbeddedSource.benchPr137})), [JSONBench 10M report](${pythonEmbeddedSource.jb10mReport}), [JSONBench 1M report](${pythonEmbeddedSource.jb1mReport}), [ClickBench 10M main summary](${pythonEmbeddedSource.cb10mMainSummary}), [ClickBench 1M main summary](${pythonEmbeddedSource.cb1mMainSummary}), [ClickBench 10M v0.1.25 report](${pythonEmbeddedSource.cb10mReport}), [ClickBench 10M JSON](${pythonEmbeddedSource.cb10mPayload}), [ClickBench 10M 4 GiB cap](${pythonEmbeddedSource.cb10mMem4gReport}), [ClickBench 1M report](${pythonEmbeddedSource.cb1mReport}), [ClickBench 1M 4 GiB cap](${pythonEmbeddedSource.cb1mMem4gReport}), [ClickBench 1M SQLite](${pythonEmbeddedSource.cb1mSqliteReport}).`;
}
