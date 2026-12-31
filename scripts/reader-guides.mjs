import { engineIntro } from "../src/data/product.mjs";
import { ablationSummary, agentResults, codeReviewRelease, codeReviewTracker, evaluationSource, example, intro, reviewSpecimen } from "../src/data/agents.mjs";
import { codeReviewLinks } from "../src/data/code-review.mjs";
import { atlasDataSize, atlasReads, atlasSearch } from "../src/data/atlas.mjs";
import { best, first, median } from "../src/data/clickbench.mjs";
import { searchBenchEvidence } from "../src/data/searchbench.mjs";
import { autoSetup, clients, lightRegistration, piExtension, releaseUrl, syncRegistry } from "../src/data/setup.ts";
import { prompts } from "../src/content/agent-examples.ts";
import { parquetZip, snapshotZip } from "../src/data/snapshot.mjs";
import { sourceRequirements } from "../src/content/docs-examples.ts";

const { indexed, noIndex, medianIngest, splitBuild, codecSpeed } = searchBenchEvidence;
const { swe } = agentResults;
const preview = "TreeDB is in Pre-Alpha Developer Preview — APIs & on-disk formats may evolve.";
const browser = `[Search “quantum group” in Frontier Math Object-Storage Search](${atlasSearch}). A Web Worker runs TreeDB in your browser. Our [sample search](https://treedb.dev/object-storage#browser-demo) fetched ${atlasReads[1].code} of ${atlasDataSize} in remote blocks. The app, module and metadata downloaded separately. [Fetch one block](https://treedb.dev/object-storage#range-example). [Follow the Go to WebAssembly build](https://treedb.dev/object-storage#wasm-build).`;

export const localDemo = "[Write and read a key in your browser](https://treedb.dev/#browser-demo). The [experimental WebAssembly example](https://treedb.dev/engine#browser) downloads a 5.9 MiB module when you run it. Use a test value. Reload the page and choose **Read saved** to check it again.";

export const databaseIntro = `# TreeDB — ${engineIntro.title}

> ${engineIntro.description}

[Try it in a browser](https://treedb.dev/#browser-demo) · [Run a server](https://treedb.dev/engine#eng-native) · [Search by text and vector](https://treedb.dev/engine#search)

${preview} [Share feedback on GitHub](https://github.com/tree-db/treedb).`;

export const databaseDemos = `${localDemo}

${browser}`;

export const clickbenchSummary = `[ClickBench on 99,997,497 events](https://treedb.dev/clickbench.md). TreeDB pure columnar (\`-engine column -omit-pk-index -profile durable -compression minlz -compact -compact-compression auto -compact-auto-profile balanced\`) at \`85fa8987\` (Go 1.26, \`CGO_ENABLED=0\`) completed all 43 queries on official AWS EC2 \`c6a.4xlarge\` hardware (32 GiB RAM, 500 GiB \`gp2\` EBS) in 8.42 GiB WAL-excluded disk post-compact (8.53 GiB post-reopen, smaller than ClickHouse's 8.83 GiB; 489.8 s durable load + 741.4 s compact = 1,231.1 s total) with 0 swaps. After \`echo 3 > /proc/sys/vm/drop_caches\` with a 12 GiB column-block cache, cold runs totaled ${first.sum.toFixed(2)} s (all 43 <= 1.133 s), best hot runs totaled ${best.sum.toFixed(2)} s (all 43 < 0.82 s), and medians totaled ${median.sum.toFixed(2)} s (geomean ${best.geometric.toFixed(3)} s unclamped / 0.059 s with 10 ms floor; 38th value ${best.lower.toFixed(3)} s; interpolated p90 ${best.interpolated.toFixed(3)} s). With a 4 GiB cache on EC2, cold sum was 13.70 s and hot sum was 8.04 s. On bare-metal AMD Ryzen 7 9700X same-host calibration, TreeDB reached 3.79 s hot and 7.20 s cold—sweeping ClickHouse 26.11.18.10 43/43 hot (9.20 s hot, 34.03 s cold, 8.83 GiB) and beating Rayforce v3.5.0 on hot total (4.32 s hot, 6.78 s cold, 19.55 GiB).`;

export const agentExample = `## ${example.title}

${example.answer}

${example.steps.map(step => `- **${step.label}** [${step.code}](${step.href}). ${step.detail}`).join("\n")}

### Live inline PR review catch (\`${reviewSpecimen.repo}\` · \`${reviewSpecimen.file}\`)

- **${reviewSpecimen.severity}:** ${reviewSpecimen.title}
- ${reviewSpecimen.body}
- **Suggestion:** ${reviewSpecimen.suggestion}
- ${reviewSpecimen.telemetry} ([Inspect live GitHub review](${reviewSpecimen.href}))

[Compare TreeDB vs. Codex and CodeRabbit](https://treedb.ai/benchmarks#code-review-bench) · [Wave 5 tracker](${codeReviewTracker})`;

export const agentPrompts = `## One local engine · five workflows

1. **In your IDE (local MCP):** Run commit-exact code search (\`ref="HEAD"\`), self-healing memory handoffs (\`memory_handoff\` / \`memory_pack\`), focused PR reviews (\`--profile=review\`, \`<8.5 KB\` schema), and OTLP trace inspection (\`search_traces\` / \`get_trace\`).
2. **Across your org (daemon):** Run \`treedb-repo-mcp daemon --config ~/.config/treedb-mcp/repos.toml --otlp-http --http 127.0.0.1:7337\` on your own host for 8-harness \`[auto_review]\` (including \`codex\` and \`pi\` with Turn-0 dossier and 2-phase follow-up verification rounds), local OTLP trace ingestion, and \`/dashboard?view=reviews\`.

${prompts.map(({ label, code }) => `### ${label}\n\n\`\`\`text\n${code}\n\`\`\``).join("\n\n")}`;

export const codeTrial = `## Tooling vs. model ablation (5 live PRs)

${ablationSummary.headline}

${ablationSummary.pareto}

Scope & caveats: ${ablationSummary.scope} ${ablationSummary.caveat}`;

export const agentInstall = `[Choose one client](https://treedb.ai/#setup) (${clients.map(c => c.label).join(", ")}) or [download v0.22.0](${releaseUrl}) for macOS or Linux.

The commands below reuse an installed CLI and configure **all detected clients**. Run them in your Git repository root. Review the [installer](https://treedb.ai/install.sh) first. Setup changes client settings and instructions. Sync indexes all registered repositories and may fetch GitHub issues, pull requests and a local model.

\`\`\`sh
${autoSetup}
\`\`\`

For Pi, \`treedb-repo-mcp setup --client pi\` configures \`~/.pi/agent/mcp.json\` (hybrid \`codemode\` + direct hot tools), skills and \`AGENTS.md\`, and \`${piExtension}\` adds auto-\`HEAD\` commit pinning, live SSE push coordination wakeups, and \`/treedb-*\` slash commands. To skip GitHub indexing and automatic model setup for a new registry, replace the registration line with \`${lightRegistration}\`. Existing registry defaults still apply. [Review setup options](https://treedb.ai/docs#install).

Look for green health and zero commit lag. Restart your client and [configure PR code review](https://treedb.ai/#how-it-works). If the client can’t find the CLI, add the install directory to its \`PATH\` or use the full path from \`command -v treedb-repo-mcp\` in its MCP settings.`;

const integrations = `- [Pack registry](https://tree-db.github.io/treedb-repo-mcp/v1/registry.json) for published indexes.
- [Agent workflows](https://treedb.ai/use-cases.md) cover automated PR review (\`[auto_review]\`), \`examples/pr-review-demo/\` and \`examples/customer-rag-demo/\`. Generate client templates with \`treedb-repo-mcp setup --emit-templates <dir>\`.
- [Memory integrations](https://treedb.ai/agents.md) include \`memory-serve --compat=server-memory\` with optional \`--auto-compact-interval\`. For Mem0 see \`--enable-mem0-api\`, \`adapters/mem0/\` and \`integrations/mem0-treedb/\`.
- [OKF v0.3 support in v0.20.0 (745a9bcc)](${codeReviewRelease}) supports \`doc_graph\` modes \`summary\`/\`citations\`/\`cited_by\`/\`path\`/\`okf\` and \`okf:*\` filters (Recall@1 \`0.9524\`, MRR@10 \`0.9762\`, TreeDB search p50 \`0.83 ms\`).`;

export function databaseGuide({ goGuide, moreGo, sourceGuide }) {
  return `${databaseIntro}

## Write and read a key

${goGuide}

## Try TreeDB in your browser

${databaseDemos}

${moreGo}

## Go examples from source

${sourceGuide} ${sourceRequirements}

### Read a snapshot over HTTP

[Download the snapshot project](https://treedb.dev${snapshotZip}) to compare cold and cached reads on localhost. [Run the project](https://treedb.dev/docs#snapshot-example) or [inspect the Go code](https://treedb.dev/object-storage#go-snapshot).

### Import Parquet files

[Download a three-row example](https://treedb.dev${parquetZip}) and [follow the Go setup](https://treedb.dev/docs#parquet-ingest). SQL file access is off by default. Enable \`WithAllowCopyFromFile(true)\` and restrict \`WithCopyFromRoots\` to a trusted folder before running \`COPY\`. The collection API uses \`IngestFilesFormatParquet\`. To publish read-only splits, use [\`objstore.BuildSplitSetFromParquet\`](https://treedb.dev/object-storage#parquet-column-split).

[Separate tests](https://treedb.dev/object-storage.md) measured the codec (${codecSpeed}), row ingest (${medianIngest}) and split builder (${splitBuild}).

## Guides

- [Database examples and local server setup](https://treedb.dev/docs.md)
- [Embedded bindings (Rust and Python)](https://treedb.dev/docs/guides/embedded-bindings.md) — DuckDB-style in-process bindings via Go \`c-shared\`, safe Rust (\`treedb-embedded\`), and Python (\`PyO3\`/\`maturin\`, \`import treedb\`); [Python JSONBench, ClickBench & OLTP benchmarks](https://treedb.dev/benchmarks#python-embedded)
- [Range scans, unique indexes, search and recovery](https://treedb.dev/engine.md)
- [Examples by workload](https://treedb.dev/use-cases.md)
- [Browser storage, WebAssembly and public indexes](https://treedb.dev/object-storage.md)
- [Distributed TreeDB: Raft consensus, two-tier VirtualLog, and Wave 3 bare-metal benchmarks](https://treedb.dev/distributed.md) — 38,780 ops/s 1-node durable Raft (+25.9% faster than bare non-Raft sync), self-hosted / cloud-hot / cloud-cold modes, and control-layer decomposition
- [Estimate S3 requests and downloads for repository search](https://treedb.dev/object-storage#landscape)
- [Read and count JSON events in Go](https://treedb.dev/analytics.md) and compare row, column and hybrid layouts
- [Workload comparisons and test conditions](https://treedb.dev/benchmarks.md)
- [Formal verification and crash durability](https://treedb.dev/verification.md) — 61 Lean 4 theorems, live Go differential oracle, 13 mandatory (+ 4 companion) mutants (-race), 29 modeled power-loss crash witnesses, and explicit trust boundary
- [Complete reference](https://treedb.dev/llms-full.txt)

## Measurements

${clickbenchSummary}

[SearchBench on S3](https://treedb.dev/object-storage.md) used one billion log records and 57 queries (hippo-20261105). The indexed run had a ${indexed.cold} cold geometric mean, downloaded ${indexed.download} and stored ${indexed.storage}. The estimate of ${indexed.cost} covers ingest, one month of storage and 1,000 cold searches. Without an index, storage fell to ${noIndex.storage} and cold time rose to ${noIndex.cold}.
`;
}

export const agentGuide = `# TreeDB for Agents

> ${intro.benefit} ${intro.platform}.

${preview} [Source and releases (v0.22.0)](https://github.com/tree-db/treedb-repo-mcp).

${agentExample}

## Connect a repository

${agentInstall}

${agentPrompts}

Check the cited lines against the same revision. For a specific commit, pass its SHA as \`ref\` to \`review_context\`, \`find_symbol\`, \`code_graph\` and \`get_file_context\`. Use \`ref="HEAD"\` for the current commit. Uncommitted edits are outside that snapshot.

- [Automated PR code review architecture, Codex & Pi setup, and forensics](https://treedb.ai/code-review.md) ([Configure Codex & Pi](https://treedb.ai/code-review#configure) · [docs/codex-code-review.md](${codeReviewLinks.codexGuide}))
- [Code review overview and prompts](https://treedb.ai/agents.md)
- [Setup, auto-review daemon and document search](https://treedb.ai/docs.md)
- [Agent evaluations](${evaluationSource}). On ${swe.total} SWE-bench issues, scoped TreeDB handoffs matched ${swe.resultHits}/${swe.total} vs. ${swe.baselineHits}/${swe.total} with grep (${swe.tokens} tokens per match).
- [Benchmarks and methodology](https://treedb.ai/benchmarks.md)
- [Full reference and tool arguments](https://treedb.ai/llms-full.txt)

${codeTrial}

## More integrations

${integrations}

Refresh registered repositories with \`${syncRegistry}\`.
`;
