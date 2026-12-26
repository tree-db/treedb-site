import { clickbenchSummary } from "./reader-guides.mjs";
import { layoutMarkdown } from "./markdown-table.mjs";
import { layouts, measurements } from "../src/content/analytics-tables.ts";
import { okfSource } from "../src/content/docs-examples.ts";
import { evaluationSource } from "../src/data/agents.mjs";
import { engineMarkdown } from "../src/data/engine.mjs";
import { jsonLoad, jsonSources, jsonStudy } from "../src/data/jsonbench.mjs";
import { cacheModes, clickhouseQueries } from "../src/data/queries.mjs";
import { rlsBenchMarkdown } from "../src/data/rlsbench.mjs";
import { pythonEmbeddedMarkdown } from "../src/data/python-embedded.mjs";
import { searchBenchMarkdown } from "../src/data/searchbench.mjs";
import { agents, clickbench, database } from "../src/data/workloads.mjs";

export function jsonTimings(stage) {
  const result = reading => reading
    ? `${reading.ms} ms · ${reading.ratio ? reading.ratio + "x" : "Not comparable"}`
    : "Unavailable";
  return layoutMarkdown(
    ["Query", "Cache", "ClickHouse", "TreeDB JSONBench", "TreeDB Auto"],
    clickhouseQueries.flatMap(query => cacheModes.map(({ key, label }) => {
      const { clickhouse, [stage]: { scan, auto } } = query[key];
      return [query.title, label, clickhouse ? clickhouse + " ms" : "Unavailable", result(scan), result(auto)];
    })),
  );
}

const jsonSQL = clickhouseQueries.map(({ title, sql }) =>
  `#### ${title}\n\n\`\`\`sql\n${sql}\n\`\`\``
).join("\n\n");

const hybrid = layouts.find(layout => layout.short === "Hybrid");

export function benchmarkReports(pilot) {
  const reports = {
    engine: `${engineMarkdown()}

### Vector search

- Vector Search: \`10,853 QPS\` / \`4.87 ms\` p95 vs. Milvus \`2,257 QPS\` (\`4.8x\`, 100k x 128d); \`2,522 QPS\` @ \`97.50%\` recall vs. Qdrant 1.19 \`2,197 QPS\` @ \`95.55%\` (500k x 768d).
- **Quantized Vector Codecs, Real Cohere 500k×768D, Zero-Heap Filtered ANN & Hardware SIMD (exclusive bare-metal \`host111\`, AMD Ryzen 7 9700X Zen 5 AVX-512 VNNI, \`snissn/gomap@c3ec92bc5\` post-Wave 4 \`#6685\`/\`#6683\`/\`#6692\`/\`#6690\`, cosine \`topK=10\`, \`ef=128\`, \`rerank=40\`):**
  - **Real Cohere Wikipedia \`500k x 768D\` Unfiltered 8T QPS (Recall@10, score plane):** \`fp32\` \`6,508 QPS\` (\`0.9650\`, \`1,465 MiB\`), \`float16 (q_only / rerank)\` **\`11,911\` / \`11,445 QPS\`** (**\`0.9650\`** — zero recall loss without rerank, \`736 MiB\`, \`1.99x\` smaller), \`scalar_u8_alpha (q_only / rerank, default)\` **\`25,499\` / \`21,813 QPS\`** (\`0.9340\` / **\`0.9650\`**, \`144-155 us\` p50, \`370 MiB\`, \`3.96x\` smaller), \`sq4 (asymmetric, q_only / rerank)\` **\`26,271\` / \`25,841 QPS\`** (\`0.5820\` / \`0.8520\`, \`191 MiB\`, **\`7.68x\` smaller**).
  - **Real Cohere Wikipedia \`500k x 768D\` Filtered 8T QPS:** \`1%\` filtered (\`5k\` allow-IDs, cost-aware \`ExactBitmap\` \`#6690\`, \`host111\`): \`scalar_u8_alpha (rerank)\` **\`28,168 QPS\`** (\`178 us\` p50, **\`1.0000\`** recall), \`sq4 (q_only / rerank)\` \`26,153\` / \`21,145 QPS\` (\`202-212 us\`, \`0.9660\` rerank), \`float16 (rerank)\` \`19,238 QPS\` (\`245 us\`, \`1.0000\`), \`fp32 (exact)\` **\`12,030 QPS\`** (\`375 us\`, \`1.0000\`, cached prepared pack); \`10%\` filtered (\`50k\` allow-IDs, Wave 5 \`#6753\` eliminating double \`1/s\` blowup + batched \`PrefetchT0\`, \`host185\`): \`scalar_u8_alpha (rerank)\` **\`855 QPS\`** (\`5.45 ms\` p50, \`1.0000\` recall — \`2.66x\` faster raw vs Wave 4 \`321\` QPS), \`float16 (rerank)\` \`637 QPS\` (\`6.49 ms\`, \`1.0000\`), \`fp32 (exact)\` **\`445 QPS\`** (\`8.88 ms\`, \`1.0000\` — \`3.65x\` faster raw vs \`122\` QPS).
  - **\`100k\` & \`1M x 768D\` Scale Reference:** \`100k x 128D\` \`scalar_u8_alpha (rerank)\` \`152,870\` 8T QPS; \`100k x 768D\` \`sq4 (rerank)\` \`62,309\` 8T QPS cosine / \`101,435\` L2; \`1M x 768D\` \`sq4 (rerank)\` \`19,697\` 8T QPS (\`382 MiB\`, \`7.68x\` smaller) & \`scalar_u8_alpha (rerank)\` \`18,518\` 8T QPS (\`740 MiB\`, \`3.96x\` smaller).
  - **SIMD & Ingest/Rebuild:** Zen 5 AVX-512 VNNI (\`#6628\`) \`5.61x\` @ \`1536D\` (\`24.25 ns\`); Zen 5 AVX-512 16-wide FP32 FMA (\`#6685\`) \`1.84x\` \`DotFloat16Fast/1536D\` (\`19.82 ns\`), \`1.88x\` \`DotBFloat16Fast/batch4/1536D\` (\`65.77 ns\`), \`1.88x\` \`L2SQ4AsymFast/batch4/1536D\` (\`174.2 ns\`); Apple M3 ARM64 \`SDOT\` (\`#6600\`) \`1.83x-2.63x\`; \`#6683\` \`2.75x\` faster JSON vector parsing (\`500k x 768D\` ingest \`5m36s\`, HNSW + 3 quantized planes rebuild \`2m01s\`). Honest caveat: \`sq4 (q_only)\` trades recall (\`0.5820\` unfiltered on Cohere 500k) for \`7.68x\` density — pair \`sq4\` with rerank (\`0.8520\` unfiltered / \`0.9660\` 1% filtered) or use default \`scalar_u8_alpha (rerank)\` for exact \`0.9650\` parity.

### Gortex storage

- **TreeDB Inside — Replacing \`modernc.org/sqlite\` in Gortex (\`store_treedb\` v2, \`snissn/gortex@203233beb\` + \`snissn/gomap@2ac34f512\`):** \`100%\` \`storetest.RunConformance\` pass; core-store \`2-11.5x\` speedups (\`2.19x\` bulk ingest, \`11.5x\` point \`GetNode\`, \`4.48x\` batched \`GetNodesByIDs(64)\`, \`7.79x\` \`EdgesWithUnresolvedTarget\`, \`3.15x\` 3-hop BFS, \`3.21x\` concurrent 8R+1W writes with zero \`SQLITE_BUSY\` stalls & \`3.06x\` smaller disk \`27.1\` vs. \`83.2 MB\`). End-to-end \`bench/perf\` (\`host185\` exclusive bare-metal, SQLite \`VACUUM\`+WAL truncate vs. TreeDB \`CompactStorage\`): **\`3.46x-5.30x\` smaller post-compacted DB** — \`gin\` (124f, 9,313n/55,840e) \`163.0 -> 13.8 MB\` (\`1.65 s\`, \`8.31x\` faster than prior \`13.71 s\`) vs. SQLite \`269.8 -> 47.8 MB\` (\`394.8 ms\`, **\`3.46x\` smaller / \`-71.1%\`**, cold-index \`3.49 s\` vs. \`3.73 s\` SQLite, impact p95 \`5.9\` vs. \`7.0 ms\`); \`nestjs\` (2,803f, 44,147n/211,499e) **\`62.8 -> 56.0 MB\`** (\`3.55 s\`, \`15.68x\` faster than prior \`55.65 s\`) vs. SQLite \`449.3 -> 297.0 MB\` (\`1.86 s\`, **\`7.15x\` smaller pre-compacted / \`5.30x\` smaller post-compacted / saves \`241 MB\`**); \`di/nestjs\` (32f, 251n/587e) \`5.1 -> 4.4 MB\` (\`462.8 ms\`, \`index.db\` floor cut \`4.00 -> 1.00 MB\` via \`gomap#6416\`, \`~3.4 MB\` is 1 CommandWAL segment) vs. SQLite \`3.0 -> 1.6 MB\` (\`41.8 ms\`), sweeping latency (\`2.0\` vs. \`2.6 ms\` search p95, **\`0.19\` vs. \`0.90 ms\` impact p95 \`4.7x\` faster**, \`106.7\` vs. \`123.2 ms\` incremental). Honest caveats: \`CompactStorage\` is \`8.3x-15.7x\` faster than prior runs but remains slower than SQLite \`VACUUM\` (\`462.8 ms\` vs. \`41.8 ms\` on \`di/nestjs\`, \`1.65 s\` vs. \`394.8 ms\` on \`gin\`, \`3.55 s\` vs. \`1.86 s\` on \`nestjs\`); tiny DBs (\`<0.7 MB\` live) still carry 1 preallocated CommandWAL segment, and macOS (\`darwin\`) skips \`leaf-generation-pack\` pending \`snissn/gomap#6749\`.`,

    clickhouse: `### JSON analytics on a billion Bluesky events

[TreeDB vs. ClickHouse 26.12](https://treedb.dev/benchmarks#clickhouse) · [December 10 results](${jsonSources.results}) · [TreeDB harness](${jsonSources.treedb}) · [ClickHouse scripts](${jsonSources.clickhouse})

${jsonStudy.counts} ${jsonStudy.hashes}

### Load and storage

${layoutMarkdown(["Measurement", "ClickHouse", "TreeDB", "ClickHouse / TreeDB"], [
  ["Load time · TreeDB reads files in parallel", jsonLoad.clickhouse.time, jsonLoad.tree.time, jsonLoad.timeRatio],
  ["Disk excluding the TreeDB write-ahead log", jsonLoad.clickhouse.disk, jsonLoad.tree.disk, jsonLoad.diskRatio],
])}

${jsonStudy.setup} ${jsonStudy.ingest}

${jsonStudy.metadata} ${jsonStudy.storage}

[Earlier load test](${jsonSources.previous}) · ${jsonStudy.earlier}

### Five queries after the load

${jsonStudy.modes} ${jsonStudy.timing}

${jsonTimings("postLoad")}

${jsonStudy.tradeoff}

TreeDB uses \`auto_aggregate_metadata\` by default. The JSONBench run used \`no_aggregate_metadata\` to force column scans. [How stored counts work](https://treedb.dev/analytics#aggregate-metadata) · [Try JSON in Go](https://treedb.dev/analytics#json-example)

### Optional ZSTD compaction

${jsonStudy.compaction}

${jsonStudy.impact}

${jsonTimings("compacted")}

### SQL for the five queries

${jsonSQL}

### Separate comparison on 10 million events

The [storage layout study](https://treedb.dev/analytics#load-times) used 9,999,994 Bluesky events on a Ryzen 7 9700X with NVMe storage. ${measurements.comparison} TreeDB’s Hybrid layout took ${hybrid.load} to load and another ${hybrid.prep} to prepare columns. These two times exclude compaction.`,

    postgres: `### PostgreSQL 17 Foreign Data Wrapper

Each of the 500,000 rows held a 4 KiB incompressible payload. The test used 50 buckets and 2.0 GiB of data. The experimental \`examples/postgres_fdw\` adapter supports three columns (\`id\`, \`bucket\` and \`payload\`).

Hardware: bare-metal Linux NVMe (i5-11400F, \`GOMAXPROCS=4\`, PostgreSQL 17.5, Go 1.26.3, \`snissn/gomap@14f005079\` & \`e4d2770f9\`, shared native-wire owner over \`AF_UNIX\`). Kernel \`strace -f\` verified commit-durability parity: \`1.05 fdatasync/commit\` (\`ProfileCommandWALDurable\`) vs. \`1.00 fdatasync/commit\` (PostgreSQL \`fsync=on\`, \`synchronous_commit=on\`, \`full_page_writes=on\`).

- **Bulk Ingest (\`COPY\`) & Disk Footprint:** \`29,285 rows/s\` vs. \`18,773 rows/s\` PG Heap (\`1.56x\` faster); \`2.02 GiB\` on disk vs. \`2.63 GiB\` PG rel+TOAST+indexes (\`-23%\`, or \`-44%\` vs. \`3.63 GiB\` incl. \`pg_wal\`).
- **\`GROUP BY bucket\` Aggregate Pushdown (\`GetForeignUpperPaths\`, \`0 allocs/row\` + 16-stripe sharded \`cowReadGate\` + chunked \`ForEachKey\`):**
  - Settled 1c: \`15.30 ms\` (\`2.60x\` vs. PG \`39.83 ms\`, \`9.5x\` vs. pre-pushdown \`146.01 ms\`); with \`ORDER BY bucket\` (sort-eliminated via \`pathkeys\`): \`14.57 ms\` (\`2.74x\` vs. PG \`39.94 ms\`, \`11.0x\` vs. pre-pushdown \`160.60 ms\`).
  - Settled 4c: \`50.26 ms\` / \`57.26 ms\` vs. PG \`72.13 ms\` / \`87.40 ms\` (\`1.44x-1.53x\` faster).
  - Unsettled 1c / 4c: \`26.06 ms\` / \`40.81 ms\` (\`GROUP BY\`, \`1.46x\` / \`1.76x\` vs. PG \`38.17\` / \`71.87 ms\`); \`13.52 ms\` / \`44.73 ms\` (\`GROUP BY ... ORDER BY\`, \`2.49x\` / \`1.65x\` vs. PG \`33.65\` / \`73.63 ms\`).
- **Heavy 2.0 GiB Operational OLTP & Range Scans:**
  - Synced indexed update (500 x 4 KiB + 500 bucket moves, unsettled): \`21.1 ms\` (1c, \`1.77x\` vs. PG \`37.2 ms\`), \`47.8 ms\` (4c, \`20/20\` ok, \`1.10x\` vs. PG \`52.6 ms\`; settled 4c \`50.2\` vs. \`47.3 ms\` parity).
  - Primary 40 MiB range (10k x 4 KiB): \`92.8 ms\` 1c (\`1.24x-1.53x\` vs. PG \`114.9-142.2 ms\`), \`137.3-148.8 ms\` 4c (\`1.15x-1.24x\` vs. PG \`158.1-185.1 ms\`).
  - Scattered secondary 40 MiB range: \`111.9-123.9 ms\` 1c (\`1.39x-1.45x\` vs. PG \`155.1-179.5 ms\`), \`178.3 ms\` 4c unsettled (\`1.06x\` vs. PG \`188.6 ms\`).
  - 512-key random point burst: \`66.0 ms\` 1c (parity vs. PG \`62.3-71.7 ms\`), \`93.3 ms\` 4c unsettled (\`1.26x\` vs. PG \`117.6 ms\`).

The adapter can compute \`GROUP BY bucket\` and ungrouped \`COUNT/SUM/MIN/MAX\` over \`id\` and \`bucket\`, with 2 MiB pagination. PostgreSQL handles joins, \`HAVING\`, \`DISTINCT\`, \`FILTER\` and expressions on the payload. PostgreSQL’s own tables led on single-client point bursts (62.3 vs. 66.0 ms) and settled updates of 500 rows with four clients (47.3 vs. 50.2 ms).

### Native SQL and the PostgreSQL wire protocol

The [second study](https://github.com/snissn/gomap/issues/6813) used 64,000 rows of 128 bytes and PostgreSQL 17.12.

- **4-Way Native SQL Engine & Multi-Engine vs PG 17.12 + \`pgvector 0.8.2\` (\`snissn/gomap#6813\` / PRs #6814 & #6817 @ \`eba396b63\`, 64,000 x 128 B rows, median of 3 reps, TCP loopback for arms 1-3, 100% fsync-per-commit parity via \`ProfileCommandWALDurable\`, bare-metal \`host185\` i5-11400F, PostgreSQL 17.12 + \`pgvector 0.8.2\`, Go 1.26.3):**
  - **TreeDB Native Go \`database/sql\` (\`TreeDB/sql\`, zero TCP):** beats PostgreSQL 17.12 Heap on **14 of 15 timed cells** — \`1c/4c point\` **\`283,309 / 547,985 QPS\`** (\`10.38x / 6.16x\` PG, \`3.2 / 4.9 us\` p50), \`1c/4c hot\` **\`343,645 / 718,627 QPS\`** (\`11.23x / 8.12x\` PG, \`2.6 / 4.0 us\` p50), \`1c/4c range8\` **\`80,558 / 299,348 QPS\`** (\`3.59x / 4.67x\` PG), \`4c range128\` **\`52,355 QPS\`** (\`1.63x\` PG, \`74.2 us\` p50), \`1c/4c secondary\` **\`35,887 / 70,746 QPS\`** (\`1.59x / 1.09x\` PG), \`1c/4c secondary_keyonly\` **\`37,781 / 101,802 QPS\`** (\`1.72x / 1.58x\` PG), \`1c/4c update\` **\`317 / 696 QPS\`** (\`1.08x / 1.14x\` PG), \`4c mixed_rw\` **\`1,935 R / 322 W\`**, bulk load **\`191,310 rows/s\`** (\`1.03x\` PG, \`16.00 MiB\` WAL-excluded post-checkpoint disk).
  - **TreeDB \`pgwire\` (\`cmd/treedb-pgwire\`, zero PostgreSQL process):** beats PG 17.12 Heap over TCP on \`1c point\` (**\`29,574\` vs. \`27,287 QPS\`**, \`26.0 us\` p50) and \`1c/4c update\` (\`300 / 631 QPS\`), reaches \`92%\` of PG Heap on \`4c point/hot\` (**\`81,589 / 81,599 QPS\`**), and beats PG 17 + FDW across every primary-key workload (\`1.22x-1.63x\`) and bulk \`COPY\` (\`170,248 rows/s\`).
  - **Multi-Engine Native SQL vs. PostgreSQL 17.12 + \`pgvector 0.8.2\`:** \`ENGINE = hybrid\` HTAP \`GROUP BY dept\` (64k rows) runs in **\`0.7 ms\` p50 / \`0.8 ms\` p95** vs. PG 17.12 **\`8.1 / 8.5 ms\`** (**\`11.57x / 10.62x\` faster**) with **\`2.98x\`** faster point lookups (**\`14 us\`** vs. \`41.7 us\`); \`ENGINE = vector\` 50k x 128d SQL cosine ANN runs in **\`0.2 ms\` p50 / \`0.2 ms\` p95** vs. \`pgvector 0.8.2\` **\`1.3 / 1.8 ms\`** (**\`6.50x / 9.00x\` faster**, 79x vs. Wave 4) with **\`1.15x\` faster HNSW build** (\`10.93 s\` vs. \`12.57 s\`).
  - PostgreSQL 17.12 Heap leads \`1c range128\` (\`11,328\` vs. \`8,030\` Native Go / \`8,149 QPS\` \`pgwire\`) and TCP \`pgwire\` secondary-index lookups; synthetic uniform 128d unit vectors yield \`0.36\` recall@10 at default \`M=16, ef_search=64\` (clustered 128d vectors hit \`1.000\` recall@10, and \`SET hnsw.ef_search = N\` is supported from SQL).`,

    searchbench: searchBenchMarkdown("benchmarks"),

    "rls-analytics": rlsBenchMarkdown(),

    "python-embedded": pythonEmbeddedMarkdown(),

    clickbench: clickbenchSummary,

    "token-diet": `### Agent evaluation pilot

${pilot}

### Code-only evaluation

The following comparisons list TreeDB first and the agent without TreeDB second. Each model ran on the same 20 tasks.

- **3-Model × 4-Suite \`--code-only\` Evaluation (N=20: CodeScaleBench, SWE-bench Pro Hard, SWE-PolyBench, LocBench v1; \`5,974 B\` \`tools/list\` vs. \`20,234 B\` full):**
  - **Scoring definition:** \`Mean Score\` is the unweighted 20-task average of \`file_f1\` (on the 15 localization tasks: SWE-bench Pro Hard, SWE-PolyBench, LocBench v1) and \`CodeScaleBench\` \`composite_score\` (on the 5 CodeScaleBench tasks), with \`pass = (score >= 0.50)\`.
  - **\`gemini-4-hydrogen (MEDIUM)\`:** \`16/20 (80%)\` vs. \`15/20 (75%)\`, Mean Score \`0.647\` vs. \`0.620\`, \`-20.9%\` raw tokens (\`163.7k\` vs. \`207.1k\`), \`-25.9%\` tokens/pass (\`204.7k\` vs. \`276.1k\`), \`-29.9%\` turns, \`-20.7%\` wall (\`64.4 s\` vs. \`81.2 s\`).
  - **\`gemini-4-neon (LOW)\` (18/20 tasks on the final build; 2/20 carried over from an earlier build):** \`15/20 (75%)\` vs. \`15/20 (75%)\`, Mean Score \`0.600\` vs. \`0.580\`, \`-30.2%\` raw tokens (\`73.7k\` vs. \`105.5k\`), \`-30.2%\` tokens/pass (\`98.3k\` vs. \`140.7k\`), \`-37.0%\` turns, \`-12.2%\` wall (\`78.8 s\` vs. \`89.7 s\`).
  - **\`gpt-6.2-sol (low, Codex CLI)\`:** \`16/20 (80%)\` vs. \`14/20 (70%)\`, Mean Score \`0.635\` vs. \`0.624\`, \`CodeScale\` chain recall \`0.299\` vs. \`0.225\`, \`-23.4%\` raw tokens (\`133.9k\` vs. \`174.7k\`), \`-32.9%\` tokens/pass (\`167.4k\` vs. \`249.5k\`), \`-10.4%\` wall (\`51.6 s\` vs. \`57.6 s\`).

[Scorecards and evaluation harness](${evaluationSource}/fast5)

### Document retrieval

[OKF source revision](${okfSource})

- **Native Open Knowledge Format (OKF v0.3) 4-Bundle Retrieval & Graph Benchmark (\`snissn/treedb-repo-mcp\` \`main@745a9bcc\`, \`#397\`, \`benchmarks/doc-retrieval/run_bench.py --okf --okf-upstream-dir\`, 4 upstream bundles — \`acme_retail\`, \`ga4\`, \`stackoverflow\`, \`crypto_bitcoin\`, 78 \`.md\` files, 53 concepts):**
  - Cold sync: \`314.89 ms\` · durable TreeDB disk: \`1,402,948 B\` · \`--profile=docs\` \`tools/list\`: \`4,500 B\` (\`+11 B\`, \`< 6,000 B\` budget, zero new top-level tools).
  - \`doc_graph(mode="okf")\`: \`0.39 ms\` p50 / \`0.46 ms\` p95 (4/4 bundles \`conformant=true\`, \`0\` errors/warnings/broken links); 2-hop lineage: \`4/4\` PASS (\`0.39 ms\`).
  - 21-query competency eval vs. Raw Markdown FTS5: \`Recall@1 = 0.9524\` vs. \`0.4762\` (\`+0.4762\`), \`Recall@5 = 1.0000\` vs. \`0.9048\` (\`+0.0952\`), \`MRR@10 = 0.9762\` vs. \`0.6667\` (\`+0.3095\`), search p50 \`0.83 ms\`.
  - Scope & release caveat: Landed on \`snissn/treedb-repo-mcp\` \`main@745a9bcc\` (source build, unavailable in \`v0.18.1\`). Sprint 1 covers Direction A (read-only OKF v0.3 consumer); bidirectional \`memory_*\` <-> OKF export/import is deferred.

### Token use on 15 tasks

- \`treedb-repo-mcp\` (ref-pinned): \`76,912 B\` (\`19,228\` est. tokens), \`14/15\` hit@1, \`15/15\` hit@5, \`15/15\` \`drift=false\`.
- \`git grep\` + Top-1 \`read_file\`: \`518,520 B\` (\`129,630\` tokens, \`6.74x\`), \`8/15\` hit@1.
- \`git grep\` + Top-3 \`read_file\`: \`1,116,324 B\` (\`279,081\` tokens, \`14.51x\` / \`-93.1%\`), \`8/15\` hit@1.`,

    codegraph: `The test compared TreeDB with CodeGraph v1.6.7, CodeDB v0.2.5864, XERJ v1.0.0-rc.105 and codebase-memory-mcp v0.12.1 on Linux with an i5-11400F, 12 threads and NVMe storage. TreeDB stored its index on disk without an in-memory sidecar.

### Five indexers (\`--iters 15\`)

- **\`snissn/gomap\` (13,346 files):**
  - Cold index: TreeDB \`26.46 s\`, CodeGraph \`77.51 s\`, CodeDB \`5.33 s\`, XERJ \`437.17 s\`, codebase-memory-mcp \`12.90 s\` (graph-only, no full-text phrase index).
  - Peak RSS: TreeDB \`1,106.8 MiB\` (\`969.0 MiB\` anon) — #1 lowest (\`1.97x\` < codebase-memory-mcp \`2,184.7 MiB\`, \`2.06x\` < CodeDB \`2,279.4 MiB\`, \`4.01x\` < CodeGraph \`4,437.5 MiB\`, \`6.55x\` < XERJ \`7,247.2 MiB\`).
  - Disk: TreeDB \`331.73 MiB\` — #1 smallest (\`1.58x\` < codebase-memory-mcp \`524.51 MiB\`, \`2.13x\` < CodeDB \`705.58 MiB\`, \`2.22x\` < CodeGraph \`736.39 MiB\`, \`4.21x\` < XERJ \`1,395.60 MiB\`).
  - Steady Daemon RSS: TreeDB \`179.4 MiB\` vs. XERJ \`3,270.4 MiB\` (\`18.2x\` lower).
  - Warm RPC p50: Symbol \`0.48 ms\` (#1), Callers \`0.40 ms\` (#1), Call Path \`4.72 ms\` (CodeDB \`1.13 ms\`, CodeGraph \`1,379.49 ms\`), Impact \`7.28 ms\` (57.4 KB vs. CodeGraph \`1.44 MB\`), Exact Phrase \`25.48 ms\` (CodeDB \`0.90 ms\`, XERJ HTTP \`6.39 ms\`, CodeGraph \`80.75 ms\`, codebase-memory-mcp unsupported).
  - Unindexed branch freshness: **Only TreeDB PASS** (\`23.62 ms\` 1st / \`8.33 ms\` cached, \`drift: false\`).
- **\`snissn/treedb-repo-mcp\` (187 files):** TreeDB \`0.91 s\`, \`12.01 MiB\` disk, \`196.6 MiB\` peak RSS, \`83.1 MiB\` daemon RSS (vs. XERJ \`170.8 MiB\`), \`0.13-2.62 ms\` warm RPC, freshness PASS (\`9.23 ms\` 1st / \`3.02 ms\` cached).

### Indexing with memory limits and no swap (\`MemorySwapMax=0\`, \`--iters 10\`)

- **4 GiB Laptop Cap:** **TreeDB finished both repositories (2/2), codebase-memory-mcp finished Kubernetes (1/2), and CodeGraph, CodeDB and XERJ finished neither (0/2).**
  - \`kubernetes/kubernetes\` (32,101 files): TreeDB completed indexing (\`74.30 s\`, \`1,743.77 MiB\` cg peak, \`1,022.40 MiB\` \`RssAnon\`, \`366.16 MiB\` disk, \`126.17 MiB\` daemon RSS, \`0.34-0.69 ms\` warm AST RPC). CodeGraph OOM (\`rc=137\`), CodeDB OOM (\`rc=137\`), XERJ FAILED (\`rc=3\`), codebase-memory-mcp SURVIVED (39.36 s, 3,191.63 MiB cg peak).
  - \`torvalds/linux\` (97,390 files): TreeDB completed indexing (\`895.31 s\` incl. \`auto:compact\`, \`3,586.02 MiB\` \`RssAnon\`, \`2,433.20 MiB\` disk, \`93.97 MiB\` daemon RSS, \`0.12-0.26 ms\` warm AST RPC). CodeGraph OOM (\`rc=137\`), CodeDB OOM (\`rc=137\`), XERJ OOM (\`rc=-9\`), codebase-memory-mcp OOM (\`rc=1\`, 9.71 s).
- **24 GiB Workstation Cap:**
  - \`kubernetes/kubernetes\`: TreeDB completed indexing (\`72.08 s\`, \`984.92 MiB\` \`RssAnon\`, \`1,762.48 MiB\` cg peak, \`365.60 MiB\` disk, \`0.11-0.28 ms\` warm AST RPC); CodeGraph SURVIVED (\`90.39 s\`, \`5,494.42 MiB\` \`RssAnon\`, \`1,214.20 MiB\` disk, \`105-1,990.5 ms\`); CodeDB SURVIVED (\`11.03 s\`, \`6,726.00 MiB\` \`RssAnon\`, \`539.52 MiB\` disk, \`5.0-6.0 ms\`); codebase-memory-mcp SURVIVED (\`40.66 s\`, \`5,075.56 MiB\` \`RssAnon\`, \`1,148.94 MiB\` disk, stale freshness); XERJ FAILED (\`rc=3\`, \`6,779.45 MiB\` cg peak).
  - \`torvalds/linux\`: TreeDB completed indexing (\`1,224.48 s\`, \`3,385.68 MiB\` \`RssAnon\`, \`9,222.84 MiB\` cg peak, \`2,404.73 MiB\` disk, \`92.26 MiB\` daemon RSS, \`0.11-0.27 ms\` warm AST RPC, freshness PASS); CodeDB SURVIVED (\`105.47 s\`, \`13,052.50 MiB\` \`RssAnon\`, \`3,531.16 MiB\` disk, \`5.0-13.5 ms\`, stale freshness); codebase-memory-mcp SURVIVED (\`147.82 s\`, \`9,435.58 MiB\` \`RssAnon\`, \`4,615.96 MiB\` disk, stale freshness); CodeGraph TIMED OUT (\`>1,800 s\`, \`17,873.77 MiB\` cg peak); XERJ FAILED (\`rc=3\`, \`16,245.55 MiB\` cg peak).

CodeDB (Zig) has the fastest cold indexer (\`0.20 s\` / \`5.33 s\` / \`11.03 s\` / \`105.47 s\`) and fastest warm in-RAM phrase search (\`0.90-5.0 ms\`) when the repo fits comfortably in RAM.`,

    xerj: `The five suites compared TreeDB with XERJ v1.0.0-rc.105 on bare metal with NVMe storage. The figures list TreeDB first.

- Rust Exact Phrase (537 \`.rs\` files): \`2.7 ms\` vs. \`167 ms\` (\`62x\` faster), \`204 MiB\` vs. \`5.21 GiB\` RSS (\`26x\` less), \`0.9808\` vs. \`0.6023\` MRR@10.
- Perf-Gate & 120s Idle (100.4 MiB): \`30.2 s\` vs. \`53.2 s\` ingest, \`47 MiB\` vs. \`346 MiB\` idle RSS (\`7.3x\` less), \`-31%\` disk.
- BEIR (NFCorpus, SciFact, FiQA-2018): \`6/6\` nDCG@10 wins (Lexical + Hybrid); FiQA hybrid \`65.1 ms\` vs. \`1,588 ms\` (\`24.4x\` faster).
- Linux v6.12: \`2.3 ms\` / \`25.4 ms\` exact phrase vs. \`454 ms\` / \`12.2 s\` (\`200x-479x\` faster); XERJ hybrid DNF at \`6-8 GiB\` cap.
- Home Turf (1.06 GiB repo + 500 PRs): \`37.9 s\` vs. \`234.6 s\` ingest (\`6.19x\`), \`153 MiB\` vs. \`2.73 GiB\` RSS (\`18.3x\`), \`0%\` vs. \`20.8%\` bot leaks.

XERJ ingests small lexical-only BEIR JSONL corpora faster (\`1.1-2.8 s\`) and leads warm HTTP BM25 search on \`treedb-repo-mcp\`/\`gomap\` (\`1.60 / 6.39 ms\`) when AST call graph is not needed.`,

    compat: `### Search over HTTP

- **ES-Compatible HTTP (\`--enable-es-compat\`) vs. OpenSearch 2.19.0 (10k / 100k / 1,000,000 docs, 100% hit parity, \`track_total_hits: true\`, identical \`PUT /<index>\` mappings, exclusive \`host111\`, \`linux/amd64\`, AMD Ryzen 7 9700X, Go \`1.26\`, \`snissn/treedb-repo-mcp@f0f5a32\` + \`snissn/gomap@8926faf7\`, single-node OpenSearch 2.19.0 Docker):**
  - \`10k\` (1x, \`--iters 200 --es-heap 2g\`): \`/_bulk\` \`32,561\` vs. \`40,149 docs/s\` (OpenSearch \`1.23x\` faster); \`match_filter\` **\`0.49 / 0.63 ms\`** vs. \`1.43 / 3.23 ms\` (**\`2.9x\` p50 / \`5.1x\` p95**); \`bigint_range\` **\`0.17 / 0.31 ms\`** vs. \`0.98 / 1.48 ms\` (**\`5.8x\` faster p50**); \`array_range\` (\`3,950\` hits) **\`0.26 / 0.45 ms\`** vs. \`0.89 / 1.20 ms\` (**\`3.4x\` faster p50**); RSS **\`255.6 MiB\`** vs. \`2,735.1 MiB\` (**\`10.7x\` lower**); Disk (Uncompacted / WAL-Excl / Compacted) \`3.43 / 3.43 / 3.43 MiB\` (\`0.06 s\`) vs. \`0.86 MiB\`.
  - \`100k\` (10x, \`--iters 200 --es-heap 2g\`): \`/_bulk\` \`38,246\` vs. \`73,998 docs/s\` (OpenSearch \`1.94x\` faster); \`match_filter\` **\`1.48 / 1.84 ms\`** vs. \`1.79 / 4.41 ms\` (**\`1.21x\` p50 / \`2.4x\` p95**); \`bigint_range\` **\`0.13 / 0.17 ms\`** vs. \`0.97 / 1.45 ms\` (**\`7.5x\` faster p50**); \`array_range\` (\`39,500\` hits) \`1.23 / 1.44 ms\` vs. \`1.03 / 1.78 ms\` (OpenSearch \`1.19x\` faster p50, TreeDB faster p95); RSS **\`642.2 MiB\`** vs. \`2,727.9 MiB\` (**\`4.25x\` lower**); Disk (Uncompacted / WAL-Excl / Compacted) \`28.32 / 28.32 / 27.82 MiB\` (\`0.28 s\`) vs. \`8.46 MiB\`.
  - \`1,000,000\` (100x, \`--iters 100 --es-heap 4g\`): \`/_bulk\` \`38,403 docs/s\` (\`26.04 s\`) vs. \`96,389 docs/s\` (\`10.38 s\`, OpenSearch \`2.5x\` faster); \`match_filter\` \`13.57 / 14.78 ms\` vs. \`5.84 / 8.57 ms\` (OpenSearch \`2.3x\` faster p50); \`bigint_range\` **\`0.13 / 0.21 ms\`** vs. \`1.04 / 1.39 ms\` (**\`8.0x\` p50 / \`6.6x\` p95**); \`array_range\` (\`395,000\` hits) **\`11.23 / 12.00 ms\`** vs. \`2.36 / 7.72 ms\` (**\`1.81x\` faster p50 / \`3.97x\` faster p95** vs. Wave 11 via \`snissn/gomap#6445\` L2-resident dense-ID bitset dedup); RSS **\`1,123.3 MiB\`** vs. \`4,855.8 MiB\` (**\`4.32x\` lower**, **\`3.65 GiB\` saved**); Disk (Uncompacted / WAL-Excl / Compacted) \`279.29 / 279.29 / 279.73 MiB\` (\`0.59 s\`) vs. \`84.31 MiB\`.

On one million documents, OpenSearch used 84.31 MiB on disk and TreeDB used 279.73 MiB after compaction. OpenSearch led on \`match_filter\` (5.84 vs. 13.57 ms) and \`array_range\` (2.36 vs. 11.23 ms on 395k hits). TreeDB used 1,123.3 MiB of RAM vs. 4,855.8 MiB for OpenSearch.

### Memory service

- **Drop-In \`memory-serve --compat=server-memory\` vs. \`@modelcontextprotocol/server-memory\` v2.2.2 (1k -> 1,000,000 entities + relations, \`--compact-mode auto\`: \`maintain\` for <=250k, \`storage\` for 1M; idle \`host111\`, \`linux/amd64\`, AMD Ryzen 7 9700X, Go \`1.26.3\`, Node \`v22.22.1\`, \`snissn/treedb-repo-mcp@6a62d934\` + \`snissn/gomap@caefd342\`, 100% TreeDB-native with zero sidecar index, WAL crash-durable \`ProfileCommandWALDurable\`, native \`TextAnalyzerTrigram\` + \`text_v2\` AND block-skip index, optional \`--auto-compact-interval\`):**
  - \`1,000\` entities: TreeDB \`0.16 s\` bulk, \`8.24 / 12.97 ms\` durable \`add_observations\`, \`0.53 / 0.84 ms\` \`search_nodes\`, \`0.11 / 0.13 ms\` \`open_nodes\`, \`199.6 MiB\` RSS, Disk (Uncompacted / WAL-Excl / Compacted) \`32.06 / 28.05 / 4.80 MiB\` (\`1.18 s\`) (\`PASS 50/50, 50/50\`) vs. official \`0.14 s\` bulk, \`2.74 / 3.91 ms\` add, \`1.80 / 2.20 ms\` search, \`1.66 / 1.87 ms\` open, \`216.8 MiB\` RSS, \`0.30 MiB\` disk (\`FAIL 0/50, 0/50\`).
  - \`10,000\` entities: TreeDB \`1.29 s\` bulk vs. \`2.03 s\`, \`8.16 / 16.05 ms\` add vs. \`26.52 / 30.18 ms\`, \`0.42 / 0.86 ms\` search vs. \`17.65 / 27.17 ms\`, \`0.10 / 0.12 ms\` open vs. \`16.68 / 22.99 ms\`, \`222.2 MiB\` RSS vs. \`300.1 MiB\`, Disk \`37.29 / 33.29 / 6.04 MiB\` (\`1.45 s\`) vs. \`3.03 MiB\` (\`PASS 50/50, 50/50\` vs. \`FAIL 0/50, 0/50\`).
  - \`25,000\` entities: TreeDB \`3.26 s\` bulk vs. \`9.28 s\`, \`5.35 / 12.90 ms\` add vs. \`71.05 / 122.42 ms\`, \`0.82 / 1.11 ms\` search vs. \`44.93 / 47.08 ms\`, \`0.11 / 0.18 ms\` open vs. \`42.50 / 44.51 ms\`, \`264.7 MiB\` RSS vs. \`332.7 MiB\`, Disk \`80.28 / 68.27 / 8.33 MiB\` (\`2.47 s\`) vs. \`7.58 MiB\` (\`PASS 50/50, 50/50\` vs. \`FAIL 0/50, 0/50\`).
  - \`100,000\` entities: TreeDB **\`12.86 s\` bulk (\`9.6x\` faster vs. \`123.01 s\`)**, **\`5.91 / 20.97 ms\` durable \`add_observations\` (\`46.6x\` faster p50 vs. \`275.60 / 324.19 ms\`)**, **\`2.20 / 3.12 ms\` \`search_nodes\` (\`78.8x\` faster p50 vs. \`173.44 / 208.10 ms\`)**, **\`0.12 / 0.21 ms\` \`open_nodes\` (\`1,361x\` faster p50 vs. \`163.28 / 195.58 ms\`)**, **\`337.4 MiB\` RSS** vs. \`607.9 MiB\`, Disk \`221.83 / 193.80 /\` **\`19.43 MiB\`** compacted (\`8.96 s\`, **\`11.4x\` smaller** than uncompacted & **\`1.56x\` smaller than official's unindexed \`30.34 MiB\` JSONL!**) (\`PASS 50/50, 50/50\` vs. \`FAIL 0/50, 0/50\`).
  - \`250,000\` entities: TreeDB \`37.13 s\` bulk, \`6.47 / 30.16 ms\` add, \`4.29 / 5.25 ms\` search, \`0.11 / 0.12 ms\` open, \`424.7 MiB\` RSS, Disk \`444.08 / 384.01 /\` **\`40.83 MiB\`** compacted (\`24.77 s\`, \`10.9x\` smaller) (\`PASS 50/50, 50/50\`); official \`TIMEOUT (>240s)\`.
  - \`1,000,000\` entities + \`1,000,000\` relations (\`--batch-size 1000 --skip-official\`): TreeDB \`146.57 s\` bulk, \`7.97 / 81.44 ms\` add (**\`3.5x\` lower p95 tail** than Wave 10's \`284.97 ms\`), \`20.58 / 38.50 ms\` search, **\`0.12 / 0.22 ms\` O(1) \`open_nodes\`**, **\`532.0 MiB\` RSS** (lower than official uses at 100k: \`607.9 MiB\`), Disk \`1,278.03 / 1,089.96 /\` **\`238.62 MiB\`** compacted (\`24.34 s\`, **\`5.4x\` smaller**) (\`PASS 50/50, 50/50\`).

The uncompacted on-disk footprint during bulk ingest reaches \`221.83 MiB\` (100k) / \`1,278.03 MiB\` (1M) before compaction (compacted 100k is \`19.43 MiB\`, \`1.56x\` smaller than official's unindexed \`30.34 MiB\` JSONL, and 1M compacts to \`238.62 MiB\` in \`24.34 s\`), 1k-25k compacted stores remain larger than flat JSON (\`4.80-8.33\` vs. \`0.30-7.58 MiB\`), and 1k bulk/\`add_observations\` is slightly slower than official (\`0.16\` vs. \`0.14 s\`; \`8.24 / 12.97\` vs. \`2.74 / 3.91 ms\`).

### Vector and graph storage with mem0

- **\`mem0\` Unified Vector + Graph (\`adapters/mem0/bench_mem0.py --with-qdrant --scales 1000,10000,50000 --ops 50\`, \`--enable-mem0-api\`, 100% hit parity, exclusive \`host111\`, \`snissn/treedb-repo-mcp@f0f5a32\` + \`snissn/gomap@8926faf7\`):**
  - \`1k\`: TreeDB Unified (1 binary, HTTP) Ingest \`0.494 s\`, Vec \`0.28 / 0.43 ms\` (\`100%\` hit), Graph **\`0.14 / 0.19 ms\`** (**\`2.6x\` faster**, \`100%\` hit), RSS **\`136.5 MiB\`**, Disk \`9.88 / 5.88 / 2.60 MiB\` (\`0.43 s\`, **\`249.5x\` smaller** than Qdrant \`648.63 MiB\`) vs. Qdrant Docker + JSON Graph \`0.057 s\`, Vec \`0.16 / 0.21 ms\`, Graph \`0.36 / 0.37 ms\`, RSS \`175.3 MiB\`, Disk \`648.63 MiB\` vs. 2-Store SQLite+JSON \`0.015 s\`, Vec \`0.10 / 0.11 ms\`, Graph \`0.35 / 0.36 ms\`, RSS \`34.1 MiB\`, Disk \`0.82 MiB\`.
  - \`10k\`: TreeDB Unified Ingest **\`1.759 s\`**, Vec **\`0.74 / 1.10 ms\`** (\`100%\` hit), Graph **\`0.50 / 0.61 ms\`** (**\`5.6x\` faster** than Qdrant+JSON Graph \`2.80 / 3.09 ms\`, \`100%\` hit), RSS \`262.4 MiB\`, Disk \`50.18 / 46.17 / 21.12 MiB\` (\`1.17 s\`, **\`30.8x\` smaller** than Qdrant \`649.71 MiB\`) vs. Qdrant Docker + JSON Graph \`0.476 s\`, Vec \`0.12 / 0.26 ms\`, Graph \`2.80 / 3.09 ms\`, RSS \`220.9 MiB\`, Disk \`649.71 MiB\` vs. 2-Store SQLite+JSON \`0.084 s\`, Vec \`0.42 / 0.43 ms\`, Graph \`3.04 / 4.02 ms\`, RSS \`106.8 MiB\`, Disk \`8.07 MiB\`.
  - \`50k\`: TreeDB Unified Ingest **\`7.778 s\`** (**\`16.4x\` faster** vs. Wave 11 \`127.545 s\`), Vec **\`3.96 / 4.63 ms\`** (**\`5.2x\` faster** vs. Wave 11), Graph **\`4.12 / 5.32 ms\`** (**\`4.5x\` faster** than Qdrant+JSON Graph \`18.59 / 22.80 ms\`), RSS **\`416.9 MiB\`** (**\`1.42x\` lower** than Qdrant \`593.6 MiB\` & **\`5.2x\` lower** vs. Wave 11), Disk \`202.38 / 198.37 / 106.11 MiB\` (\`4.01 s\`, **\`6.47x\` smaller** than Qdrant \`686.63 MiB\`) vs. Qdrant Docker + JSON Graph \`2.372 s\`, Vec \`0.13 / 0.22 ms\`, Graph \`18.59 / 22.80 ms\`, RSS \`593.6 MiB\`, Disk \`686.63 MiB\` vs. 2-Store SQLite+JSON \`0.358 s\`, Vec \`2.15 / 2.20 ms\`, Graph \`18.47 / 22.43 ms\`, RSS \`418.8 MiB\`, Disk \`40.39 MiB\`.

Qdrant Docker loaded 50k vectors in 2.372 s vs. 7.778 s with TreeDB. Vector search took 0.12–0.16 ms on Qdrant and 0.28–3.96 ms on TreeDB. The Python SQLite and JSON baseline skips HTTP, HNSW and the write-ahead log.

TreeDB kept both the vectors and graph in one binary. Its compacted sizes were \`2.60 / 21.12 / 106.11 MiB\` vs. \`648.63 / 649.71 / 686.63 MiB\` for Qdrant including the write-ahead log.`,

    "code-review": `### Deterministic PR-review systems benchmark (Track 3)

Measured on \`host185\` NVMe (\`treedb-repo-mcp v0.20.0\`, 5 iterations, 4 concurrent PR overlays, 0 drift failures) comparing \`git diff/grep\` + full file reads, legacy multi-call TreeDB (\`--profile=code\`), and \`review_context\` + caller excerpts via \`get_file_context\` (\`--profile=review\`, \`<8.5 KB\` tool schema):

- **\`treedb-repo-mcp\` (\`f344aaf..77afdf9\`):** \`35.1 KB\` (\`8,774\` est. tokens) vs. \`193.3 KB\` legacy TreeDB (\`5.5x\` smaller) and \`9.81 MB\` grep/read (\`279.4x\` smaller, \`-99.6%\`); \`105.6 ms\` p50 vs. \`965.3 ms\` (\`9.1x\` faster).
- **\`grafana/grafana#94942\` (\`cbe1e7d..f3317b3\`):** \`28.5 KB\` (\`7,129\` est. tokens) vs. \`622.6 KB\` legacy TreeDB (\`21.8x\` smaller) and \`26.87 MB\` grep/read (\`942.4x\` smaller, \`-99.9%\`); \`52.0 ms\` p50 vs. \`3,796.0 ms\` (\`73.0x\` faster); 4-PR concurrent stress \`75.4 ms\` p50.
- **\`sentry/sentry-greptile#1\` (\`7461867..8ab8814\`):** \`31.1 KB\` (\`7,788\` est. tokens) vs. \`186.7 KB\` legacy TreeDB (\`6.0x\` smaller) and \`217.66 MB\` grep/read (\`6,987.7x\` smaller, \`-100.0%\`); \`253.1 ms\` p50 vs. \`22,357.6 ms\` (\`88.3x\` faster).

### Live 5-PR model & reasoning-effort ablation vs. hosted Codex & CodeRabbit

Across 5 live \`tree-db/*\` PR commits (\`#256\`, \`#247\`, \`#480\`, \`#478\`, \`#152\`) on \`host185\` with identical \`review_context\` + \`--profile=review\` (precision on reported findings; recall not measured in this 5-PR comparison):

- **TreeDB + \`gpt-6.3-astra (medium)\` (default):** \`5/5\` ok, all \`10/10\` reported findings verified (\`100%\` precision, \`4\` HIGH), \`78.7 s\` median, \`442k\` in / \`1,775\` out tokens.
- **TreeDB + \`gpt-6.2-sol (medium)\`:** \`5/5\` ok, all \`14/14\` reported findings verified (\`100%\` precision, \`1\` HIGH), \`133.1 s\` median, \`1,402k\` in / \`4,549\` out tokens.
- **TreeDB + \`gpt-6.2-sol (xhigh)\` (deep audit):** \`5/5\` ok, all \`19/19\` reported findings verified (\`100%\` precision, \`2\` HIGH), \`289.7 s\` median, \`2,028k\` in / \`11,137\` out tokens.
- **TreeDB + \`gpt-6-luna (high)\`:** \`5/5\` ok, \`4/5\` verified (\`80%\`, 1 out-of-diff FP on \`#480\`), \`44.4 s\` median, \`308k\` in / \`1,553\` out tokens.
- **TreeDB + \`gpt-6-luna (max)\`:** \`4/5\` ok (1 timeout at \`600 s\` on \`#480\`), \`10/10\` verified on 4 PRs, \`406.7 s\` median, \`948k\` in / \`20,659\` out tokens.
- **Hosted GitHub Codex (no TreeDB):** \`4\` exact-head findings (\`9\` across all pushes), \`100%\` precision, \`0\` HIGH.
- **Hosted CodeRabbit (no TreeDB):** \`7\` exact-head findings (\`32\` across all pushes; \`7\` Major+, \`78%\` Minor nits).

### Matched billed-USD & prefix-cache forensics (#556 / #560)

Controlled paired runs on pinned \`tree-db/treedb#490\` plus clean control \`#414\` (scored strictly against exact provider USD totals via \`review_cost.py\` / \`review_turns.py\`):

- **Baseline (\`2720ec6\` + \`pi-treedb@0.3.1\`, \`deepseek-v4.1-flash low\`):** \`48\` model requests, \`4,018,048\` cached input tokens, \`$0.06443\` billed USD, \`64/64\` verified MCP calls, \`3\` Pi spills (last 8 requests on \`#490\` drove \`33.1%\` of cache reads; initial \`review_context\` was only \`5.5%\`).
- **Failed early gates (held):** \`#561\` (\`08b858e5\`, outline + reuse) cut cached input \`-57.8%\` but missed \`mixed_encoding_downgrade\` with lines visible (\`0/3\` repeats retained both required defects; visibility is not recall). Phase 2 (\`1d4846a\`, added \`view="evidence"\`) cut spend \`-44.4%\` with \`0\` spills but missed \`recoverable_user_root_options\` because the model never called \`view="evidence"\` (existence is not activation).
- **Phase A PASS (\`#588\` @ \`300a998\`, Turn-1 parallel \`outline+evidence\`):** \`32\` requests (\`-33.3%\`), \`2,495,232\` cached input (\`-37.9%\`; \`88%\` from fewer turns), \`$0.03885\` billed USD (\`-39.7%\`), \`70/70\` verified calls, \`0\` spills, \`2/2\` required defects on \`#490\` and \`0\` FP on \`#414\`.
- **Phase B repeatability (\`#590\`/\`#592\` @ \`3b0053f\`, 3× cold, \`deepseek-v3.2 low\`):** Combined pair averaged \`34.7\` requests (\`-27.8%\`), \`2,407,247\` cached input (\`-40.1%\`), \`$0.05683\` (\`-11.8%\`; \`#490\` route swing \`$0.0266-$0.0648\`), and \`152/160\` verified (\`#490\` \`104/104\`, \`#414\` \`48/56\` with 8 local validator catches); \`#490\` averaged \`25.0\` requests (\`-34.2%\`) and \`2,172,928\` cached input (\`-43.0%\`) with \`0\` spills, \`0\` FP (\`#414\` \`3/3\` clean), and \`2/3\` full-pair recall (\`3/4\` consecutive incl. Phase A).
- **Turn-0 Pre-Gather (\`PREGATHER=1\`, \`#634\`/\`#724\`) vs. 3-Shard Parallel:** \`mistral-5-nano (low)\` with \`PREGATHER=1\` caught \`3/3\` real defects on \`#490\` in \`225 s\` / \`$0.0382\` (vs. \`1/3\` at \`$0.0447\` under \`PREGATHER=0\`), \`2/2\` + flush bug on unseen \`#416\` (\`$0.0216\`), and \`0\` FP on \`#414\` (\`21 s\` / \`$0.0031\`). By contrast, 3-shard parallel (\`review_sharded.py\`) cost \`2.6x-3.7x\` more (\`$0.0653-$0.0783\`) on 4–7 file PRs due to cold-prefix duplication and remains opt-in for huge PRs.

### Multi-harness LLM evaluation & honest caveats

- **Wave 2 Martian N=20 & Fresh/Clean N=20 (\`claude\` & \`agy gemini-4-carbon-low\`, dual-judge \`kappa=0.82-1.00\`):** On \`claude\`, clean-PR false-positive rate was \`50-70%\` (\`arm0\` diff-only), \`20%\` (\`arm1\` vanilla), and \`10%\` (\`arm2\`/\`arm3\` TreeDB-configured, which recorded \`0.0\` organic MCP calls/PR because MCP tools were deferred behind \`ToolSearch\`, so that drop compares configurations rather than isolating MCP context calls), with \`42.7k\` vs. \`57.8k\` tokens/PR on Martian N=20. On \`agy\`, \`arm2\` lifted recall \`+8.0 pts\` (\`0.587 -> 0.667\`, \`52.8\` local reads/PR) while \`arm3\` achieved \`F0.5 0.542\` and cut local file reads \`3.5x\` (\`55.0 -> 15.6/PR\` via \`31.4\` MCP calls/PR).
- **Wave 5 \`codex-alpha\` (\`gpt-6.3-astra\`, \`medium\` reasoning) + \`arm4_treedb_review_v2\` verification (targeted 2-PR check):** Caught \`4/4\` 100%-grounded real bugs on \`grafana#79265\` in \`55.8 s\` using \`4\` MCP calls (\`review_context\` first) + \`3\` local calls, and reported \`0\` false positives on clean control PR \`treedb-repo-mcp#414\` in \`31.1 s\` using \`2\` MCP calls + \`1\` local call.
- **Caveats:** One-time cold base sync takes \`4.1 s\` (\`treedb-repo-mcp\`) to \`48.5 s\` (\`sentry\`) and is amortized across every subsequent PR push. Live automated PR reviews support 8 harnesses (\`pi\`, \`codex-alpha\`, \`codex\`, \`agy\`, \`claude\`, \`gemini\`, \`opencode\`, \`command\`) via \`[auto_review]\` in \`repos.toml\` and require \`--http\` on the daemon. Gen-2 \`qualify_n8.json\` (\`arm6\`/\`arm7\`) and full Martian \`N=50\` sweeps are checked in and unit-tested (93 tests) but have not yet been published live. See [Code review architecture and forensics](https://treedb.ai/code-review.md).`,

    observability: `### ClickHouse 24.8 on 100,000 spans

- **Live Same-Host H2H vs. ClickHouse 24.8-alpine (\`host185\`, Intel i5-11400F NVMe, 100k 30d LLM spans, 10 tenants, 2k traces × 50 spans):** TreeDB wins point trace waterfalls (\`0.577 ms\` vs. \`6.742 ms\`, \`11.7x\` faster), 1h rollups (\`2.861 ms\` warm / \`2.457 ms\` cold vs. \`4.783 / 14.134 ms\`, \`1.7x-5.7x\` faster), and BM25 full-text search (\`41.17 / 52.38 ms\` vs. \`73.25 / 96.66 ms\`, \`1.78x-1.85x\` faster) in 1 binary (\`327.1 MiB\` RSS). ClickHouse leads 7d/30d full-scan OLAP (\`6.086 / 6.806 ms\` vs. \`16.719 / 31.886 ms\`), async MergeTree ingest (\`57,191\` vs. \`16,392 spans/s\` durable), and active part size (\`2.30 MiB\` vs. \`28.55 MiB\` WAL-excl; \`38 MiB\` container).

With BM25 enabled, the TreeDB bulk load peaked at \`3,933.75 MiB\` of resident memory.

### Rollups, text search and ingestion on 50,000 spans

The \`BenchmarkTracesWedge\` test used an Apple M3 (\`darwin/arm64\`, 8 cores), \`snissn/treedb-repo-mcp\` (\`#275\`-\`#280\`, \`gomap@9077b2e5fb13\`), 50,000 synthetic spans x ~2.5 KiB payloads (~125 MiB raw JSON) over 30 days, warm median of 3 runs.

- **Columnar Rollups (\`ComputeRollups\`, \`typed_column_part\` 18 non-nullable sidecar columns vs. \`row_scan\`):**
  - \`30d\` (50k spans): \`346.3 ms\` -> **\`23.81 ms\`** (**\`14.5x\` faster**), \`50,000\` -> \`4\` doc fetches, \`785,787\` -> \`74,472\` allocs/op (\`10.6x\` fewer).
  - \`7d\` (11.7k spans): \`93.26 ms\` -> **\`21.52 ms\`** (**\`4.33x\` faster**), \`11,667\` -> \`4\` doc fetches.
  - Short time windows: \`1h\` (\`0.47 ms\` \`row_scan\` vs. \`20.01 ms\` columnar) and \`24h\` (\`12.10 ms\` vs. \`19.32 ms\`) pay ~19 ms fixed part-header overhead across 100 uncompacted parts, where \`start_ns_desc\` B+Tree scan wins.
- **BM25 Full-Text Prompt & Error Search (\`text_v2\` \`spans_text\`, 50k spans, 25 matches):**
  - Prompt needle: \`510.7 ms\` -> **\`0.589 ms\`** (**\`867x\` faster**), \`276.3 MB\` -> \`7.87 MB/op\` (\`35.1x\` less), \`1,085,682\` -> \`954\` allocs/op (\`1,138x\` fewer).
  - Error needle: \`572.8 ms\` -> **\`0.565 ms\`** (**\`1,013x\` faster**), \`1,085,582\` -> \`903\` allocs/op (\`1,202x\` fewer).
- **Ingest, WAL-Excluded Disk & Memory (50k spans, ~125 MiB raw JSON):**
  - \`row_only\`: \`43,751 spans/s\`, \`11.85 MiB\` WAL-excluded (\`248.5 B/span\`), \`452.6 MiB\` heap / \`730.8 MiB\` RSS.
  - \`columnar_only\`: \`20,215 spans/s\`, \`51.42 MiB\` (\`1,078.4 B/span\`, \`18.43 MiB\` reclaimed post-prune).
  - \`columnar_bm25\`: \`7,309 spans/s\`, **\`19.12 MiB\`** WAL-excluded (\`401.1 B/span\`, \`>6.5x\` compression with 18 sidecars + \`text_v2\` BM25).
- **OTLP/HTTP & Agent Tracing Pipeline:** \`--otlp-http\` (zero-dep wire protobuf + pooled \`snissn/compress/gzip\`) sustains \`516k-562k spans/sec\` (\`p50=15.4 us\`, \`19.4 allocs/span\`, \`0%\` disk amplification); \`ListTraces_Filtered\` \`5.29 ms/op\` on 10k spans via descending \`start_ns_desc\` index; \`trace-tail\` reads \`217 B\` delta in \`1.29 ms\` on \`4.18 MiB\` \`transcript.jsonl\` (\`162 B/session\` cursor); \`search_traces\` + \`get_trace\` add \`+1,127 B\` to \`tools/list\` (\`<25 KB\` budget).

### Encryption and access controls

- **3-Tier Encryption at Rest & Engine-Level RLS (\`#324\`, \`#331\`, \`gomap#6338\`, \`gomap#6346\`, \`v0.18.0\`):** Tier-3 engine AEAD frame cipher adds \`0 B/op\`, \`0 allocs/op\` (\`+32 B/frame\`); bare-metal \`host111\` (\`Ryzen 7 9700X\`, 10k spans, 5 tenants) Tier-3 \`traces-db\` A/B adds only \`+0.4%\` disk (\`2.44\` vs. \`2.43 MiB\`, \`+2 B/span\`) and \`+0.8%\` scoped BM25 latency (\`8.73\` vs. \`8.66 ms\`, 30d columnar rollup \`2.65\` vs. \`2.31 ms\`, \`19,386\` vs. \`31,740 spans/s\`); Tier-2 envelope encryption runs at \`1,166-7,078 MB/s\` with \`0.0%\` overhead on redacted 30d rollups (\`3.05\` vs. \`3.19 ms\` on \`host111\`); Engine RLS (\`Get\` \`214 -> 321 ns\`, \`1 -> 2 allocs\`) + adversarial suite verified \`0 cross-tenant leaks\` across plaintext+BM25+columnar and encrypted+envelope+columnar paths (in-place plaintext -> Tier-3 + Engine RLS upgrade verified live on \`host185:7337\`).`,
  };

  function report(title, host, items, extraLinks = []) {
    const url = href => new URL(href, `https://${host}/benchmarks`).href;
    const links = [
      ...items.map(item => `[${item.title}](${url(item.href)})`),
      ...extraLinks.map(([label, href]) => `[${label}](${url(href)})`),
    ].join(" · ");
    const sections = items.map(item => {
      const body = reports[item.key];
      if (!body) throw new Error(`Missing benchmark report for ${item.href}`);
      return `## ${item.title}

${item.summary} [View the tables](${url(item.href)})

${body}`;
    });

    return `# ${title}

The studies use different machines and datasets. Compare results within a study.

${links}

${sections.join("\n\n")}
`;
  }

  return {
    benchmarksMd: report(
      "TreeDB database benchmarks",
      "treedb.dev",
      [...database, clickbench],
      [["Distributed TreeDB and Raft consensus", "/distributed#benchmarks"]],
    ),
    agentBenchmarksMd: report("TreeDB for Agents benchmarks", "treedb.ai", agents),
  };
}
