import { jsonStudy } from "./jsonbench.mjs";
import { agentResults } from "./agents.mjs";
import { documentQueriesSummary, engineHighlights, rawSummary } from "./engine.mjs";
import { searchBenchEvidence as s3 } from "./searchbench.mjs";
import { rlsBenchEvidence as rls } from "./rlsbench.mjs";
import { pythonEmbeddedEvidence as py } from "./python-embedded.mjs";

// The overview and the opening of each report share a scoped observation.
// Keep the IDs stable for published links and the Markdown editions.
export const database = [
  {
    href: "#core-engine", title: "Document inserts", tab: "Documents", key: "engine",
    summary: `Durable 2-index inserts: MongoDB ${engineHighlights.mongo} docs/s, TreeDB Mongo Adapter ${engineHighlights.tree} docs/s (zero code changes), and TreeDB Native BSON ${engineHighlights.nativeBson2} docs/s after final flush.`,
  },
  {
    href: "#json-analytics", title: "JSON analytics", tab: "JSON", key: "clickhouse",
    summary: jsonStudy.summary,
  },
  {
    href: "#postgres-fdw", title: "SQL bulk loads", tab: "SQL", key: "postgres",
    summary: "TreeDB’s experimental adapter loaded 500,000 rows in 17.1 s with synced writes. PostgreSQL took 26.6 s.",
  },
  {
    href: "#searchbench-1b-s3", title: "Log search on S3", tab: "S3 logs", key: "searchbench",
    summary: `Across 57 cold searches with indexes, the geometric mean was ${s3.indexed.cold} for TreeDB and ${s3.datadog.cold} for Datadog BYOC.`,
  },
  {
    href: "#rls-analytics", title: "Multi-tenant RLS analytics", tab: "Multi-tenant RLS", key: "rls-analytics",
    summary: `Enforce tenant isolation inside the engine without slow row scans: clustered rollups hit ${rls.clusteredSidecarMs} (${rls.clusteredSidecarQps} across 60 tenants), pure-part metadata takes ${rls.pureMetaMs}, and indexed multi-org GROUP BY runs ${rls.indexedRlsMaxGain} faster.`,
  },
  {
    href: "#python-embedded", title: "Embedded Python (JSONBench, ClickBench & OLTP)", tab: "Python", key: "python-embedded",
    summary: `Embedded TreeDB ran 5 warm 10M Bluesky JSON queries in ${py.jb10mQueryScan} (unreleased main; 247× vs. persistent DuckDB) and 43 warm 10M ClickBench queries in ${py.queryTotal10m} (v0.1.25; ${py.queryTotal10mMain} on main).`,
  },
];
export const clickbench = {
  key: "clickbench",
  href: "/clickbench", title: "ClickBench",
  summary: "On AWS EC2 c6a.4xlarge (32 GiB RAM, 500 GiB gp2 EBS), TreeDB finished all 43 100M-row SQL queries in 5.64 s hot and 10.49 s cold in 8.42 GiB WAL-excl disk (489.8 s durable load + 741.4 s compact); on bare-metal Ryzen 9700X it hit 3.79 s hot (43/43 faster than ClickHouse, 1.14× faster than Rayforce).",
};
export const engineOperations = [
  { href: "#document-operations", title: "Document queries", summary: documentQueriesSummary },
  { href: "#collection-inserts", title: "Embedded collections", summary: `Durable 2-index JSON inserts reach ${engineHighlights.treeJSON} docs/s in TreeDB vs. ${engineHighlights.sqliteJSON} docs/s in SQLite WAL/FULL (${engineHighlights.jsonRatio}).` },
  { href: "#raw-engine", title: "Keys and ranges", summary: rawSummary },
  { href: "#vector-quantized-codecs", title: "Vector search", summary: "500k×768D Cohere hits 28,033 QPS (0.9700 recall reranked) in a 191 MiB 4-bit score plane." },
];
export const agents = [
  {
    href: "#code-review-bench", title: "Automated PR code review", tab: "Code review", key: "code-review",
    summary: "review_context cut PR payloads 279×–6,988× vs. grep/read (28.5–35.1 KB in 52–253 ms p50) and found 14 verified bugs (0 FP) on gpt-6.2-sol (medium) vs. Codex’s 4 exact-head findings.",
  },
  {
    href: "#agent-results", title: "Coding agent localization & diagnosis", tab: "Agent tasks", key: "token-diet",
    summary: `Across 20 SWE-bench Verified issues, scoped TreeDB handoffs matched ${agentResults.swe.resultHits}/${agentResults.swe.total} vs. ${agentResults.swe.baselineHits}/${agentResults.swe.total} with grep (-27.3% tokens per match); on ORCA-Bench, active-fault diagnosis rose from 12/23 to 20/23.`,
  },
  {
    href: "#agent-suites", title: "Indexing large repositories", tab: "Indexing", key: "codegraph",
    summary: "With 4 GiB of RAM and no swap, TreeDB was the only one of five tools to index both Kubernetes and Linux.",
  },
  {
    href: "#xerj", title: "Code search", tab: "Code search", key: "xerj",
    summary: "Across 300 queries on 537 Rust files, median cold search took 2.7 ms with TreeDB and 167 ms with XERJ.",
  },
  {
    href: "#compat-adapters", title: "Search and memory APIs", tab: "APIs", key: "compat",
    summary: "On a 10,000-document bulk load, OpenSearch ingested 40,149 docs/s and TreeDB’s compatibility API ingested 32,561 docs/s.",
  },
  {
    href: "#llm-observability", title: "LLM trace lookup", tab: "Traces", key: "observability",
    summary: "Fetching one 50-span trace from 100,000 spans took a median 0.577 ms with TreeDB and 6.742 ms with ClickHouse.",
  },
];

export const findings = Object.fromEntries([...database, ...agents].map(item => [item.key, item.summary]));
