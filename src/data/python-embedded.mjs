/** @typedef {import("./table.ts").TableContent} TableContent */
/** @typedef {import("./table.ts").TableData} TableData */

export const pythonEmbeddedSource = {
  harness: "https://github.com/tree-db/treedb-bench/tree/main/benchmarks/python_embedded",
  cb10mReport: "https://github.com/tree-db/treedb-bench/blob/main/benchmarks/python_embedded/results/host171_2026-12-26_cb-10m/report.md",
  cb10mPayload: "https://github.com/tree-db/treedb-bench/blob/main/benchmarks/python_embedded/results/host171_2026-12-26_cb-10m/site_payload.json",
  cb10mMem4gReport: "https://github.com/tree-db/treedb-bench/blob/main/benchmarks/python_embedded/results/host171_2026-12-26_cb-10m_mem4g_gomemlimit/report.md",
  cb1mReport: "https://github.com/tree-db/treedb-bench/blob/main/benchmarks/python_embedded/results/host171_2026-12-26_cb-1m/report.md",
  cb1mMem4gReport: "https://github.com/tree-db/treedb-bench/blob/main/benchmarks/python_embedded/results/host171_2026-12-26_cb-1m_mem4g/report.md",
  cb1mSqliteReport: "https://github.com/tree-db/treedb-bench/blob/main/benchmarks/python_embedded/results/host171_2026-12-26_cb-1m_sqlite/report.md",
  bindingsRepo: "https://github.com/tree-db/treedb-integrations/tree/main/python/treedb",
};

export const pythonEmbeddedEvidence = {
  host: "10-core Intel Core Ultra 5 225F (30.4 GiB RAM, NVMe SSD, Linux x86_64, Python 3.14.4)",
  treedbVersion: "v0.1.25",
  treedbCommit: "f6cac9a6",
  integrationsCommit: "d5de4f7f",
  benchCommit: "e8e5d92d",
  wheelSha256: "da37b878edab6c4f9e009d48aaca6549c441f345ab02ead06fd28daab1aee288",
  parquet10mSha256: "1b4770a9d49e497bd167c9dcf4e4638b682cccde5bda72a3a18b5c0fc3cb3968",
  parquet1mSha256: "cf98a2988fe44e8cb0a71fba7893c5f569ea6037edc5539ee691aab33a8adc98",
  parquet10mSize: "1.37 GiB",
  parquet1mSize: "113.7 MiB",
  queryTotal10m: "0.563 s",
  queryTotal10mDuckdb: "1.649 s",
  queryTotal10mPolars: "2.546 s",
  queryTotal10mParquetView: "3.210 s",
  q2210m: "0.026 s",
  q2210mDuckdb: "0.060 s",
  compactedDisk10m: "918.4 MiB",
  compactedDisk10mTotal: "922.4 MiB",
  duckdbDisk10m: "1.7 GiB",
  loadRss10m: "3.4 GiB",
  duckdbLoadRss10m: "8.5 GiB",
  mem4gTotal10m: "0.530 s",
  mem4gRss10m: "3.5 GiB",
  goControl10m: "0.800 s",
  goControl10mQ22: "0.157 s",
  goControl1m: "0.154 s",
};

/** @type {readonly (readonly [string, string])[]} */
export const pythonEmbeddedMetrics = [
  ["0.563 s", "All 43 warm ClickBench queries on 10M rows (2.93× faster than persistent DuckDB, 4.52× faster than Polars)"],
  ["918.4 MiB", "Compacted 10M-row disk excluding WAL (922.4 MiB total; 46% smaller than DuckDB’s 1.7 GiB)"],
  ["3.4 GiB RSS", "Peak memory during 10M-row Parquet ingest (2.5× less than persistent DuckDB’s 8.5 GiB)"],
  ["12.2× / 4.79×", "Faster mixed OLTP vs. DuckDB (1,000 lookups in 0.021 s; 1,000 durable inserts in 0.188 s)"],
];

/** @param {TableContent} value @param {string} [suffix] @returns {TableContent} */
const strong = (value, suffix) => suffix ? [["strong", value], suffix] : [["strong", value]];
/** @param {string} content */
const numeric = (content) => ({ content, align: /** @type {const} */ ("numeric") });

/** @satisfies {TableData} */
export const python10mTable = {
  caption: "10M ClickBench rows (cb-10m): Parquet ingest, compacted disk, 43 warm queries, mixed OLTP and 1M-row extract",
  stickyFirst: false,
  columns: [
    "Engine & Durability",
    ...["Ingest & Compact", "Compacted Disk", "43 Warm Queries", "OLTP & Extract"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "TreeDB v0.1.25"], ["br"], "Durable WAL · columnar"],
        ["13.83 s load (3.4 GiB RSS)", ["br"], "10.48 s compact (8.5 GiB RSS)"],
        [["strong", "918.4 MiB"], " WAL-excl", ["br"], "922.4 MiB total"],
        [["strong", "0.563 s"], " (Q22 0.026 s)", ["br"], "4.9 GiB RSS · read_only"],
        [["strong", "0.021 s"], " read / ", ["strong", "0.188 s"], " write", ["br"], "0.223 s Arrow (1M rows)"],
      ],
    },
    [
      [["strong", "DuckDB 2.0.1"], ["br"], "Durable · persistent"],
      ["9.91 s load (8.5 GiB RSS)", ["br"], "No separate compact"],
      ["1.7 GiB WAL-excl", ["br"], "1.7 GiB total"],
      ["1.649 s (Q22 0.060 s)", ["br"], "2.7 GiB RSS"],
      ["0.260 s read / 0.900 s write", ["br"], "0.073 s Arrow (1M rows)"],
    ],
    [
      [["strong", "Polars 2.2.0"], ["br"], "Ephemeral · Parquet scan"],
      ["0.0001 s lazy bind", ["br"], "64.5 MiB RSS"],
      ["Reads Parquet directly", ["br"], "1.37 GiB input file"],
      ["2.546 s (Q22 0.119 s)", ["br"], "2.1 GiB RSS"],
      ["No durable OLTP", ["br"], ["strong", "0.026 s"], " DataFrame (1M)"],
    ],
    [
      [["strong", "DuckDB Parquet View"], ["br"], "Ephemeral · Parquet scan"],
      ["0.042 s view bind", ["br"], "103.4 MiB RSS"],
      ["Reads Parquet directly", ["br"], "1.37 GiB input file"],
      ["3.210 s (Q22 0.184 s)", ["br"], "1.3 GiB RSS"],
      ["No durable OLTP", ["br"], "0.136 s Arrow (1M rows)"],
    ],
  ],
};

/** @satisfies {TableData} */
export const pythonMem4gTable = {
  caption: "All 43 ClickBench queries under a hard 4 GiB Linux cgroup v2 memory cap with swap disabled (MemorySwapMax=0)",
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
  caption: "1M ClickBench rows (cb-1m): comparison with persistent DuckDB, SQLite 3.46.1 (WAL/FULL) and zero-ETL Parquet scanners",
  stickyFirst: false,
  columns: [
    "Engine & Durability",
    ...["Ingest & Compact", "Compacted Disk", "43 Warm Queries", "OLTP & Extract"].map(numeric),
  ],
  rows: [
    {
      highlight: true,
      cells: [
        [["strong", "TreeDB v0.1.25"], ["br"], "Durable WAL · columnar"],
        [["strong", "1.57 s"], " load (2.2 GiB RSS)", ["br"], "1.33 s compact (2.9 GiB RSS)"],
        [["strong", "74.5 MiB"], " WAL-excl", ["br"], "78.5 MiB total"],
        [["strong", "0.158 s"], " (Q22 0.0047 s)", ["br"], "1.0 GiB RSS · read_only"],
        ["0.021 s read / 0.200 s write", ["br"], "0.084 s Arrow (1M rows)"],
      ],
    },
    [
      [["strong", "DuckDB 2.0.1"], ["br"], "Durable · persistent"],
      ["2.97 s load (1.5 GiB RSS)", ["br"], "No separate compact"],
      ["138.3 MiB WAL-excl", ["br"], "138.3 MiB total"],
      ["0.249 s (Q22 0.0081 s)", ["br"], "445.8 MiB RSS"],
      ["0.258 s read / 0.893 s write", ["br"], "0.019 s Arrow (1M rows)"],
    ],
    [
      [["strong", "SQLite 3.46.1"], ["br"], "Durable · WAL/FULL"],
      ["12.86 s load (538 MiB RSS)", ["br"], "1.48 s VACUUM"],
      ["615.6 MiB WAL-excl", ["br"], "615.6 MiB total"],
      ["Skipped", ["br"], "ClickBench SQL dialect"],
      [["strong", "0.0027 s"], " read / ", ["strong", "0.195 s"], " write", ["br"], "1.105 s fetchall (1M)"],
    ],
    [
      [["strong", "Polars 2.2.0"], ["br"], "Ephemeral · Parquet scan"],
      ["0.0001 s lazy bind", ["br"], "64.3 MiB RSS"],
      ["Reads Parquet directly", ["br"], "113.7 MiB input file"],
      ["0.320 s (Q22 0.0143 s)", ["br"], "487.5 MiB RSS"],
      ["No durable OLTP", ["br"], ["strong", "0.018 s"], " DataFrame (1M)"],
    ],
    [
      [["strong", "DuckDB Parquet View"], ["br"], "Ephemeral · Parquet scan"],
      ["0.017 s view bind", ["br"], "87.7 MiB RSS"],
      ["Reads Parquet directly", ["br"], "113.7 MiB input file"],
      ["0.432 s (Q22 0.0216 s)", ["br"], "410.8 MiB RSS"],
      ["No durable OLTP", ["br"], "0.042 s Arrow (1M rows)"],
    ],
  ],
};

export const pythonEmbeddedReproduction = `git clone https://github.com/tree-db/treedb-bench.git
cd treedb-bench && git checkout ${pythonEmbeddedEvidence.benchCommit}

# Build the Go-native reference binary (optional, needed for --stages 4c):
go build -trimpath -o ./clickbench_treedb ./cmd/clickbench_treedb

# With treedb-embedded built from tree-db/treedb-integrations@${pythonEmbeddedEvidence.integrationsCommit}
# (against published treedb.dev ${pythonEmbeddedEvidence.treedbVersion}), run all 43 ClickBench queries:
python -E -s benchmarks/python_embedded/runner.py \\
  --tier cb-10m \\
  --engines duckdb,duckdb:parquet_view,polars,treedb \\
  --stages 1,2,3a,3b,4b,4c \\
  --queries all --tries 3 --drop-caches auto \\
  --parquet /path/to/hits_cb-10m.parquet \\
  --go-control-binary ./clickbench_treedb \\
  --out ./out/cb-10m

# Hard 4 GiB cgroup v2 cap (MemorySwapMax=0) reusing the ingested and compacted store above:
mkdir -p ./out/cb-10m-mem4g && ln -sfn "$(pwd)/out/cb-10m/work" ./out/cb-10m-mem4g/work
GOMEMLIMIT=2800MiB python -E -s benchmarks/python_embedded/runner.py \\
  --tier cb-10m --engines duckdb,polars,treedb --stages 3a \\
  --queries all --tries 3 --drop-caches auto \\
  --memory-limit-gb 4 --require-memory-limit \\
  --parquet /path/to/hits_cb-10m.parquet \\
  --out ./out/cb-10m-mem4g`;

export function pythonEmbeddedMarkdown() {
  return `Python workloads on local Parquet data usually force a split between ephemeral file scanners (Polars, DuckDB Parquet views) that skip durable row writes and single-file embedded databases (persistent DuckDB, SQLite) that trade away disk compactness, query speed, or transactional updates. Embedded TreeDB (\`treedb-embedded\`, \`import treedb\`) runs TreeDB's columnar and row-store engine directly inside Python with durable WAL storage, SQL analytics, Arrow zero-copy export, and fast point lookups and inserts in one local directory.

### 10M ClickBench rows and mixed OLTP (\`cb-10m\`)

Measured on a ${pythonEmbeddedEvidence.host} against ClickBench's 105-column \`hits.parquet\` prefix slice (10,000,000 rows, \`${pythonEmbeddedEvidence.parquet10mSize}\`, SHA-256 \`${pythonEmbeddedEvidence.parquet10mSha256}\`). Each engine ran in an isolated child process with a warm Linux page cache (\`drop_caches\` requires root). TreeDB (\`profile="command_wal_durable"\`, \`sizing="columnar"\`) and persistent DuckDB ran in crash-durable mode, while Polars and DuckDB Parquet View scanned Parquet ephemerally; TreeDB reopened compacted stores with \`read_only=True\` for analytical queries and Arrow export.

Each analytical query ran 3 warm tries, taking the median of 3 tries and summing all 43 medians. Tables also call out \`Q22\` (ranking search phrases for titles matching \`%Google%\` outside \`.google.\` URLs), which stresses compressed string-dictionary decoding. On the final try, every query passed the harness's canonical parity check against persistent DuckDB (129 engine-query pairs across the 3 other engines on uncapped runs; 86 pairs across 2 other engines on the 4 GiB capped runs), with accepted tie-sensitive row-ordering warnings on \`LIMIT\`/\`OFFSET\` queries lacking full tie-breakers (including \`Q22\` on 1M rows). Mixed OLTP times 1,000 random point lookups and 1,000 durable single-row inserts; extract times project 1,000,000 rows into Python.

| Engine & Durability | Ingest & Compact | Compacted Disk | 43 Warm Queries | OLTP & Extract |
| --- | ---: | ---: | ---: | ---: |
| TreeDB \`v0.1.25\` (Durable WAL · columnar) | 13.83 s load (3.4 GiB RSS); 10.48 s compact (8.5 GiB RSS) | **918.4 MiB** WAL-excl / 922.4 MiB total | **0.563 s** (Q22 0.026 s; 4.9 GiB RSS · \`read_only\`) | **0.021 s** read / **0.188 s** write; 0.223 s Arrow (1M) |
| DuckDB \`2.0.1\` (Durable · persistent) | 9.91 s load (8.5 GiB RSS); no compact | 1.7 GiB WAL-excl / 1.7 GiB total | 1.649 s (Q22 0.060 s; 2.7 GiB RSS) | 0.260 s read / 0.900 s write; 0.073 s Arrow (1M) |
| Polars \`2.2.0\` (Ephemeral · Parquet scan) | 0.0001 s lazy bind (64.5 MiB RSS) | Reads Parquet (1.37 GiB input) | 2.546 s (Q22 0.119 s; 2.1 GiB RSS) | No durable OLTP; **0.026 s** DataFrame (1M) |
| DuckDB Parquet View \`2.0.1\` (Ephemeral) | 0.042 s view bind (103.4 MiB RSS) | Reads Parquet (1.37 GiB input) | 3.210 s (Q22 0.184 s; 1.3 GiB RSS) | No durable OLTP; 0.136 s Arrow (1M) |

### Memory-capped execution at 4 GiB RAM with swap disabled

All 43 ClickBench queries were re-run inside a verified Linux cgroup v2 scope capped at \`4 GiB\` RAM with \`MemorySwapMax=0\`. Swap counts come from host-wide \`/proc/vmstat\` deltas (\`MemorySwapMax=0\` forbids cgroup swap-out, so Polars's 2 swap-in pages at 1M rows reflect background host activity with zero swap-out). At 10M rows, Go's GC does not read cgroup limits automatically and reaches \`~4.9 GiB\` RSS when unconstrained; setting \`GOMEMLIMIT=2800MiB\` keeps peak RSS at \`3.5 GiB\` and finishes 3.24× faster than DuckDB.

| Dataset & Engine | Runtime Setting | 43 Query Total | Q22 Latency | Peak Memory |
| --- | --- | ---: | ---: | ---: |
| 10M rows · TreeDB \`v0.1.25\` (Durable WAL) | \`GOMEMLIMIT=2800MiB\` | **0.530 s** (43/43) | **0.026 s** | 3.5 GiB (0 swap) |
| 10M rows · DuckDB \`2.0.1\` (Durable) | Default settings | 1.719 s (43/43) | 0.064 s | 2.1 GiB (0 swap) |
| 10M rows · Polars \`2.2.0\` (Ephemeral) | Default settings | 2.445 s (43/43) | 0.116 s | 2.1 GiB (0 swap) |
| 1M rows · TreeDB \`v0.1.25\` (Durable WAL) | Default Go GC | **0.144 s** (43/43) | **0.0047 s** | 1.0 GiB (0 swap) |
| 1M rows · DuckDB \`2.0.1\` (Durable) | Default settings | 0.256 s (43/43) | 0.0082 s | 433.2 MiB (0 swap) |
| 1M rows · Polars \`2.2.0\` (Ephemeral) | Default settings | 0.351 s (43/43) | 0.0170 s | 495.9 MiB (2 host swap-in) |

### 1M-row scale with SQLite 3.46.1 (\`cb-1m\`)

At 1,000,000 rows (\`${pythonEmbeddedEvidence.parquet1mSize}\`, SHA-256 \`${pythonEmbeddedEvidence.parquet1mSha256}\`), the suite adds SQLite \`3.46.1\` in durable \`WAL/FULL\` mode (omitted at 10M rows because durable SQLite ingest and disk already reach \`12.86 s\` and \`615.6 MiB\` at 1M rows). SQLite is skipped on the 43 ClickBench analytical queries because ClickBench SQL uses date and dialect functions SQLite does not implement.

| Engine & Durability | Ingest & Compact | Compacted Disk | 43 Warm Queries | OLTP & Extract |
| --- | ---: | ---: | ---: | ---: |
| TreeDB \`v0.1.25\` (Durable WAL · columnar) | **1.57 s** load (2.2 GiB RSS); 1.33 s compact (2.9 GiB RSS) | **74.5 MiB** WAL-excl / 78.5 MiB total | **0.158 s** (Q22 0.0047 s; 1.0 GiB RSS · \`read_only\`) | 0.021 s read / 0.200 s write; 0.084 s Arrow (1M) |
| DuckDB \`2.0.1\` (Durable · persistent) | 2.97 s load (1.5 GiB RSS); no compact | 138.3 MiB WAL-excl / 138.3 MiB total | 0.249 s (Q22 0.0081 s; 445.8 MiB RSS) | 0.258 s read / 0.893 s write; 0.019 s Arrow (1M) |
| SQLite \`3.46.1\` (Durable · WAL/FULL) | 12.86 s load (538 MiB RSS); 1.48 s \`VACUUM\` | 615.6 MiB WAL-excl / 615.6 MiB total | Skipped (ClickBench SQL dialect) | **0.0027 s** read / **0.195 s** write; 1.105 s \`fetchall\` (1M) |
| Polars \`2.2.0\` (Ephemeral · Parquet scan) | 0.0001 s lazy bind (64.3 MiB RSS) | Reads Parquet (113.7 MiB input) | 0.320 s (Q22 0.0143 s; 487.5 MiB RSS) | No durable OLTP; **0.018 s** DataFrame (1M) |
| DuckDB Parquet View \`2.0.1\` (Ephemeral) | 0.017 s view bind (87.7 MiB RSS) | Reads Parquet (113.7 MiB input) | 0.432 s (Q22 0.0216 s; 410.8 MiB RSS) | No durable OLTP; 0.042 s Arrow (1M) |

### Where other engines lead and provenance

- **Zero-ETL Parquet scans:** For one-off queries over an existing Parquet file, Polars (\`0.0001 s\` bind) and DuckDB Parquet View (\`0.042 s\` bind) avoid TreeDB's \`13.83 s\` durable ingest and \`10.48 s\` compaction step entirely.
- **Bulk unaggregated extraction and SQLite point lookups:** Polars native \`DataFrame\` collection (\`0.026 s\` at 10M, \`0.018 s\` at 1M) and persistent DuckDB Arrow export (\`0.073 s\` / \`0.019 s\`) extract 1,000,000 projected rows faster than TreeDB's zero-copy Arrow stream (\`0.223 s\` / \`0.084 s\`). On 1M rows, SQLite leads 1,000 random point lookups (\`0.0027 s\` vs. TreeDB's \`0.021 s\`), while TreeDB matches SQLite on durable inserts (\`0.200 s\` vs. \`0.195 s\`).
- **Memory headroom and Go-native reference:** Compacting 10M rows peaks at \`8.5 GiB\` RSS during global sort-merge, and running 10M-row queries inside a \`4 GiB\` cgroup cap requires \`GOMEMLIMIT=2800MiB\`. A separate Go-native reference binary (\`cmd/clickbench_treedb\`, writable reopen, \`512 MiB\` column-block cache, \`GOMEMLIMIT=8GiB\`) finished in \`${pythonEmbeddedEvidence.goControl10m}\` on 10M rows (\`Q22\` \`${pythonEmbeddedEvidence.goControl10mQ22}\`) and \`${pythonEmbeddedEvidence.goControl1m}\` on 1M rows—slower at 10M than the Python \`read_only=True\` run (\`0.563 s\`) because the \`512 MiB\` cache cap evicts decoded string-dictionary blocks between queries, whereas 1M rows fit inside 512 MiB and match closely.
- **Frozen commits and raw artifacts:** TreeDB \`${pythonEmbeddedEvidence.treedbVersion}\` (\`tree-db/treedb@${pythonEmbeddedEvidence.treedbCommit}\`), bindings \`tree-db/treedb-integrations@${pythonEmbeddedEvidence.integrationsCommit}\` (wheel SHA-256 \`${pythonEmbeddedEvidence.wheelSha256}\`), [harness](${pythonEmbeddedSource.harness}) (harness \`${pythonEmbeddedEvidence.benchCommit}\`), [10M report](${pythonEmbeddedSource.cb10mReport}), [10M JSON](${pythonEmbeddedSource.cb10mPayload}), [10M 4 GiB cap](${pythonEmbeddedSource.cb10mMem4gReport}), [1M report](${pythonEmbeddedSource.cb1mReport}), [1M 4 GiB cap](${pythonEmbeddedSource.cb1mMem4gReport}), [1M SQLite](${pythonEmbeddedSource.cb1mSqliteReport}).`;
}
