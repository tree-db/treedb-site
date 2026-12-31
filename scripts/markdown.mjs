import { searchExample } from "../src/data/product.mjs";
import { readFileSync } from "node:fs";
import { benchmarkReports, jsonTimings } from "./benchmark-report.mjs";
import { layoutMarkdown } from "./markdown-table.mjs";
import { agentExample, agentGuide, agentInstall, agentPrompts, codeTrial, databaseGuide, databaseIntro, databaseDemos, localDemo } from "./reader-guides.mjs";
import {
  comparisonSource, layouts, layoutColumns, layoutRows, loadColumns, loadRows,
  matrixSource, measurements, queryColumns, queryResults,
} from "../src/content/analytics-tables.ts";
import { estimateReads, transferDefaults, transferGuide, transferHeadings } from "../src/data/transfer.ts";
import { storageReports, symbolSteps, transferIntro, transferSizes } from "../src/content/object-storage-tables.ts";
import { mirrorExample, parquetExample, packInstall, publicPacks, templates } from "../src/content/object-storage-examples.ts";
import { parquetZip, snapshotCopies, snapshotPackage, snapshotReads, snapshotRevision, snapshotRun, snapshotSetup, snapshotZip } from "../src/data/snapshot.mjs";
import { browserBuild, browserSource } from "../src/data/browser.mjs";
import { atlasBlockCommand, atlasBuild, atlasPipeline, atlasReads, atlasRequests, atlasResult, atlasRevision, atlasSearch, atlasSources } from "../src/data/atlas.mjs";
import { engineSummary } from "../src/data/engine.mjs";
import { baselines, calibration, distribution } from "../src/content/clickbench-tables.ts";
import { best as bestTimes, first, grouped, groupedPct, median, queries } from "../src/data/clickbench.mjs";
import { examples as engineExamples, engineLinks } from "../src/content/engine-examples.ts";
import { eventsOutput, eventsSteps, eventsZip, indexOutput, indexSteps, indexZip } from "../src/data/collections.mjs";
import { goApi, goPackage, goVersion } from "../src/data/go-package.ts";
import { goAdd, goKey, goOpen, goQuickstart, goResult, keyZip, rangeZip, runKeyZip, scanProgram, scanOutput } from "../src/data/go.mjs";
import { agentResults, evaluationSource, intro, reviewSpecimen } from "../src/data/agents.mjs";
import { databaseCases, agentCases, firstTask, starters } from "../src/data/use-cases.mjs";
import { eventFootprint, footprintNotes, footprints } from "../src/content/use-cases-tables.ts";
import { codeReviewCodexConfig, codeReviewConfig, codeReviewPrompt, demoCheckout, demos, traceCommand } from "../src/content/use-cases-examples.ts";
import { addRepo, dashboards, indexFolder, okfSource, serveFolder, examples as parquetExamples, parquetOutput, exampleSource, sourceRequirements } from "../src/content/docs-examples.ts";
import { servers, investigate, handoff, resume } from "../src/content/agent-examples.ts";
import { piExtension } from "../src/data/setup.ts";
import { blues as blueScale, greens as greenScale, reds as crimsonScale, papers as ivoryScale, brandGreen, oklch, collections, defaultCollection } from "../public/palette-colors.js";
import { measureHarmony, patterns } from "../public/palette.js";
import { jsonStudy } from "../src/data/jsonbench.mjs";
import { searchBenchEvidence, searchBenchMarkdown } from "../src/data/searchbench.mjs";
import { bugsCaught, leanModules, reproduceCommands, trustBoundary, verificationLinks, verificationMeta } from "../src/data/verification.mjs";
import {
  asyncCrdtRows,
  balancerResultsRows,
  coldMountRows,
  controlCompactRows,
  deploymentModes,
  distributedBlogLinks,
  distributedCommands,
  distributedLinks,
  distributedMeta,
  distributedScorecards,
  distributedTxnRows,
  distributedWalkthrough,
  haOperationsRows,
  multiProtocolRows,
  multiRegionRows,
  nvmeReclamationRows,
  pitrQueryOnlyRows,
  raftFeatures,
  scopeBoundaryRows,
  shardingMetricsRows,
  walBenchCompactRows,
} from "../src/data/distributed.mjs";
import {
  codeReviewCostTable, codeReviewHeadlineMetrics, codeReviewLinks,
  codeReviewModelsTable, codeReviewPregatherTable, codeReviewSystemsTable,
  codeReviewWalkthrough, codexInteractiveSetup, codexReviewConfig, codexVsPiTable,
  followupStagesTable, githubAppReviewConfig,
  reviewSignalsTable, scopeBoundaryTable,
} from "../src/data/code-review.mjs";

// The first option in each group is the preview default.
const lighterFirst = ([original, lighter, ...rest]) => [lighter, original, ...rest];
const studioDefault = collections[defaultCollection];
const studioBrand = brandGreen(studioDefault.green[2].split(" ")[0]);
const [darkGreen, darkBright] = studioDefault.green[3].split(" ");
const studioDarkBrand = brandGreen(darkGreen, "dark", darkBright);
const greens = [studioDefault.green, ...greenScale];
const blues = [studioDefault.blue, ...blueScale];
const reds = [studioDefault.red, ...lighterFirst(crimsonScale)];
const papers = [studioDefault.paper, collections.Sunrise.paper, ...lighterFirst(ivoryScale)];

function buildMarkdownPages() {
  const pilot = `[Agent evaluation scripts and results](${evaluationSource}). Each comparison lists grep and file reads first. The Gemini runs used \`gemini-3-flash-preview\`.

- **SWE-bench Verified (20 issues)**. The agent named a file from the reference patch in ${agentResults.swe.before} vs. ${agentResults.swe.after} with a scoped TreeDB handoff. Mean tokens per attempt rose (${agentResults.swe.meanTokens}), while tokens per file match fell (${agentResults.swe.perHit}, ${agentResults.swe.tokens}).
- **ORCA-Bench (23 incidents)**. The agent identified the active fault in ${agentResults.orca.before} vs. ${agentResults.orca.after} with the search skill.
- **Token-Diet v2 (8 multi-hop tasks, Gemini)**. ${agentResults.tokenDiet.before} vs. ${agentResults.tokenDiet.after} with the search skill.
- **Token-Diet v2 (3 valid pairs, Claude Code CLI)**. ${agentResults.claude.before} vs. ${agentResults.claude.after} with the search skill.`;

  const tryEvents = `[Try JSON in Go](https://treedb.dev/analytics#json-example) to read one event and count three. [Download the Go project](https://treedb.dev${eventsZip}).`;

  const goLinks = (example) => [
    `Go API · ${goVersion}`, ...goApi(example).map(({ name, href }) => `[${name}](${href})`),
  ].join(" · ");
  const goGuide = `[Download the Go example (.zip)](https://treedb.dev${keyZip}) for Go 1.26. It prints \`${goResult}\`. Unzip it and run these commands from the folder that contains \`treedb-key\`.

\`\`\`sh
${runKeyZip}
\`\`\`

Go downloads dependencies on the first run. The example saves \`${goResult}\` under \`${goKey}\` in \`./data\` and reads it back.

### Add TreeDB to an existing app

Run this in the folder with your \`go.mod\`. Import \`${goPackage}\` in your Go code.

\`\`\`sh
${goAdd}
\`\`\`

${goLinks("key")}

### Build the example from scratch

Start in a new, empty folder. The downloaded project already includes these files.

\`\`\`sh
${goQuickstart[0].code}
\`\`\`

Save this as \`main.go\`. The program opens \`./data\`, writes the key \`city:hnl\` and reads it back.

\`\`\`go
${goOpen}
\`\`\`

\`\`\`sh
${goQuickstart[2].code}
\`\`\`

Expected output: \`${goResult}\`.`;

  const indexMd = `${databaseIntro}

## Write and read a key

${goGuide}

## Try TreeDB in your browser

${databaseDemos}

## Count JSON events by type

${tryEvents} The example returns two posts and one like.

${jsonStudy.summary} ${jsonStudy.counts} ${jsonStudy.hashes}

[Compare all five queries on nearly a billion Bluesky events](https://treedb.dev/benchmarks#clickhouse).

## More Go examples

- [Find a customer by email](https://treedb.dev/engine#index-example) and reject duplicate addresses
- [Import Parquet logs](https://treedb.dev/docs#parquet-ingest) with SQL or a Go collection
- [Share a read-only database](https://treedb.dev/object-storage#go-snapshot) over HTTP and check the local cache

## Distributed TreeDB — Raft, 1-RTT ACID, multi-region, and S3/R2

\`treedb-distributed\` replicates, shards, and spans regions in pure Go (\`CGO_ENABLED=0\`, automated dependency denylist and import-boundary guard) over one \`${distributedMeta.raftLibrary}\` WAL quorum, serving HTTP KV, \`nativewire\`, \`pgwire\`, and \`mongo_gateway\` with TLS 1.3 mTLS, \`SafeTime\` follower reads (\`${distributedMeta.safeTimeReadOps}\`, \`${distributedMeta.safeTimeReadP99}\` p99), \`O(1)\` range splits on \`SharedDB\` (\`2,000\` ranges in \`${distributedMeta.dense2kIncRss}\` incremental RSS), two-speed auto-balancing, optional S3/R2 cold tiering (\`${distributedMeta.reclaim4gPct}\` NVMe reclaimed), 1-RTT distributed ACID (\`${distributedMeta.parallelCommitP50}\` p50 3-shard Parallel Commit = \`${distributedMeta.parallelCommitRatio}\` 1-shard at \`40 ms\` RTT, \`fsync=true\`), zero-copy \`4.00 GiB\` clones in \`${distributedMeta.zeroCopyClone4g}\` (local S3-compatible simulator \`S3Sim\`), \`REGIONAL BY ROW\` local writes in \`${distributedMeta.regionalWriteP50}\` p50 across 3 emulated regions with \`0.008–0.039 ms\` \`GLOBAL\` reads, \`2+2+1\` WAL-only witnesses, \`${distributedMeta.drCutoverRto}\` S3/R2 DR cutover, and opt-in async active-active CRDTs. Written-extent \`pwritev2(RWF_DSYNC)\` reaches **${distributedMeta.oneNodeSyncC64}** durable synced writes on 1-node NVMe (${distributedMeta.oneNodeAdvantageOverNonRaft} faster than bare non-Raft sync ${distributedMeta.bareNonRaftSyncC64} and ${distributedMeta.oneNodeControlEfficiencyVsNoop} of the synced no-op Raft control ${distributedMeta.noopRaftDiskSyncC64}). [Distributed capabilities and modes](https://treedb.dev/distributed#features) · [Scorecards and bare-metal benchmarks](https://treedb.dev/distributed#benchmarks) · [Run a local 3-node cluster](https://treedb.dev/distributed#quickstart).

## Formal verification and crash durability

TreeDB proves ${verificationMeta.exportedTheorems} protocol theorems in pure Lean 4 (\`${verificationMeta.toolchain}\`, zero \`Mathlib\`, \`0 sorry\`, \`0 admit\`, \`0\` custom axioms) and checks production Go continuously with \`treedb-lean-oracle\`, ${verificationMeta.mandatoryMutants} mandatory (+ ${verificationMeta.companionMutants} companion) adversarial mutants under \`-race\`, and ${verificationMeta.powerLossWitnesses} continuous modeled power-loss crash witnesses (${verificationMeta.bugsFound} real bugs caught and fixed). [61 Lean 4 theorems](https://treedb.dev/verification#lean-proofs) · [29 modeled crash witnesses](https://treedb.dev/verification#power-loss) · [Trust boundary](https://treedb.dev/verification#scope).

## Explore TreeDB

- [Use cases](https://treedb.dev/use-cases.md) with example workloads and commands
- [Storage engine](https://treedb.dev/engine.md) with a Go range scan and durability settings
- [Object storage](https://treedb.dev/object-storage.md) with remote reads in a browser and Go
- [Distributed TreeDB](https://treedb.dev/distributed.md) with multi-protocol Raft HA, SafeTime follower reads, O(1) SharedDB range sharding, 1-RTT distributed ACID, S3/R2 branching and cold tiering, multi-region witnesses and DR, and opt-in async active-active CRDTs
- [JSON analytics](https://treedb.dev/analytics.md) comparing reads and disk use on ten million events
- [Benchmarks](https://treedb.dev/benchmarks.md) with measurements, sources and test conditions
- [ClickBench](https://treedb.dev/clickbench.md) with SQL and timings for all 43 queries
- [Verification](https://treedb.dev/verification.md) with 61 Lean 4 theorems, live differential oracle, and 29 modeled crash witnesses
- [Documentation](https://treedb.dev/docs.md) for the Go library and local servers
`;

  const serverGuide = `## Local server commands

Install the TreeDB CLI first. Choose one integration.

${Object.values(servers).map(({ label, detail, code }) =>
  `### ${label}

${detail}

\`\`\`sh
${code}
\`\`\``).join("\n\n")}`;

  const agentsMd = `# TreeDB for Agents (\`treedb-repo-mcp\`)

> ${intro.benefit} ${intro.platform}.

${agentExample}

## Install

${agentInstall}

${agentPrompts}

${codeTrial}

${serverGuide}

## Four Core Capabilities

1. **Commit-exact code search (\`ref="HEAD"\`):** When \`ref\` matches the clean indexed base commit, queries hit TreeDB directly. When ahead on a feature branch, TreeDB computes \`git diff-tree\` and overlays \`git cat-file\` blobs in memory, proving \`drift: false\` (failing closed instead of returning stale code). Scaffold repo directives with \`treedb-repo-mcp setup --emit-templates <dir>\` (\`.cursor/rules/treedb.mdc\`, \`CLAUDE.md\`, \`AGENTS.md\`).
2. **AST call graphs, O(1) depth-3 blast radius & pure-Go HTTP API contracts (\`code_graph\`):** Persistent compressed adjacency lists across Go, C, C++, Rust, Python, TypeScript, JavaScript, and Java answer \`callers\`, \`callees\`, \`blast_radius\`, and \`call_path\` in sub-millisecond warm RPC without holding uncompressed graphs in RAM. Precomputed depth-3 reach indexes (upcoming on \`main\`) answer \`blast_radius(depth=3, summary_only=true)\` with compact impact counts in **\`9.17 us\`** (**\`19.8x\` faster** than live BFS, **\`97.6%\` smaller payload**; use full traversal without \`summary_only=true\` for caller file lists), while pure-Go (\`CGO_ENABLED=0\`) HTTP API contract detection & bridge matching links server routes and client HTTP calls across repositories — powering the vendor-neutral PR Review Bot (\`examples/pr-review-demo/\`, \`ref=<pr_sha>\` AST blast radius + \`[STALE CODE]\` drift).
3. **Local PDF & rich-document corpora, citation graphs, live Federated Pack Catalog & ES-compat HTTP (\`--dir\`, \`--profile=docs\`, \`doc_graph\`, \`--enable-es-compat\`):** Indexes local PDFs (pinned LiteParse \`lit\` + selective local GPU \`LightOnOCR-3-0.8B\`, \`~1.19 GiB\` peak VRAM auto-sleeping to \`0 MB\` after \`5m\`), pure-Go DOCX/XLSX/PPTX/HTML/EPUB with zero external deps, O(1) outline & figure/table caption anchors (\`172.8 us\` on 200-page PDFs), TreeDB-native \`doc_graph\` citation traversal (\`54.8 us/op\` \`cited_by\`), pre-built zero-clone public HTTP \`Range\` packs (\`tree-db/treedb-repo-mcp@treedb-pack-ietf-rfcs\` and \`@treedb-pack-arxiv-classics\`), the live GitHub Pages Federated Pack Catalog (\`https://tree-db.github.io/treedb-repo-mcp/v1/registry.json\`, \`treedb-repo-mcp hub\`, \`resolve --registry\`), pure-Go structured facts (\`--facts\` / \`query_facts\` over CSV/TSV/JSONL/XLSX/SQL dumps), opt-in zero-dependency Elasticsearch-compatible \`/_search\` & \`/_bulk\` (\`--enable-es-compat\`, \`--enable-es-write\`), and the Ontology-Grounded Sales RAG demo kit (\`examples/customer-rag-demo/\`: Postgres SQL + DOCX/XLSX/PDF/MD -> TreeDB tenant MCP, ${demos[0].result} [Evaluation](${demos[0].report})).
4. **Self-healing, incident-scoped agent memory (\`agent_memories\`):** Attach timeless invariants to \`linked_paths\` / \`linked_symbols\` (or PDF/doc SHA-256 anchors \`paper.pdf#p4\`) and scope task handoffs with \`namespace="incident:<id>"\` (or \`branch\`). When a linked file changes, recall emits \`stale_code_warning: true\` (\`[STALE CODE]\` / \`[STALE_DOC_DRIFT]\`) and blocks secrets before persistence. Includes drop-in \`treedb-repo-mcp memory-serve --compat=server-memory\` (all 9 \`@modelcontextprotocol/server-memory\` tools) and pure-stdlib \`integrations/mem0-treedb/\`.

## Agent Benchmarks

${pilot}
- **Mixed-Format Document Retrieval (\`benchmarks/doc-retrieval/RESULTS.md\`, 22 docs across PDF/DOCX/XLSX/PPTX/HTML/EPUB/MD/TEX):** \`20/20\` Recall@1 (\`1.0000\`, \`1.06 ms\` p50), \`4/4\` PDF page ground truth, \`3/3\` caption ground truth, \`2/2\` O(1) outline captions (\`0.80 ms\`), \`4/4\` \`doc_graph\` (\`0.26 ms\`), \`0\` local \`.log\`/\`.tca\` segments and \`0\` warm Range GETs.
- **Native Open Knowledge Format (OKF v0.3) Consumer (\`snissn/treedb-repo-mcp\` \`main@745a9bcc\`, \`#397\`, source build, unavailable in \`v0.18.1\`, 4 upstream bundles — \`acme_retail\`, \`ga4\`, \`stackoverflow\`, \`crypto_bitcoin\`, 78 \`.md\` files, 53 concepts):** \`314.89 ms\` cold sync (\`1,402,948 B\` disk), \`4,500 B\` \`--profile=docs\` \`tools/list\` (\`+11 B\` delta, zero new top-level MCP tools), \`0.39 ms\` p50 / \`0.46 ms\` p95 \`doc_graph(mode="okf")\` (4/4 conformant, \`0\` broken links), \`4/4\` 2-hop lineage (\`0.39 ms\`), and 21-query competency eval **\`Recall@1 = 0.9524\` (\`+0.4762\`), \`Recall@5 = 1.0000\` (\`+0.0952\`), \`MRR@10 = 0.9762\` (\`+0.3095\`)** vs. Raw Markdown FTS5 (TreeDB search p50 \`0.83 ms\`). Supports collision-free inline qualifiers (\`okf:type=\`, \`okf:tag=\`, \`okf:trust=\`, \`okf:status=\`, \`okf:fresh\`, \`okf:bundle=\`) and commit-overlay parity.
- **Infrastructure & laptop survival:** \`14.5x\` smaller search payloads (\`-93.1%\`), the only engine of five (vs. CodeGraph, CodeDB, XERJ, codebase-memory-mcp) to finish indexing both \`kubernetes/kubernetes\` (32k files) and \`torvalds/linux\` (97k files) inside a strict \`4 GiB\` no-swap cap, #1 smallest disk (\`331.73 MiB\`), #1 lowest peak RAM (\`1,106.8 MiB\`), and \`0.48 ms\` / \`0.40 ms\` warm symbol/callers RPC on \`snissn/gomap\`.

## Multi-Agent Coordination & Peer Overlap Handshake

Coordinate parallel coding agents with human-legible live status on \`/dashboard\` (\`Goal | Repos | Owned Paths | Non-Overlap\`):

1. Check \`agent_activity\` to inspect active peer sessions, recent turns, and path leases.
2. Confirm non-overlap and gather quick plan feedback via \`agent_message\`.
3. Acquire a scoped heartbeat \`agent_lease\` on \`owned_paths\` (with TTL staleness checks and monotonic fence tokens).
4. Broadcast structured \`register_turn\` updates (\`Goal | Repos | Owned Paths | Non-Overlap\`) visible at a glance on \`/dashboard\`.

[Agent benchmarks](https://treedb.ai/benchmarks.md) · [MCP tool reference](https://treedb.ai/llms-full.txt)
`;

  const guideLink = host => ([path, label]) => `[${label}](${new URL(path, `https://${host}/use-cases`)})`;
  const databaseLink = guideLink("treedb.dev");
  const agentLink = guideLink("treedb.ai");
  const shell = code => `\`\`\`sh\n${code}\n\`\`\``;
  const promptBlock = ({ label, code }) => `### ${label}\n\n> ${code}`;
  const extra = {
    "code-review": [
      "### Daemon auto-review configuration (`repos.toml`)",
      "```toml\n" + codeReviewConfig + "\n```",
      "### Commit-exact review prompt",
      "> " + codeReviewPrompt.split("\n").join("\n> "),
    ].join("\n\n"),
    "code-docs-mcp": promptBlock(investigate),
    "agent-memory": [handoff, resume].map(promptBlock).join("\n\n"),
    "enterprise-rag-pr-bot": [shell(demoCheckout), ...demos.map(demo =>
      `### [${demo.title}](${demo.href})\n\n${demo.detail}\n\n${shell(demo.code)}` +
      (demo.report ? `\n\n${demo.result} [Read the evaluation](${demo.report}).` : "")
    )].join("\n\n"),
    "llm-observability": shell(traceCommand) + "\n\nFor Antigravity transcripts, run `treedb-repo-mcp trace-tail` in another terminal.",
  };
  const formatMdTokens = text => text.replaceAll("<treedb-review-dossier>", "`<treedb-review-dossier>`");
  const caseGuide = (items, link) => items.map(({ id, title, summary, detail, finding, primary, links }) => [
    `## ${title}`, summary, [primary, ...links].map(link).join(" · "),
    formatMdTokens(detail), extra[id], finding,
  ].filter(Boolean).join("\n\n")).join("\n\n");

  const agentCasesMd = `# TreeDB for Agents examples

${caseGuide(agentCases, agentLink)}

${serverGuide}

## Memory and disk use

| Workload | Dataset and measure | TreeDB | Comparison | Compared with |
| --- | --- | ---: | ---: | --- |
${footprints.map(([label, scope, tree, other, system, path]) =>
  `| ${label} | ${scope} | ${tree} | ${other} | ${agentLink([path, system])} |`
).join("\n")}

${footprintNotes.scope}

- ${footprintNotes.load}
- ${footprintNotes.compaction}

[Full adapter results](https://treedb.ai/benchmarks#compat-adapters)
`;

  const useCasesMd = `# TreeDB database examples

${firstTask}

${starters.map(databaseLink).join(" · ")}

${caseGuide(databaseCases, databaseLink)}

## Compare JSON queries on nearly a billion events

${jsonStudy.summary} [See the Bluesky workload](https://treedb.dev/benchmarks#json-analytics-1000m)

${jsonStudy.counts} ${jsonStudy.hashes}

${jsonStudy.modes} ${jsonStudy.timing}

${jsonTimings("postLoad")}

${jsonStudy.tradeoff}

${eventFootprint}
`;

  const engineMd = `# Inside TreeDB’s B+Tree

TreeDB keeps keys in byte order. A lookup returns one value. An iterator reads keys in order from an inclusive start up to an exclusive end.

## Write and read a key

${goGuide}

## Read a range

[Download the range scan](https://treedb.dev${rangeZip}) and run \`go run .\` from the extracted \`treedb-range\` directory. The three cities stay in \`./data\`.

${goLinks("range")}

Alternatively, replace \`main.go\` in the example above and run \`go run .\` again. This writes three airport codes and reads from \`city:hnl\` up to, but excluding, \`city:ogg\`. Change the upper bound to \`nil\` to include Kahului.

\`\`\`go
${scanProgram}
\`\`\`

Expected output in a fresh database

\`\`\`text
${scanOutput}
\`\`\`

Consume the iterator’s key and value before advancing. Use \`KeyCopy\` or \`ValueCopy\` if you need to keep the bytes.

## Find a customer by email

[Download the Go 1.26 example](https://treedb.dev${indexZip}), unzip it and run \`go run .\` in \`treedb-index\`. Each run creates a temporary database and removes it on exit.

The unique index maps \`ada@example.com\` to \`u1\`. \`FindByIndex\` returns at most one ID for that address. Pass the ID to \`Get\` to read Ada’s JSON profile. TreeDB rejects a second account with the same email.

${goLinks("index")}

To build from scratch, start in an empty directory.

\`\`\`sh
${indexSteps[0].code}
\`\`\`

Save this as \`main.go\`.

\`\`\`go
${indexSteps[1].code}
\`\`\`

\`\`\`sh
${indexSteps[2].code}
\`\`\`

Expected output

\`\`\`text
${indexOutput}
\`\`\`

Change only the \`email :=\` line to look up \`grace@example.com\`. You’ll see Grace’s customer ID, \`u2\`. An unknown address prints \`No customer found\`. [Compare insert rates as you add indexes](https://treedb.dev/benchmarks#core-engine).

## ${searchExample.title}

${searchExample.text}

${searchExample.hybrid} [SearchHybrid guide](${engineLinks.hybrid}) · [Vector benchmarks](https://treedb.dev/benchmarks#vector-quantized-codecs).

## Run TreeDB in your browser

${localDemo}

[Go source at fc572a5](${browserSource}) · [Build steps and checksums](${browserBuild})

The worker writes the key to a TreeDB database in the browser’s origin private file system (OPFS), closes it and checks the value after reopening. A write replaces the previous value in this browser profile. **Clear** removes the example database. Browsers can evict site data. Only one tab can use the database at a time. Some private windows block file access. If storage is unavailable, try a window with site storage enabled or [run the Go quickstart](https://treedb.dev/#quickstart).

The [Atlas reader](https://treedb.dev/object-storage#wasm-build) uses a separate read-only build for remote data.

## How an update reaches the tree

1. With the durable profile, TreeDB records the change in a recovery log and buffers it in memory.
2. TreeDB groups writes and creates new pages for the affected paths. It can compress leaf pages and keep large values in a separate value log.
3. TreeDB publishes a new root. Readers holding older snapshots can finish using the previous pages.

[Architecture](${engineLinks.architecture}) · [Collection examples](${engineLinks.collections}) · [Text and vector search](${engineLinks.hybrid}) · [Crash-recovery verification](https://treedb.dev/verification#power-loss)

## Formal verification and crash durability

TreeDB checks production Go recovery, COW accepted-prefix frontiers, CRC-32 shifting, route-cache swizzling, and modeled crash cuts continuously against ${verificationMeta.exportedTheorems} pure Lean 4 theorems (\`${verificationMeta.toolchain}\`, \`0 sorry\`, \`0 admit\`, \`0\` custom axioms), ${verificationMeta.mandatoryMutants} mandatory (+ ${verificationMeta.companionMutants} companion) adversarial mutants (\`-race\`), and ${verificationMeta.powerLossWitnesses} continuous modeled power-loss witnesses. Modeled crash cuts test persistence ordering without claiming bare-metal AC power pulls. [Full verification report](https://treedb.dev/verification.md) · [Trust boundary](https://treedb.dev/verification#scope).

## Local servers · Two-step migration

Start drop-in with the MongoDB adapter for immediate throughput and latency gains without changing application code, then graduate latency-critical paths to the TreeDB native server (or embed TreeDB directly in Go) for the largest lift. For both servers, run the command from the root of [this source checkout](${engineLinks.source}). [Compare MongoDB, Mongo Adapter and TreeDB Native](https://treedb.dev/benchmarks#core-engine).

### Step 1 · MongoDB adapter (zero code changes)

The gateway speaks a [tested subset of MongoDB](${engineLinks.gateway}). Connect a compatible driver to \`mongodb://127.0.0.1:27130/?directConnection=true\`.

\`\`\`sh
${engineExamples[1].code}
\`\`\`

### Step 2 · Native TCP (largest lift)

Use the [TreeDB native protocol](${engineLinks.native}) on \`127.0.0.1:17130\` (Go native client available today; multi-language SDKs on the roadmap).

\`\`\`sh
${engineExamples[2].code}
\`\`\`

### Embedded Rust (\`treedb-embedded\`)

In-process Rust bindings over \`cabi/\` (directory storage, Pre-Alpha). [Read the embedded bindings guide](https://treedb.dev/docs/guides/embedded-bindings).

\`\`\`rust
${engineExamples[3].code}
\`\`\`

### Embedded Python (\`treedb-embedded\`)

DuckDB-style embedded Python bindings (\`import treedb\`, directory storage; use \`spawn\` instead of \`os.fork()\`). For networked server access, use [\`treedb-client\`](https://github.com/tree-db/treedb-integrations/tree/main/python/treedb_client).

\`\`\`python
${engineExamples[4].code}
\`\`\`

## Indexed inserts

${engineSummary}

## Vector search
- **vs. Milvus & Qdrant:** 10,853 QPS / 4.87 ms p95 on 100k x 128d (4.8x Milvus QPS at higher recall); 2,522 QPS @ 97.50% recall on 500k x 768d (+14.8% 6c / +19.1% 1c vs. Qdrant 1.19 gRPC).

Full tables & caveats: https://treedb.dev/benchmarks.md
`;

  const estimate = estimateReads(transferDefaults.queries, transferDefaults.cached);
  const objectStorageMd = `# Object storage in the browser and Go

> Keep the index on your machine and fetch data blocks from S3, R2, Latitude.sh or GitHub Releases over HTTP. The client runs queries locally. Storage, requests and data transfer may incur provider charges.

## Search in your browser

[Search “quantum group” in Frontier Math Atlas](${atlasSearch}). The browser runs the query in WebAssembly. Select **Inspect** to see which blocks are cached, then reload to compare **Network Downloaded**.

**${atlasResult}**

${atlasReads.map(step => `- **${step.label} · ${step.code}** — ${step.detail}`).join("\n")}

Recorded in Chrome on [Atlas ${atlasRevision.slice(0, 7)}](${atlasSources.measurement}). ${atlasRequests} Search and repeat count only segment bytes. App files, the module and metadata travel separately. A broad query or an empty cache can require more data.

## Read part of a file

[Fetch one 128 KiB block](https://treedb.dev/object-storage#range-example) or inspect the headers with \`curl\` and \`jq\`. The [manifest](${atlasSources.manifest}) lists each segment’s byte length, SHA-256 digest and immutable content-addressed \`object_key\`.

\`\`\`sh
${atlasBlockCommand}
\`\`\`

Look for \`206\` and \`Content-Range\`. The number after the slash is the full file size in bytes. A host that ignores the range may return \`200\` and the entire file. The browser example stops that download.

## From Go to WebAssembly

${atlasPipeline.map(step => `- [${step.code}](${step.href}) — ${step.detail}`).join("\n")}

From the root of a fresh [Atlas checkout](${atlasSources.checkout}) with Go 1.26, compile the read-only module and copy its matching runtime.

\`\`\`sh
${atlasBuild}
\`\`\`

The [workflow](${atlasSources.build}) serves the web directory with the index under /release/v1/. The [manifest](${atlasSources.manifest}) names the metadata and segments. On a fresh search, filter for .log in the Network panel. Hosts ignoring Range can send an entire segment. Full-pack mode downloads the archive.

## Read a snapshot over HTTP in Go

[Download the snapshot example](https://treedb.dev${snapshotZip}). It publishes a record, mirrors the snapshot to a second folder and serves the copy on localhost. No cloud account or credentials are needed.

Use Go 1.26, a recent Git and a POSIX shell. This example uses \`treedb.dev/objstore\` from [source at ${snapshotRevision.slice(0, 7)}](${snapshotPackage}) (\`v0.1.1\`). Unzip the project, review \`checkout.sh\` and \`main.go\`, and run these commands in \`treedb-snapshot\`. The first run downloads the source and dependencies.

\`\`\`sh
${snapshotSetup}
\`\`\`

Both reads return Honolulu for \`city:hnl\`. The data block counts exclude manifest and metadata requests.

${[...snapshotCopies, ...snapshotReads].map(step => `- **${step.label}** · ${step.code}. ${step.detail}`).join("\n")}

To repeat the demo, run only \`${snapshotRun}\`. Each run removes its temporary files on exit. Delete the extracted project to remove the checkout.

## Keep writes local and share read-only snapshots

Keep a database [on local disk](https://treedb.dev/engine) for frequent writes. Share a published snapshot for read-only access. A hybrid database keeps new writes local while reading older data from remote segments.

In the [streaming example](https://github.com/snissn/gomap/tree/954e12ca/examples/streaming_lakehouse), \`AllowHybridRemoteReadWrite\` lets the database accept writes alongside immutable remote data. The separate \`AllowRemoteRehydration\` option lets you restore a local copy.

### Mirror a snapshot from S3 Express One Zone to S3 Standard

Use two test buckets in the same region. The directory bucket needs a published \`cities/manifest.json\`. Use a destination bucket with [no dots in its name](https://docs.aws.amazon.com/AmazonS3/latest/userguide/VirtualHosting.html) and a dedicated \`cities/\` prefix. The function updates the destination manifest after all referenced objects are in place.

Set the AWS environment variables below, including the session token for temporary credentials. Allow [read-only sessions](https://docs.aws.amazon.com/AmazonS3/latest/API/API_CreateSession.html) on the source. Allow reads and writes on the destination, plus [\`s3:ListBucket\`](https://docs.aws.amazon.com/AmazonS3/latest/API/API_HeadObject.html) so S3 returns a 404 for missing objects. Storage and request charges may apply.

Import \`context\`, \`net/http\`, \`os\` and [\`github.com/snissn/gomap/TreeDB/objstore\`](${snapshotPackage}) using the same revision as the localhost example.

\`\`\`go
${mirrorExample}
\`\`\`

Call the function again after publishing an update. Check the error before using \`ObjectsCopied\` and \`ObjectsSkipped\`. With verification on, TreeDB reads existing objects of the expected size and checks their SHA-256 hashes before skipping them. The counts exclude manifest writes.

## Fetch only the blocks a query needs

${transferIntro}

${transferSizes.map(([value, label]) => `- **${label}** · ${value}`).join("\n")}

## ${transferGuide.title}

${transferGuide.intro}

**${estimate.summary}** · [Change the query count or cache rate](https://treedb.dev/object-storage#landscape)

${layoutMarkdown(transferHeadings, estimate.rows)}

${transferGuide.method}

${transferGuide.exclusions}

[See measured S3 reads](https://treedb.dev/object-storage#live-aws-s3) · ${transferGuide.sources.map(([label, href]) => `[${label}](${href})`).join(" · ")}

${storageReports.map(report => [
  `## ${report.title}`,
  report.intro,
  ...(report.id === "http-range" ? [symbolSteps.map(step => `- **${step.label}** · ${step.code}. ${step.detail}`).join("\n")] : []),
  ...report.sections.flatMap(({ title, detail, results, notes = [], sources = [] }) => [
    `### ${title}`, detail,
    layoutMarkdown(results.headings, results.rows),
    ...notes,
    ...sources.map(([label, href]) => `[${label}](${href})`),
  ]),
].join("\n\n")).join("\n\n")}

## Build a read-only index from Parquet logs

To import records into a writable table, start with the [three-row Parquet example](https://treedb.dev/docs#parquet-ingest). To publish an index for other readers, use [TreeDB/objstore](${snapshotPackage}) and \`context\`.

Use matching OpenTelemetry files under \`data/\`. This example expects \`Timestamp\` in nanoseconds, strings for \`ServiceName\` and \`Body\`, and string maps for \`LogAttributes\` and \`ResourceAttributes\`. Pass a writable backend with a dedicated \`otel_logs/\` prefix. You can start with a local folder and \`objstore.NewFSBackend\`.

\`\`\`go
${parquetExample}
\`\`\`

Check the error before comparing \`manifest.TotalRows\` with the input count. The builder targets 64 splits. Small inputs can produce fewer. Open \`otel_logs/splitset.json\` to see the time range, services and files in each split.

- \`cols.tcs\` holds the main columns. Each split groups records by minute, then service, then timestamp.
- \`extra.tcs\` keeps the two attribute maps separate so readers can skip them.
- \`text_v3.tca\` indexes words in the message body.

Local durable import reached **${searchBenchEvidence.medianIngest}** on 100,000 rows. The ColumnSplit (T3CS) builder reached **${searchBenchEvidence.splitBuild}** on a separate 100,000-row, 16-column log sample with a text index. **${searchBenchEvidence.codecSpeed}** measures only \`EncodeAutoBlock\` with \`AutoCodecSpeed\`. ColumnSplit can count repeated values with \`GroupByCountRLE\`.

${searchBenchMarkdown("object-storage")}
`;

  const analyticsMd = `# JSON analytics in TreeDB

## Read and count three JSON events

[Download the Go 1.26 project](https://treedb.dev${eventsZip}), unzip it and run \`go run .\` in \`treedb-events\`. It creates and removes a temporary database on each run. No dataset is required.

This hybrid collection keeps the documents and prepares a column for \`data.commit.collection\` on write. The program reads event \`a\` by ID, groups the events by scanning the column, requests stored counts and checks the answers agree. Command WAL is required for column writes.

${goLinks("events")}

To build it from scratch, run these commands in an empty directory.

\`\`\`sh
${eventsSteps[0].code}
\`\`\`

Save this as \`main.go\`.

\`\`\`go
${eventsSteps[1].code}
\`\`\`

\`\`\`sh
${eventsSteps[2].code}
\`\`\`

Expected output

\`\`\`text
${eventsOutput}
\`\`\`

The second query reads summaries and scans zero event rows. Change \`"like"\` to \`"post"\` and run it again to see all three posts.

## Storage layouts

Choose a storage layout per collection in your Go application.

${layouts.map(({name, usage, detail}) => `- **${name}** — ${usage}. ${detail}`).join("\n")}

## Lookup, aggregation and disk use

${measurements.workload} Times for a single lookup use µs or ms as indicated.

${layoutMarkdown(layoutColumns, layoutRows)}

## Aggregate metadata

Hybrid Auto can combine stored counts to group events by collection. Distinct authors can appear in multiple groups, so adding distinct counts could count one author twice. Compare Auto and scan on both queries below.

## Six analytical queries in milliseconds

${measurements.modes} ${measurements.conditions} ${measurements.comparison}

${layoutMarkdown(queryColumns, queryResults)}

## Load times

${measurements.timing}

${layoutMarkdown(loadColumns, loadRows)}

[TreeDB run and result checks](${matrixSource}) · [Original layout and ClickHouse tables](${comparisonSource}) · [Separate billion-event run](https://treedb.dev/benchmarks#json-analytics-1000m)
`;

  const { benchmarksMd: baseBenchmarksMd, agentBenchmarksMd } = benchmarkReports(pilot);
  const distributedBenchSummaryMd = `### Distributed OLTP, Multi-Region WAN, and Raft summary

Audited on bare-metal Linux NVMe (\`AMD Ryzen 7 9700X\`, \`8 cores / 16 threads\`, \`29 GiB\` RAM, \`Samsung SSD 990 EVO 2 TB\` NVMe, plus 3-node LAN NVMe; \`go1.26.0\`, \`CGO_ENABLED=0\`):

- **Single-node & 3-node Raft HA (\`fsync=true\`):** \`${distributedMeta.oneNodeSyncC64}\` 1-node durable Raft (\`c=64\`, \`${distributedMeta.oneNodeAdvantageOverNonRaft}\` vs. bare non-Raft sync \`${distributedMeta.bareNonRaftSyncC64}\`, \`${distributedMeta.oneNodeControlEfficiencyVsNoop}\` of synced no-op Raft control); \`${distributedMeta.safeTimeReadOps}\` 3-node \`SafeTime\` follower reads (\`${distributedMeta.safeTimeReadP99}\` p99, \`0\` leader \`ReadIndex\` RPCs).
- **1-RTT Distributed ACID (\`SSI\` / \`SI\`) & Zero-Copy Branching:** \`${distributedMeta.parallelCommitP50}\` p50 3-shard 1-RTT Parallel Commit (\`${distributedMeta.parallelCommitRatio}\` 1-shard at \`40.0 ms\` synthetic RTT, \`fsync=true\`, vs. \`85.36 ms\` 2-RTT 2PC); \`${distributedMeta.flashSaleOps}\` (\`100,000\` contended \`qty=1\` txns, \`fsync=false\`) and \`1,575.8 ops/s\` (\`10,000\` txns, \`fsync=true\`, up \`+219.1%\` from \`493.9 ops/s\`) with \`0\` double-sells and \`0\` Jepsen \`Elle\` anomalies; \`${distributedMeta.zeroCopyClone4g}\` zero-copy \`4.00 GiB\` clone (\`0 B\` data copied) and \`-13.98%\` OS-isolated \`-role=query-only\` OLAP p99 delta on local S3-compatible simulator (\`S3Sim\`).
- **Multi-Region Emulated WAN (\`80 / 150 / 170 ms\` RTT, \`fsync=true\`):** \`${distributedMeta.regionalWriteP50}\` p50 \`REGIONAL BY ROW\` local writes across 3 regions (\`0\` WAN hops); \`0.008–0.039 ms\` p99 \`GLOBAL\` learner reads (\`1.13M–2.02M ops/s\`); \`2+2+1\` WAL-only witness (\`89.0%\` disk savings, \`0\` \`Elle\` anomalies); \`30.2×\` lower WAN control jitter under \`256 MiB\` snapshot flood; \`${distributedMeta.drCutoverRto}\` 64-range S3/R2 DR cutover (\`RPO = 0\` at \`T_safe\`, local \`S3Sim\`).
- **Opt-In Eventual CRDTs (\`ASYNC ACTIVE_ACTIVE\`, non-ACID AP):** \`0.043–0.067 ms\` (\`fsync=false\`) and \`3.314–3.445 ms\` (\`fsync=true\`, 3 regions sharing 1 NVMe) local p99 vs. \`154–158 ms\` 3-region \`SSI\`; \`${distributedMeta.crdtMergeRelaxed}\` (\`fsync=false\`) and \`${distributedMeta.crdtMergeDurable}\` (\`fsync=true\`) merged mutations/s; \`1,000/1,000\` split-brain convergence and \`96.84%\` sparse Merkle bandwidth savings.

[Inspect all seven distributed scorecards, controls, and caveats](https://treedb.dev/distributed#benchmarks)`;
  const firstBenchHeading = baseBenchmarksMd.indexOf("\n## ");
  const benchmarksMd = firstBenchHeading >= 0
    ? `${baseBenchmarksMd.slice(0, firstBenchHeading)}\n\n${distributedBenchSummaryMd}${baseBenchmarksMd.slice(firstBenchHeading)}`
    : `${baseBenchmarksMd}\n\n${distributedBenchSummaryMd}\n`;

  const clickbenchMd = `# ClickBench 43/43 (100%) — TreeDB on 100M rows

TreeDB's pure-Go (\`CGO_ENABLED=0\`) \`database/sql\` driver completed all 43 queries on 99,997,497 web events (105 columns) on official ClickBench AWS EC2 \`c6a.4xlarge\` hardware (32 GiB RAM, 500 GiB \`gp2\` EBS) in **8.42 GiB** on disk (8.53 GiB post-reopen, excluding the write-ahead log—smaller than ClickHouse's 8.83 GiB), finishing in **${bestTimes.sum.toFixed(2)} s hot** and **${first.sum.toFixed(2)} s cold** after a real Linux OS page-cache drop (\`echo 3 > /proc/sys/vm/drop_caches\`) with 0 swaps.

## Where the time went

- Q00 answers from stored column metadata in ${queries[0].best.toFixed(3)} s. On hot runs (12 GiB column-block cache on EC2 \`c6a.4xlarge\`), all ${queries.filter(q => q.best < 1).length} of 43 queries finished in under one second (max: Q18 at ${queries[18].best.toFixed(3)} s). On cold \`gp2\` EBS runs after \`drop_caches\`, every query finished in <= 1.133 s (Q01 cold: ${queries[1].first.toFixed(3)} s via section-scoped demand-paged reads).
- Q18 groups by user, minute and search phrase and Q32 groups nearly 100 million distinct pairs of watch IDs and IP addresses.
- Together, Q18 and Q32 took ${grouped.toFixed(2)} s, or ${groupedPct} of the ${bestTimes.sum.toFixed(2)} s sum of hot times.
- On same-host bare-metal AMD Ryzen 7 9700X calibration, TreeDB reached **3.79 s hot** and **7.20 s cold**—sweeping ClickHouse 26.11.18.10 **43 of 43 hot queries** (2.43× faster hot vs. 9.20 s; 4.73× faster cold vs. 34.03 s) and outpacing Rayforce v3.5.0 on hot total (3.79 s vs. 4.32 s) in 2.14× less disk (9.13 GiB vs. 19.55 GiB). Under \`AutoCodecBalanced\`, TreeDB compacted the 100M dataset to **8.47 GiB** (smaller than ClickHouse's 8.83 GiB).

## All 43 queries

Each query ran three times back to back with a 12 GiB column-block cache on EC2 \`c6a.4xlarge\` following \`echo 3 > /proc/sys/vm/drop_caches\`. Query IDs link to SQL in the canonical \`tree-db/treedb-bench\` harness.

| SQL | Query | Best | Median | First run | Plan | Rows |
| --- | --- | ---: | ---: | ---: | --- | ---: |
${queries.map(q => `| [${q.id}](${q.href}) | ${q.label} | ${q.best.toFixed(3)} s | ${q.median.toFixed(3)} s | ${q.first.toFixed(3)} s | \`${q.plan}\` | ${q.rows} |`).join("\n")}

## Timings and test conditions

All 43 / 43 (100%) completed without errors, timeouts, or swaps. The cold first attempts totaled ${first.sum.toFixed(2)} s, best hot runs totaled ${bestTimes.sum.toFixed(2)} s, and medians totaled ${median.sum.toFixed(2)} s. For each column we sorted the 43 times independently. The interpolated 90th percentile lies 80% of the way from the 38th to the 39th time.

${layoutMarkdown(distribution.columns.map(c => c.content ?? c), distribution.rows)}

### EC2 c6a.4xlarge & same-host calibration

${layoutMarkdown(calibration.columns.map(c => c.content ?? c), calibration.rows)}

- **Build** — [Canonical Go harness](https://github.com/tree-db/treedb-bench/tree/main/cmd/clickbench_treedb) against [\`tree-db/treedb@85fa8987\`](https://github.com/tree-db/treedb/commit/85fa8987d9748fb3538aa668c2e28ba113d92217), Go 1.26.0, \`CGO_ENABLED=0\`, \`treedb.dev/sql\` and \`treedb.dev/query\` (plus standalone \`avo\`-generated AVX2 kernels with runtime CPUID dispatch and pure-Go fallbacks). Pure columnar storage (\`-engine column -omit-pk-index -profile durable -compression minlz -compact -compact-compression auto -compact-auto-profile balanced -tries 3\`) ordered by \`(CounterID, EventDate, UserID)\`, verified with both 4 GiB and 12 GiB column-block caches. [ClickBench tracker #34](https://github.com/tree-db/treedb/issues/34).
- **Hardware** — Official ClickBench AWS EC2 \`c6a.4xlarge\` (16 vCPU AMD EPYC 7R13, 32 GiB RAM / 30 GiB usable, 0 swap, 500 GiB \`gp2\` EBS, Ubuntu 24.04 LTS); same-host bare-metal calibration on AMD Ryzen 7 9700X (8c/16t), 29 GiB RAM, Samsung 990 EVO 2 TB NVMe SSD.
- **Storage, load and compaction** — 8.42 GiB WAL-excluded disk post-compact (9,043,500,344 bytes; 8.53 GiB post-reopen, 9,161,470,444 bytes) on EC2 \`c6a.4xlarge\` under Wave 18 \`AutoCodecBalanced\` across all 105 columns in compressed per-column dictionary and value parts (\`TypedStorageOwnerColumnPart\`). Parallel single-file durable bulk load from \`hits.tsv\` took 8.16 minutes (489.8 s), and global sort-merged compaction (1,189 → 222 parts) took 12.36 minutes (741.4 s), totaling 1,231.1 s with 0 swaps.
- **Execution** — Q00, Q02, Q03, Q06 and Q29 answer from stored part-header aggregates in 1–4 ms. Section-scoped demand-paged reads and layout-contract CRC avoid touching unread columns on cold \`gp2\` EBS (Q01 cold: ${queries[1].first.toFixed(3)} s). Q23 selects the ten earliest matching rows on two columns before fetching all 105 columns via 2-phase \`late_materialized_topn\` (${queries[23].best.toFixed(3)} s).

## Separate row-store runs

The 1M and 100k runs changed hardware, storage layout and durability. They can't isolate the effect of dataset size. The AMD Ryzen 7 9700X with 29 GiB RAM ran \`e2d6fe66b\` with Go 1.26.0, \`CGO_ENABLED=0\`, \`ProfileFast\`, \`DocumentFormatTemplateV1\` and a 1 GiB memory setting. Each query ran three times. Individual readings round to 0.01 ms.

${layoutMarkdown(baselines.columns.map(c => c.content ?? c), baselines.rows)}

${layoutMarkdown(["Query", "1M best", "1M median", "100k best", "100k median"], queries.map(q => [q.id, ...[q.best1m, q.med1m, q.best100k, q.med100k].map(time => time.toFixed(2) + " ms")]))}

[Compare storage layouts](https://treedb.dev/analytics) · [Try TreeDB in Go](https://treedb.dev/docs)
`;

  const moreGo = `## More Go examples

These projects use the same ${goVersion} release as the key example. Unzip a project and run \`go run .\` in its folder with Go 1.26.

- [Scan a range of city keys](https://treedb.dev/engine#range-scan) ([treedb-range.zip](https://treedb.dev${rangeZip})). From \`city:hnl\` up to but excluding \`city:ogg\`, the iterator returns Honolulu and Lihue. All three cities stay in \`./data\`.
- [Find a customer by email](https://treedb.dev/engine#index-example) ([treedb-index.zip](https://treedb.dev${indexZip})). Read Ada’s profile and see a unique index reject a duplicate email.
- [Query JSON](https://treedb.dev/analytics#json-example) ([treedb-events.zip](https://treedb.dev${eventsZip})). Read “Aloha” by ID and count two posts and one like. The program removes its temporary database on exit.`;

  const sourceGuide = `Snapshot reads and Parquet imports use APIs added after ${goVersion}. Run the included script once per project to fetch [TreeDB at ${snapshotRevision.slice(0, 7)}](${exampleSource}).`;

  const docsMd = `# TreeDB documentation

## Write a key and read it back

${goGuide}

Start with \`ProfileCommandWALDurable\` for recovery. \`ProfileCommandWALRelaxed\` can lose recent writes in a crash. Reserve \`ProfileNoWALFast\` for data you can rebuild. [Compare the profiles](https://treedb.dev/benchmarks#core-engine) · [How recovery and crash cuts are verified](https://treedb.dev/verification).

${moreGo}

## Go examples from source

${sourceGuide}

### Read a snapshot over HTTP

[Download the snapshot project](https://treedb.dev${snapshotZip}) to serve a copy of a database on localhost. Read \`${goKey}\` twice to see the disk cache at work. No cloud account needed. [See the Go code](https://treedb.dev/object-storage#go-snapshot).

${sourceRequirements} Unzip the project and review \`checkout.sh\` and \`main.go\` in \`treedb-snapshot\`. Run these commands there.

\`\`\`sh
${snapshotSetup}
\`\`\`

Both reads return ${goResult}. These counts cover data blocks only.

${snapshotReads.map(step => `- **${step.label}** · ${step.code}. ${step.detail}`).join("\n")}

To repeat the example, run only \`${snapshotRun}\`.

### Import Parquet files

[Download the Parquet project](https://treedb.dev${parquetZip}) to generate three log records and load them into two tables and a Go collection. The second table leaves out the message body. The program removes the temporary files on exit.

${sourceRequirements} Unzip the project and review \`checkout.sh\` and \`main.go\` in \`treedb-parquet\`. Run these commands there.

\`\`\`sh
${snapshotSetup}
\`\`\`

Expected output

\`\`\`text
${parquetOutput}
\`\`\`

Repeat with \`${snapshotRun}\`. To use your own files, first configure SQL file access. It's off by default. Limit the connector to a trusted input directory using the SQL setup below. Relative paths resolve from the database process's working directory.
${parquetExamples.map(({label, detail, language, code}) => `
#### ${label}

${detail}

\`\`\`${language}
${code}
\`\`\``).join("\n")}

Separate tests measured ${searchBenchEvidence.medianIngest} on row storage, ${searchBenchEvidence.splitBuild} with the ColumnSplit (T3CS) builder and ${searchBenchEvidence.codecSpeed} with the codec alone. [Workloads and sizes](https://treedb.dev/object-storage#parquet-column-split).

## Run TreeDB in the browser

${localDemo} The database stays in this browser profile until you clear it or the browser removes it.

[Search for “quantum group” in Frontier Math Atlas](${atlasSearch}). The read-only app fetches blocks from [object storage](https://treedb.dev/object-storage#browser-demo) and caches them in your browser. [Compile the Atlas reader from Go to WebAssembly](https://treedb.dev/object-storage#wasm-build).

## Connect to a local server

Try [native TCP](https://treedb.dev/engine#eng-native) or the [MongoDB gateway](https://treedb.dev/engine#eng-mongo). The gateway implements a [subset of the MongoDB protocol](${engineLinks.gateway}). Both examples listen on localhost.

[Full-text and vector search](https://treedb.dev/engine#search) · [Examples by workload](https://treedb.dev/use-cases.md) · [Verification and durability](https://treedb.dev/verification.md)
`;

  const agentDocsMd = `# TreeDB for Agents MCP documentation

## Index a Git repository

${agentInstall}

With the CLI installed, preview changes with \`treedb-repo-mcp setup --dry-run\`. To generate project instructions, run \`treedb-repo-mcp setup --emit-templates "$(pwd)"\` and review the files.

## Add another repository

Run in the second checkout. This skips GitHub indexing for this project. Sync updates all registered repositories.

\`\`\`sh
${addRepo}
\`\`\`

## Open a local dashboard

Pick one command. Check any existing daemon's HTTP settings before starting another instance. Press Ctrl+C to stop.
${dashboards.map(d => `
### ${d.label}

\`\`\`sh
${d.code}
\`\`\`

Open \`${d.url}\`.`).join("\n")}

## Search a specific commit

Use \`ref="HEAD"\` with \`search_code\`, \`find_symbol\` or \`code_graph\` for committed files. Pin a full SHA to repeat the search.

> ${investigate.code}

## Hand work to another session

Use \`memory_retain\` for lasting decisions and \`memory_handoff\` for work in progress. Use \`memory_pack\` to recall notes and check linked files for changes.

Save the note in the first chat.

> ${handoff.code}

In a new chat, send the same report and issue ID on the same repository and branch.

> ${resume.code}

[Inspect code review benchmarks](https://treedb.ai/benchmarks#code-review-bench).

## Connect the Pi extension

Requires \`treedb-repo-mcp v0.22.0\` or later ([install or upgrade](https://treedb.ai/docs#install)). Run \`treedb-repo-mcp setup --client pi\` (add \`--url http://127.0.0.1:7337/mcp\` for a shared daemon) to wire \`~/.pi/agent/mcp.json\`, bundled skills, and \`~/.pi/agent/AGENTS.md\`. Install the companion extension for automatic \`HEAD\` commit pinning, live SSE push wakeups, first-turn \`memory_pack\`, and \`/treedb-stats\`, \`/treedb-status\`, \`/treedb-inbox\`, and \`/treedb-peers\`. After installing the extension, run \`/reload\` in Pi or restart Pi, then run \`/treedb-stats\`. [Full Pi setup](https://treedb.ai/#agents-pi).

\`\`\`sh
${piExtension}
\`\`\`

## Open Knowledge Format (OKF v0.3) and Markdown folders

Replace the folder path and keep the index outside it. In a terminal run

\`\`\`sh
${indexFolder}
\`\`\`

Set your MCP client to launch this command using absolute paths for both directories.

\`\`\`sh
${serveFolder}
\`\`\`

CLI v0.20.0 ships plain Markdown search, [Open Knowledge Format (OKF v0.3)](${okfSource}) \`doc_graph(mode="okf")\` and filters like \`okf:type=Metric okf:fresh revenue\`. Include deprecated concepts with \`okf:status=any\`. Also available are \`okf:tag=\`, \`okf:trust=\` and \`okf:bundle=.\` for the root. [Four-bundle evaluation](https://treedb.ai/benchmarks#okf-benchmarks) with a 4,500 B tool schema.

## Search a public index

Run these commands in a terminal on macOS or Linux. Both indexes are public. You can skip the first step if you already have the CLI.

\`\`\`sh
${packInstall}
\`\`\`

${publicPacks.map(pack => `### ${pack.label}

\`\`\`sh
${pack.code}
\`\`\`

Look for [${pack.result}](${pack.href}) in the top hit.`).join("\n\n")}

## Templates for your own pack

Replace each example URL with the directory of a published pack. These two commands start MCP servers on standard input and output. The GitHub Actions step publishes a release and requires checkout and contents write access in a trusted job.

${templates.map(tab => `### ${tab.label}

\`\`\`${tab.id === "obj-gh-actions" ? "yaml" : "sh"}
${tab.code}
\`\`\``).join("\n\n")}

## Automated PR code review

For interactive reviews in Codex CLI or your IDE, connect any MCP client with \`--profile=review\` (\`<8.5 KB\` single-repo schema, 7 paged \`<= 16 KiB\` views including \`outline\`, \`evidence\`, and \`hunks\`) and run the bundled \`treedb-code-review\` skill or the review prompt below. For autonomous PR reviews across your repositories, add \`[auto_review]\` (and optional \`[github_auth]\` GitHub App + HMAC webhooks) to \`~/.config/treedb-mcp/repos.toml\`, run \`treedb-repo-mcp doctor\` to verify runner and auth preflight, and start the daemon with HTTP enabled (\`--http 127.0.0.1:7337\` or top-level \`http_addr\` is required for \`StartAutoReview\`).

Supported harnesses (8): \`codex\` (ChatGPT Plus/Pro/Team/Enterprise OAuth via \`codex login\` or pay-as-you-go \`OPENAI_API_KEY\` / \`CODEX_API_KEY\`, Turn-0 \`<treedb-review-dossier>\`, and warm-session \`codex exec resume\` \`confirm\` → \`cross_file\` follow-ups via \`max_followup_rounds = 2\`), \`pi\` (same Turn-0 dossier and 2-phase follow-ups with \`openai-codex\` or any API provider plus correlated trace spans in \`traces-db\`), \`codex-alpha\`, \`claude\`, \`gemini\`, \`opencode\`, \`agy\`, and \`command\`. Start in \`mode = "shadow"\`, inspect findings via \`GET /api/auto-reviews\` and manage runs locally at \`http://127.0.0.1:7337/dashboard?view=reviews\`, then switch to \`mode = "comment"\`. Built-in harnesses default to read-only flags where supported and do not execute repository tests; operators using \`runner = "command"\` must enforce their own read-only sandbox and test-execution boundaries. See [Configure Codex & Pi](https://treedb.ai/code-review#configure), [Code review architecture and forensics](https://treedb.ai/code-review.md), and [docs/codex-code-review.md](${codeReviewLinks.codexGuide}).

### Codex daemon (\`runner = "codex"\`)

Polling works immediately with \`gh auth token\` or \`GITHUB_TOKEN\` (no tunnel needed). Verify Codex auth and host readiness with \`treedb-repo-mcp doctor\` before enabling \`mode = "comment"\`. [Starter repos.codex.example.toml](${codeReviewLinks.codexConfigExample}).

\`\`\`toml
${codeReviewCodexConfig}
\`\`\`

### Pi daemon (\`runner = "pi"\`)

Use \`runner_provider = "openai-codex"\` for ChatGPT/OpenAI auth or switch to Anthropic, OpenRouter, or Google while capturing correlated trace spans in \`traces-db\`.

\`\`\`toml
${codeReviewConfig}
\`\`\`

### Codex CLI (interactive)

Wire Codex MCP and the bundled \`treedb-code-review\` skill for on-demand interactive reviews without running a background daemon.

\`\`\`sh
${codexInteractiveSetup}
\`\`\`

### Review prompt

> ${codeReviewPrompt.split("\n").join("\n> ")}

${serverGuide}
`;

  const plainCell = cell => {
    if (typeof cell === "string") return cell;
    if (Array.isArray(cell)) {
      if (cell[0] === "strong") return `**${plainCell(cell[1])}**`;
      if (cell[0] === "code") return `\`${plainCell(cell[1])}\``;
      return cell.map(plainCell).join("");
    }
    return String(cell ?? "");
  };
  const renderTableMd = table => {
    const headers = table.columns.map(c => typeof c === "string" ? c : c.content);
    const sep = table.columns.map(c => (typeof c === "object" && c.align === "numeric") ? "---:" : "---");
    const rows = table.rows.map(r => (Array.isArray(r) ? r : r.cells).map(plainCell));
    return [
      `| ${headers.join(" | ")} |`,
      `| ${sep.join(" | ")} |`,
      ...rows.map(r => `| ${r.join(" | ")} |`),
    ].join("\n");
  };

  const agentCodeReviewMd = `# Automated PR code review — TreeDB for Agents

Diff-only review bots inspect edited lines in isolation, so they miss broken callers in untouched files and post speculative warnings on clean pull requests. TreeDB gives your reviewer changed functions, untouched callers across repositories, test coverage gaps, and code-linked architectural notes from a local index pinned to your exact base and head commits—either pre-gathered before turn 1 by the built-in \`pi\` or \`codex\` runner or fetched on turn 1 over MCP. Run single-pass reviews interactively in Codex CLI or your editor (\`--profile=review\`) or continuously across your GitHub organization as a self-hosted daemon—combining Turn-0 \`<treedb-review-dossier>\` pre-gathering with up to two warm-session follow-up rounds (\`confirm\` → \`cross_file\` via \`max_followup_rounds = 2\`, using \`codex exec resume\` on \`codex\`) to verify candidate findings and trace cross-file contracts before posting.

${codeReviewHeadlineMetrics.map(([value, label]) => `- **${value}:** ${label}`).join("\n")}

## How a pull request moves from diff to verified comment

${codeReviewWalkthrough.map((step, i) => `${i + 1}. **${step.label.replace(/^\d+\s*·\s*/, "")}** (\`${step.code}\`): ${formatMdTokens(step.detail)}`).join("\n")}

## Pull structural impact at the exact base and head commits

Instead of re-indexing a repository on every push or flooding the prompt with raw grep output, \`review_context(repo, base_ref, ref)\` overlays \`git diff-tree\` and \`git cat-file\` blobs in memory against the indexed base commit. It attests \`snapshot.drift: false\` when the overlay verifies cleanly against Git, and fails closed with an error if the requested \`base_ref\` or \`ref\` cannot be verified. For clients with bounded inline tool-output windows (such as the \`pi\` runner's \`20 KiB\` cutoff), seven same-repo paged views capped at \`16 KiB\` (\`16,384\` UTF-8 bytes including JSON framing) prevent mid-line truncation; omitting \`view\` in multi-repo mode adds cross-repository \`fleet_impact\` callers across mounted sibling repos.

${renderTableMd(reviewSignalsTable)}

## Verify candidate findings before they reach GitHub

TreeDB never runs your test suite during code review and never waits on CI runners. Reviews run read-only in parallel with CI on one canonical single-pass architecture: both the \`pi\` and \`codex\` runners pre-gather a commit-pinned Turn-0 \`<treedb-review-dossier>\` before turn 1, audit the pull request in one session, and with \`max_followup_rounds = 2\` run up to two warm-session delta rounds—\`confirm\` first to verify candidate findings against \`head_sha\` and remove false positives, followed by \`cross_file\` when \`confirm\` leaves the review unconfirmed (\`review_confirmed: false\`) to inspect untouched callers, callees, and boundary contracts while reusing the prompt cache (via \`codex exec resume\` on \`codex\`).

${renderTableMd(followupStagesTable)}

## Catch bugs whose proof lives in a sibling repository

On pull request \`tree-db/treedb-site#152\`, a documentation snippet added \`--dangerously-bypass-approvals-and-sandbox\` to an example review configuration (\`${reviewSpecimen.file}\`). Both hosted GitHub Codex and CodeRabbit missed the risk because \`treedb-site\` contains no Go harness code. With both repositories mounted, TreeDB checked \`codexHarness.BuildCommand\` in \`tree-db/treedb-repo-mcp@88cb1c6\`, confirmed that the flag strips the default \`-s read-only\` sandbox while reviewing untrusted pull requests, and posted the live high-severity warning below in \`47.8 s\`; all five tested TreeDB model configurations independently caught the same cross-repo defect.

- **${reviewSpecimen.repo} · \`${reviewSpecimen.file}\` (${reviewSpecimen.severity}) — ${reviewSpecimen.title}:** ${reviewSpecimen.body} *Suggestion:* ${reviewSpecimen.suggestion} (${reviewSpecimen.telemetry}; [inspect live GitHub review](${reviewSpecimen.href})).
- **Same context across model tiers:** Across five live pull request commits recorded across \`tree-db/*\` repositories (PR numbers \`#256\`, \`#247\`, \`#480\`, \`#478\`, and \`tree-db/treedb-site#152\`) evaluated in single-pass mode with identical \`review_context\` and \`--profile=review\` tools, every finding posted by TreeDB with \`gpt-6.3-astra\` (\`medium\`, \`10/10\` in \`78.7 s\` median) and older \`gpt-6.2-sol\` (\`medium\`, \`14/14\` in \`133.1 s\`; \`xhigh\`, \`19/19\` in \`289.7 s\`) verified cleanly against the commit (\`0\` false positives), compared with hosted GitHub Codex (\`4\` valid exact-head findings, \`9\` across all pushes, \`0\` high-severity) and hosted CodeRabbit (\`7\` exact-head threads, \`32\` across all pushes, \`78%\` minor style nits).

## Context size, lookup speed, and five-PR model results

We measured single-PR context assembly across five iterations on a dedicated Linux NVMe host, comparing \`git grep\` plus full file reads, earlier multi-call \`--profile=code\` TreeDB lookups (\`git diff\`, full symbol bodies, call-graph blast radius, memories, and batched file windows), and the single-workflow \`review_context\` plus batched \`get_file_context\` caller-source fetch (token counts estimated at 4 bytes/token). Across \`tree-db/treedb-repo-mcp\`, \`grafana/grafana#94942\`, and \`sentry/sentry-greptile#1\`, payload size shrank \`279.4×–6,987.7×\` (\`28.5–35.1 KB\`) in \`52.0–253.1 ms\` median with \`0\` drift errors, and held \`75.4 ms\` median on Grafana under a 4-PR concurrent stress test. On \`sentry/sentry-greptile#1\`, the single-workflow bundle took \`253.1 ms\` versus \`84.4 ms\` for earlier multi-call TreeDB while shrinking returned payload \`6.0×\` (\`31.1 KB\` vs. \`186.7 KB\`) and running \`88.3×\` faster than \`22.4 s\` \`git grep\`. One-time cold base indexing (\`4.1 s\` on \`treedb-repo-mcp\`, \`48.5 s\` on \`sentry\`) is amortized across subsequent pushes.

${renderTableMd(codeReviewSystemsTable)}

The second table compares five single-pass model and reasoning-effort settings using identical TreeDB \`--profile=review\` tools against hosted GitHub Codex and CodeRabbit on the five live \`tree-db/*\` pull request commits (\`#256\`, \`#247\`, \`#480\`, \`#478\`, and \`tree-db/treedb-site#152\`). Ratios measure verified findings out of findings posted (**precision on \`n=5\` live pull requests, not recall against a fixed ground-truth bug list**); hosted bots list exact-head findings alongside cumulative threads across earlier pushes.

${renderTableMd(codeReviewModelsTable)}

Separately, on the 20-PR zero-contamination offline suite in [RESULTS.md](${codeReviewLinks.resultsDoc}) (\`10\` bug pull requests and \`10\` clean control pull requests run on Claude Code CLI), diff-only review posted false positives on \`50–70%\` of the \`10\` clean pull requests (\`5/10\` counting bug, security, concurrency, data, and API warnings; \`7/10\` when also counting performance and test-gap warnings). Vanilla local repo inspection dropped clean-PR false positives to \`20%\` (\`2/10\` under both category filters), and the TreeDB-configured setup reached \`10%\` (\`1/10\` under both category filters)—even though Claude Code CLI deferred MCP tools behind its internal tool-search lookup and made \`0\` direct MCP calls. In separate checks that called \`review_context\` directly on clean control \`tree-db/treedb-repo-mcp#414\` (\`codex-alpha\` with \`gpt-6.3-astra\`, plus the \`pi\` cost-control runs below), false positives dropped to \`0%\` (\`0\` findings).

## Cutting exploration turns matters more than shrinking the first payload

Paired single-pass cost evaluations summing a 5-file online-vacuum pull request (\`tree-db/treedb#490\`, \`1,389\` added lines) and a clean control pull request (\`tree-db/treedb-repo-mcp#414\`), scored directly from provider billing totals, showed why shrinking the first tool response alone barely moves review spend. Because each agent turn appends to conversation history, the model re-reads a growing cached prefix on every request: the initial \`review_context\` payload accounted for only \`5.5%\` of cached input tokens, whereas the final eight turns accounted for \`33.1%\`.

In the initial single-pair progression on \`deepseek-v4.1-flash\` (\`low\` reasoning effort, Rows 1–4), every candidate had to retain the two core bugs in \`vacuum_online.go\` on \`#490\` with \`0\` false positives on \`#414\`; Row 5 then checked 3-pair cold stability (\`6\` runs total) after switching to \`deepseek-v3.2\` (\`low\` reasoning effort). Alongside billed dollars, we tracked **verified MCP calls** (non-error \`isError=false\` tool calls whose response snapshot verified cleanly against the pinned commits with \`drift: false\`) and **output spills** (tool responses exceeding the client harness's \`20 KiB\` inline output cutoff, eliminated once \`<= 16 KiB\` paged views were used). Two cheaper candidates were held back for missing a bug before parallel turn-1 \`outline\` + \`evidence\` fetching passed.

${renderTableMd(codeReviewCostTable)}

### Pre-gathering a dossier before turn 1 vs. three-way file sharding

In single-pass daemon runs (and via the \`@snissn/pi-treedb\` extension), the \`pi\` runner can assemble a deduplicated context dossier (\`<treedb-review-dossier>\`) before turn 1 to remove early discovery round-trips altogether. For this follow-up evaluation across base-commit-indexed clean control \`tree-db/treedb-repo-mcp#414\`, hard pull request \`tree-db/treedb#490\`, and unseen holdout \`tree-db/treedb-repo-mcp#416\` (\`2\` known bugs), the \`#490\` rubric expanded from the two core bugs above to also score a third online-vacuum convergence defect (\`3\` known bugs total), with \`0\` output spills across all runs. Pre-gathering lifted \`mistral-5-nano\` (\`low\`) on \`#490\` from \`1/3\` to \`3/3\` bugs at lower cost (\`$0.0382\` vs. \`$0.0447\` unprimed) and kept \`deepseek-v4.1-flash\` from hitting its \`300 s\` unprimed timeout. Splitting 4–7 file pull requests into three parallel file shards did the opposite: duplicating the cold prompt prefix three times and repeating cross-file caller lookups cost \`2.6×–3.7×\` more across tested 4–7 file PRs and raised \`#490\` cost to \`$0.0653–$0.0783\` (\`1.7×–2.1×\` the \`$0.0382\` single-pass \`mistral-5-nano\` dossier run), so sharding stays opt-in for very large pull requests.

${renderTableMd(codeReviewPregatherTable)}

## Run grounded PR reviews with Codex, Pi, or your editor

Repository indexing, static analysis, and review orchestration stay on your machine or self-hosted server (no TreeDB cloud account or proxy): \`treedb-repo-mcp\` indexes your repositories on disk, builds a commit-pinned \`review_context\` dossier in milliseconds, and hands it to your chosen reviewer inside a read-only sandbox. PR context sent in prompts or returned by MCP tools is sent to your configured model provider (OpenAI via Codex or your Pi provider), including in \`mode = "shadow"\`. Pick interactive Codex CLI for on-demand reviews in your terminal, or run the self-hosted daemon with \`runner = "codex"\` or \`runner = "pi"\` to review pull requests automatically.

### Choose interactive Codex CLI, Codex daemon, or Pi daemon

**Authentication and billing:** With OpenAI Codex, sign in once via \`codex login\` (\`~/.codex/auth.json\`) to run reviews under your existing ChatGPT Plus, Pro, Team, or Enterprise plan quota with zero per-token API charges, or export \`OPENAI_API_KEY\` / \`CODEX_API_KEY\` for pay-as-you-go API billing where the Turn-0 dossier, \`<= 16 KiB\` views, and warm-session prompt cache minimize token spend. On \`runner = "pi"\`, use \`runner_provider = "openai-codex"\` for the same ChatGPT/OpenAI auth or switch to any API provider while recording correlated OTLP/Pi trace waterfalls in \`traces-db\`.

${renderTableMd(codexVsPiTable)}

### Codex CLI (interactive)

\`treedb-repo-mcp setup --client codex\` wires Codex MCP and installs the bundled \`treedb-code-review\` skill automatically. Use \`--profile=review\` for a compact read-only toolset (\`10\` tools under \`8.5 KB\` single-repo; \`11\` tools under \`9 KB\` multi-repo). [Read docs/codex-code-review.md](${codeReviewLinks.codexGuide}).

\`\`\`sh
${codexInteractiveSetup}
\`\`\`

### Codex daemon (\`runner = "codex"\`)

Start with polling using \`gh auth token\` or \`GITHUB_TOKEN\` (zero public tunnel required), run \`treedb-repo-mcp doctor\` to check Codex auth and binary readiness, and keep \`mode = "shadow"\` until findings look clean. Add \`[github_auth]\` plus \`webhook_secret_env\` when you want a dedicated \`5,000+\` req/hr GitHub App quota and instant webhook triggers. [Starter repos.codex.example.toml](${codeReviewLinks.codexConfigExample}) · [Codex review guide](${codeReviewLinks.codexGuide}).

\`\`\`toml
${codexReviewConfig}
\`\`\`

### Pi daemon (\`openai-codex\` / any API + GitHub App webhooks)

Extend an existing \`repos.toml\` that already registers at least one \`[[repos]]\` entry, set top-level \`allow_repo_admin = true\`, and start the daemon with HTTP enabled on loopback (\`--http 127.0.0.1:7337\`). Configure \`[github_auth]\` for an isolated \`5,000+\` requests/hr GitHub App quota and pair signed HMAC webhooks with recurring \`poll_interval\` discovery; point the GitHub App webhook URL at a public HTTPS proxy or tunnel that forwards only \`POST /webhooks/github\` to \`127.0.0.1:7337\` (keeping \`/mcp\` and \`/dashboard\` private on loopback). Built-in runners (\`pi\`, \`codex\`, \`codex-alpha\`, \`claude\`, \`gemini\`, \`opencode\`, \`agy\`) pass read-only flags where supported; if you use \`runner = "command"\`, enforce your own read-only sandbox.

\`\`\`toml
${githubAppReviewConfig}
\`\`\`

### Manage runs locally in the embedded reviews dashboard

Start the daemon with \`--http 127.0.0.1:7337\` (or set top-level \`http_addr = "127.0.0.1:7337"\`) and open \`http://127.0.0.1:7337/dashboard?view=reviews\` directly on your host—no hosted account or cloud admin app required.

From the local Reviews view you can check live host runner readiness (\`codex\`, \`pi\`, auth status, and \`treedb-repo-mcp doctor\` diagnostics), generate copyable \`repos.toml\` snippets in the Configure & Setup builder, pause or resume the queue, reprioritize repos, trigger \`Check HEAD\` / \`Queue HEAD\` on a PR, and verify \`mode = "shadow"\` JSON findings (\`GET /api/auto-reviews\`) before promoting to \`mode = "comment"\`.

### Commit-pinned interactive editor prompt (\`--profile=review\`)

Connect Codex CLI, Claude Code, Cursor, Pi, Gemini, OpenCode, or Antigravity with \`--profile=review\` (\`<8.5 KB\` single-repo schema, \`10\` read-only tools; \`<9 KB\` / \`11\` tools multi-repo). Pin both \`base_ref\` and \`ref\` to full commit hashes and fetch \`outline\` and \`evidence\` in parallel on turn 1.

\`\`\`text
${codeReviewPrompt}
\`\`\`

### Local offline PR review demo

Run a self-contained script that builds a temporary Git repository, edits a shared function without updating its callers, and surfaces both the untouched caller impact and a \`[STALE CODE]\` architectural note warning without API keys or GitHub access. [View examples/pr-review-demo on GitHub](${codeReviewLinks.demoKit}).

\`\`\`sh
./examples/pr-review-demo/run_pr_review_demo.sh
\`\`\`

## What TreeDB code review does and does not claim

${renderTableMd(scopeBoundaryTable)}

[Codex code review guide](${codeReviewLinks.codexGuide}) · [Starter repos.codex.example.toml](${codeReviewLinks.codexConfigExample}) · [Paged review specification](${codeReviewLinks.reviewPagesDoc}) · [Architecture guide](${codeReviewLinks.architectureDoc}) · [Benchmark report (RESULTS.md)](${codeReviewLinks.resultsDoc}) · [Benchmark suite](${codeReviewLinks.benchSuite}) · [GitHub App guide](${codeReviewLinks.githubAppDoc}) · [Cost evaluation log](${codeReviewLinks.trackerCost}) · [Code review benchmarks](https://treedb.ai/benchmarks#code-review-bench) · [Daemon setup](https://treedb.ai/docs#code-review-setup) · [Agent workflows](https://treedb.ai/use-cases#code-review)
`;

  const verificationMd = `# Formal verification and crash durability — TreeDB

TreeDB proves ${verificationMeta.exportedTheorems} exported user theorems (${verificationMeta.elaboratedConstants} elaborated theorem constants) across ${verificationMeta.protocolModules} protocol modules in pure Lean 4 core (\`${verificationMeta.toolchain}\`, zero \`Mathlib\`, zero Go build/runtime dependency, \`0 sorry\`, \`0 admit\`, \`0\` custom axioms — \`${verificationMeta.axioms}\` only) and continuously checks production Go against those models on every PR and nightly schedule.

- **Lean 4 proofs:** ${verificationMeta.exportedTheorems} exported theorems / ${verificationMeta.elaboratedConstants} elaborated theorem constants across ${verificationMeta.protocolModules} modules (\`0 sorry\`, \`0 admit\`, \`0\` custom axioms)
- **Live differential oracle:** \`treedb-lean-oracle\` NDJSON process checked against production Go across ${verificationMeta.protocolModules} domains / ${verificationMeta.goPackages} Go packages on every PR (\`-race\`, \`TREEDB_REQUIRE_LEAN_ORACLE=1\`) and ${verificationMeta.deepInputs} deep inputs nightly (\`TREEDB_LEAN_DEEP=1\`)
- **Adversarial mutation gate:** ${verificationMeta.mandatoryMutants} mandatory (+ ${verificationMeta.companionMutants} companion) injected defect classes deterministically killed + ${verificationMeta.metaControls} meta-controls passing under \`-race\`
- **Modeled crash durability:** ${verificationMeta.powerLossWitnesses} continuous modeled power-loss crash witnesses (\`0\` skips, zero release-tarball ceremony) cross-checked against live Lean \`CrashProtocol\`, plus nightly \`internal/storagefuzz\`, \`FuzzStorageKV\` (45s), and \`FuzzStorageCollections\` (30s)
- **Observed bugs caught:** ${verificationMeta.bugsFound} genuine production and oracle bugs found and fixed

## Lean 4 protocol proofs

| Domain | Lean module | Theorems | Proved invariants | Go packages |
| --- | --- | ---: | --- | --- |
${leanModules.map(item => `| ${item.domain} | [\`${item.module}\`](${item.href}) | ${item.theorems} | ${item.scope} | \`${item.goPackages}\` |`).join("\n")}

[Browse Lean modules](${verificationLinks.leanModules}) · [Proofs README and trust matrix](${verificationLinks.proofsReadme})

## Live Lean-vs-Go differential oracle

\`treedb-lean-oracle\` runs as a persistent stdin/stdout NDJSON oracle verified side-by-side against production Go across ${verificationMeta.protocolModules} domains and ${verificationMeta.goPackages} Go packages on every PR (\`-race\`, \`TREEDB_REQUIRE_LEAN_ORACLE=1\`) and ${verificationMeta.deepInputs} deep inputs nightly (\`TREEDB_LEAN_DEEP=1\`). \`TestProofContracts\` enforces AST symbol-contract drift guards, and committed golden vectors (\`${verificationMeta.goldenVectorMaxSize}\` each) provide zero-Lean fallback verification.

[PR CI workflow](${verificationLinks.ci}) · [Nightly formal and durability workflow](${verificationLinks.nightly})

## Adversarial mutation gate

TreeDB runs an adversarial mutation gate under \`-race\` that injects ${verificationMeta.mandatoryMutants} mandatory (+ ${verificationMeta.companionMutants} companion) defect classes and verifies each is deterministically killed while the clean baseline matches the oracle. ${verificationMeta.metaControls} meta-controls verify that passing a clean evaluator as a mutant, breaking the clean baseline, or returning an execution error all fail the gate loudly.

## Continuous modeled power-loss verification

TreeDB runs ${verificationMeta.powerLossWitnesses} continuous modeled power-loss crash witnesses (\`0\` skips, zero release-tarball ceremony) using \`durabilitycut\` filesystem and directory-sync cut models, cross-checked against live Lean \`CrashProtocol\`. Nightly workflows add \`internal/storagefuzz\`, \`FuzzStorageKV\` (45s), and \`FuzzStorageCollections\` (30s). [Stable namespace model README](${verificationLinks.powerlossReadme}).

## Five genuine bugs found and fixed

| File | Fix | Defect caught by Lean-to-Go verification |
| --- | --- | --- |
${bugsCaught.map(bug => `| \`${bug.file}\` | [${bug.pr}](${bug.href}) | ${bug.summary} |`).join("\n")}

## Honest claim and trust boundary

| Layer | Assurance | Scope and explicit limits |
| --- | --- | --- |
${trustBoundary.map(row => `| **${row.tier}** | ${row.status} | ${row.detail} |`).join("\n")}

## Reproduce locally

Run the Lean 4 proof and axiom verifier:

\`\`\`sh
${reproduceCommands.leanVerify}
\`\`\`

Run zero-Lean golden-vector fallback verification (requires only Go):

\`\`\`sh
${reproduceCommands.zeroLean}
\`\`\`

Run live Lean-vs-Go differential suites (\`-race\`):

\`\`\`sh
${reproduceCommands.liveDiff}
\`\`\`

Run all 29 continuous modeled power-loss witnesses against Lean \`CrashProtocol\`:

\`\`\`sh
${reproduceCommands.powerLoss}
\`\`\`

[Verification doc](${verificationLinks.docs}) · [Proofs README](${verificationLinks.proofsReadme}) · [Power-loss oracle README](${verificationLinks.powerlossReadme}) · [PR CI](${verificationLinks.ci}) · [Nightly workflow](${verificationLinks.nightly}) · [Storage engine](https://treedb.dev/engine.md) · [Documentation](https://treedb.dev/docs.md)
`;

  const distributedMd = `# Distributed TreeDB — Raft consensus and tiered durability

Running separate clusters for key-value, SQL, document, and regional workloads multiplies operations, while putting a full storage engine on every Raft voter inflates memory and file descriptors as shard counts grow. \`treedb-distributed\` turns embedded TreeDB into a replicated, sharded, pure-Go database cluster (\`${distributedMeta.goVersion}\`, \`CGO_ENABLED=0\`, automated dependency denylist and import-boundary guard) over a single \`${distributedMeta.raftLibrary}\` WAL quorum, serving HTTP KV, TreeDB native wire (\`nativewire\`), PostgreSQL v3 (\`pgwire\`), and MongoDB wire (\`mongo_gateway\`) from one engine.

Bare-metal standalone \`treedb-node -mode=selfhosted\` runs with zero external object storage and direct peer-to-peer TCP snapshots, with built-in standalone \`-locality\`, \`-clock-source\`, and opt-in cross-host \`-async-crdt-*\` replication. Composable Go library layers add \`SharedDB\` multi-range sharding, 1-RTT distributed ACID transactions (\`SSI\` and \`SI\`), and multi-region placement with \`2+2+1\` WAL-only witnesses. Passing \`-objstore\` with a mode \`0600\` credentials file opts into S3 or Cloudflare R2 off-leader seeding, per-range cold tiering, atomic PITR and zero-copy \`pgwire\` \`CLONE DATABASE\`, stateless \`-role=query-only\` analytical and hybrid-search workers (\`POST /v1/query/plan\`, \`POST /v1/query/hybrid\`, or embedded \`QueryOnlyHostManager\`), and asynchronous cross-region disaster recovery (\`treedb-controlplane dr-recover\`).

- **1-node durable Raft (\`c=64\`, \`fsync=true\`):** ${distributedMeta.oneNodeSyncC64} (\`p50 ${distributedMeta.oneNodeSyncC64P50}\`, \`p95 ${distributedMeta.oneNodeSyncC64P95}\`), ${distributedMeta.oneNodeAdvantageOverNonRaft} faster than bare non-Raft sync (${distributedMeta.bareNonRaftSyncC64}) and ${distributedMeta.oneNodeControlEfficiencyVsNoop} of synced no-op Raft (${distributedMeta.noopRaftDiskSyncC64}) in the matched control run (${distributedMeta.oneNodeControlSyncC64})
- **3-shard 1-RTT distributed ACID (\`fsync=true\`):** \`${distributedMeta.parallelCommitP50}\` p50 (\`${distributedMeta.parallelCommitRatio}\` 1-shard fast path at \`40.0 ms\` synthetic RTT vs. \`85.36 ms\` 2-RTT 2PC); \`${distributedMeta.flashSaleOps}\` (\`fsync=false\`) and \`1,575.8 ops/s\` (\`fsync=true\`, up \`+219.1%\` from \`493.9 ops/s\`) contended \`qty=1\` flash-sale with \`0\` double-sells and \`0\` Jepsen \`Elle\` anomalies
- **Zero-copy S3/R2 branching & cold tiering:** \`${distributedMeta.zeroCopyClone4g}\` to clone \`4.00 GiB\` across \`16\` ranges (\`0 B\` data copied on local S3-compatible simulator \`S3Sim\`); \`${distributedMeta.reclaim4gPct}\` (\`3,283.82 MiB\`) NVMe reclaimed on \`80%\` cold demotion
- **Multi-region emulated WAN (\`fsync=true\`):** \`${distributedMeta.regionalWriteP50}\` p50 \`REGIONAL BY ROW\` local writes across 3 regions (\`0\` WAN hops), \`0.008–0.039 ms\` p99 \`GLOBAL\` learner reads, \`2+2+1\` WAL-only witnesses (\`89.0%\` disk savings, \`0\` \`Elle\` anomalies), and \`${distributedMeta.drCutoverRto}\` 64-range S3/R2 DR cutover (\`RPO = 0\` at \`T_safe\`)
- **Opt-in async active-active CRDTs (eventual AP):** \`${distributedMeta.crdtMergeRelaxed}\` (\`fsync=false\`) and \`${distributedMeta.crdtMergeDurable}\` (\`fsync=true\`) merged mutations/s, \`1,000/1,000\` split-brain convergence, and \`96.84%\` sparse Range Merkle bandwidth savings

[Architecture overview](https://treedb.dev${distributedBlogLinks.architectureOverview}) · [Bare-metal pprof fixes](https://treedb.dev${distributedBlogLinks.pprofPerfSprint})

## How a cluster scales from three nodes to global multi-region

${distributedWalkthrough.map((step, i) => `${i + 1}. **${step.label.replace(/^\d+\.\s*/, "")}** (\`${step.code}\`): ${step.detail}`).join("\n")}

## Four deployment modes

| Mode | Binaries | Durability log | Snapshots | Recommended fit |
| --- | --- | --- | --- | --- |
${deploymentModes.map(row => `| **${row.mode}** | \`${row.binary}\` | ${row.logTier} | ${row.objectStore} | ${row.bestFor} |`).join("\n")}

[Architecture and deployment guide](${distributedLinks.docArchitecture}) · [Repository README](${distributedLinks.readme})

## Multi-protocol gateway, HA failover, SafeTime reads, and mTLS 1.3

\`treedb-node\` exposes HTTP KV (\`POST /v1/kv/write\`, \`/v1/kv/read\`, \`/v1/kv/delete\`, \`/v1/kv/cas\`), TreeDB native wire (\`-native-addr\`), PostgreSQL v3 (\`-pg-addr\`), and MongoDB wire (\`-mongo-addr\`) through one \`gateway.Router\` with transparent follower-to-leader forwarding. Legacy \`PUT\` and \`DELETE /kv/{key}\` endpoints execute against the local \`PartitionHost\` directly and should target or retry against the active primary.

Rolling upgrades use in-epoch \`TransferLeader\` (\`POST /v1/admin/transfer-leader\`) or planned-epoch \`AdminDrain\` (\`POST /v1/admin/drain\`), while followers serve local \`SafeTime\` bounded-staleness reads (\`ReadBoundedStaleness\` / \`ConsistencyLeaseRead\`) without leader \`ReadIndex\` round-trips. In static \`selfhosted\` deployments without a Control Plane, \`POST /v1/admin/drain\` requires \`target_node_addr\` (or \`target_addr_by_partition\`, using \`https://\` under TLS) so the drain promotes the target standby rather than stepping down the local primary without a replacement.

Persistent TLS 1.3 and mTLS (\`DynamicCertBundle\`) enforce X.509 SAN role authorization, reload PEM bundles atomically on interval or \`SIGHUP\`, and negotiate PostgreSQL \`SSLRequest\` STARTTLS on \`pgwire\`. Even with \`-tls-cert\`, \`-tls-key\`, and \`-tls-ca\` configured, HTTP node forwarding uses TLS only when \`-peer-http-addrs\`, \`peer_http_addrs\`, and \`ControlPlaneURL\` use \`https://\` URLs; explicit \`http://\` addresses remain plaintext.

Measured on a 3-node bare-metal Linux NVMe cluster (Node 1: \`AMD Ryzen 7 9700X\` primary, Node 2: \`Intel Core i5-11400F\` follower at \`1.31 ms\` average LAN RTT forming the fast 2-of-3 quorum, and Node 3: \`Intel Core Ultra 5 225F\` third voter at \`51.4 ms\` RTT; \`go1.26.0\`, \`CGO_ENABLED=0\`, real NVMe \`fsync=true\`, Porcupine linearizability verified with zero lost or failed operations):

### Failover, SafeTime follower reads, and cross-host mTLS 1.3 overhead

| Operation and test condition | Throughput | Latency | Verification and caveats |
| --- | ---: | ---: | --- |
${haOperationsRows.map(row => `| **${row.operation}** | ${row.throughput} | ${row.latency} | ${row.notes} |`).join("\n")}

### Multi-protocol 3-node bare-metal performance (\`c=32\`, \`fsync=true\`, 5-run median)

| Protocol | Topology | Write rate | Write and read latency (p50 / p99) | Server allocs |
| --- | --- | ---: | --- | ---: |
${multiProtocolRows.map(row => `| \`${row.protocol}\` | ${row.topology} | **${row.writeOps}** | ${row.latency} | ${row.allocs} |`).join("\n")}

**Pool \`nativewire\` connections across forwarded requests:** On newly dialed \`nativewire.Client\` connections, write #1 calls \`CommandStats\` (\`~920 KB\`) to populate \`catalog.version\`. Under \`c=32\` simultaneous fresh connections sent to a follower over a short \`1.5 s\` window, that initial burst caused a \`2.22 s\` lock convoy (\`14.3 w/s\`). Keep \`nativewire\` connections pooled across requests; once warmed on loopback (\`c=4\`, \`fsync=false\`), forwarded \`nativewire\` sustains \`5,906.8 w/s\` at \`108.2 KB/op\`.

[Deep dive: SafeTime follower reads and fast leadership handoff](https://treedb.dev${distributedBlogLinks.raftFollowerReads}) · [Multi-protocol HA and mTLS guide](${distributedLinks.docMultiProtocol})

## Dynamic O(1) range sharding, 2,000-range SharedDB density, and off-leader seeding

Multi-range \`SharedDB\` sharding (\`node.RangeManager\`, \`rangedir.SplitCoordinator\`, and \`node.RangeSeeder\`) is exposed as a composable Go library layer for building sharded storage nodes, while standalone \`treedb-node\` and \`treedb-controlplane\` daemons expose partition-level CLI and HTTP lifecycle management. All local \`[StartKey, EndKey)\` ranges share one ordered \`*treedb.DB\` (\`SharedDB\`) with zero per-range key prefixes, one \`safekeeper.Engine\` and \`GroupWALStore\`, one multiplexed \`TCPTransport\`, and a lock-free \`atomic.Pointer\` \`RangeCache\` (\`O(log R)\` lookup, \`0 allocs/op\`).

\`SplitBarrier\` (\`128 MiB\` default threshold) and \`MergeBarrier\` commit compact metadata barriers through Raft with zero user-key copies; stale writers receive \`RangeEpochMismatchError\` and retry in one hop. Bare-metal clusters default to direct P2P TCP seeding (\`P2PRangeStreamServer\`) with zero S3 dependency. With an optional S3 or R2 backend, \`RangeSeeder\` prefers caught-up follower staging (\`PreferFollowerStaging\` defaults to \`true\`, \`MaxFollowerLag = 64\`). Because \`AllowPrimaryFallback\` defaults to \`true\`, off-leader-only zero-leader-byte staging requires setting \`AllowPrimaryFallback\` to \`false\` with a caught-up follower and \`HasCaughtUpFollower\` callback. In the seeding rows below, *leader p99 delta* compares foreground leader write p99 during hydration against the pre-seeding baseline.

| Benchmark and configuration | Key measurement | Tail and resource overhead | Conditions and caveats |
| --- | --- | --- | --- |
${shardingMetricsRows.map(row => `| **${row.benchmark}** | **${row.measurement}** | ${row.tail} | ${row.caveats} |`).join("\n")}

**Simulator and scaling caveats:** The \`642.3 MB/s\` single-host and \`343.7 MB/s\` 3-node seeding rates were measured against a local in-memory TCP S3-compatible simulator (\`S3Sim\`) rather than live cloud R2 or S3 bandwidth. In the 3-node seeding runs (3 fresh clusters; \`343.7 MB/s\` hydrate, \`5.7 MB/s\` P2P, and \`328.4 ms\` staging are 3-run medians, while Run 1 \`-16.23%\` and Run 2 \`+9.65%\` are the two uncontended runs and Run 3 hit host contention), Node 2 co-hosted the staging follower, \`S3Sim\`, and the hydrating joiner on one NVMe drive. On the 24-range 3-node scaling run, every worker rotated across all 24 ranges (8 on Node 3 over a \`51.4 ms\` RTT link) with \`RF=3\` on \`N=3\` hosts, leaving CPU ~98% idle and bounding throughput to \`0.79×\` of the 1-range baseline.

[Deep dive: zero-copy B+Tree splits and R2 seeding](https://treedb.dev${distributedBlogLinks.rangeSplitsSeeding}) · [Sharding and auto-balancing guide](${distributedLinks.docSharding})

## Two-speed constraint-first auto-balancing

Safety constraints always execute before efficiency moves: dead-node recovery, draining-node evacuation, quorum repair, and hard disk ceiling eviction (\`MaxDiskUtilization = 0.85\`) bypass efficiency cooldowns. Two planners then consume per-range EWMA telemetry from \`node.RangeMetricsCollector\`: a fast hotspot loop (\`10s\` cadence, \`HotspotQPSMultiplier = 1.25\`) emitting zero-byte \`transfer_lease\` moves, and a slow capacity loop (\`60s\` cadence, weighted score \`Disk 0.35 / WriteQPS 0.30 / ReadQPS 0.20 / RangeCount 0.15\`, \`MinImprovementRatio = 0.15\`, \`2m\` \`MoveCooldown\`, \`2\` concurrent hydrations / \`256 MiB\` cap per node) executing learner-staged \`move_replica\` migrations.

**Standalone vs. embedded control-plane notes:** Standalone \`treedb-node\` heartbeats carry partition metrics only; per-range \`RangeMetricsCollector\` delta heartbeats and \`FastLoopCadence\` / \`SlowLoopCadence\` hints apply in embedded Go callers. \`PlanReconcile\` invokes both planners on each reconciliation pass (default \`1s\`), and standalone \`treedb-controlplane\`'s remote executor falls back to epoch-advancing moves (\`PromoteReplicaWithReport\`, or \`AddReplica\` plus removal) unless an executor implements \`LeaseTransferExecutor\` or \`ReplicaLearnerMover\`.

Measured as 3-run medians on a single bare-metal Linux NVMe host (\`AMD Ryzen 7 9700X\`, \`8 cores / 16 threads\`, \`29 GiB\` RAM, \`Samsung SSD 990 EVO 2 TB\` NVMe; \`go1.26.0\`, \`CGO_ENABLED=0\`). Hotspot mitigation models three independent nodes on one host by limiting each co-located simulated node to 2 concurrent in-flight operations (\`perNodeCap = 2\`) under a matched open-loop Zipfian (\`s=1.05\`) workload at \`1.08×\` single-node capacity (\`c=64\`, \`80%\` linearizable reads, \`20%\` replicated writes). The \`3→5\` soak advances \`30 × 10s = 300s\` of simulated virtual-clock planner ticks over live foreground traffic (\`2.41 s\` wall-clock soak / \`~12 s\` per run, \`2.39%\` live EWMA QPS max skew):

| Scenario and durability | Latency or skew convergence | Moves and data copied | Soak and integrity verification |
| --- | --- | --- | --- |
${balancerResultsRows.map(row => `| **${row.scenario}** | **${row.convergence}** | ${row.moves} | ${row.integrity} |`).join("\n")}

During transient \`3→5\` expansion before equilibrium, one lease transfer reversed (\`n1 → n5 → n1\`) after the slow loop moved a primary replica onto the joining node, then settled to \`0.00%\` primary skew (\`[12, 12, 12, 12, 12]\` primaries and \`[38, 38, 38, 33, 33]\` replicas). Lower \`MinImprovementRatio\` from \`0.15\` to \`0.10\` if smaller \`15–45\`-range clusters require tighter byte balance.

## Optional S3 and R2 cold tiering, NodeColdCache, and NVMe reclamation

Object storage is opt-in and per-range auto-tiering defaults to off (\`virtuallog.DefaultRangeTieringPolicy().Enabled == false\`). Because \`treedb-node\` does not auto-discover AWS environment credentials, pass private bucket keys in a mode \`0600\` \`-config\` JSON file (\`s3.access_key_id\`, \`s3.secret_access_key\`) alongside \`-objstore\` (\`s3://\`, \`r2://\`, or \`file:///\`).

When enabled in the embedded multi-range layer, idle ranges at or below \`DemoteMaxQPS = 0.01\` for \`ColdIdleThreshold = 15m\` (outside a \`5m\` \`Cooldown\`) demote online from Raft to \`loglet/s3cas\` and reclaim local space via \`PurgeRangeKeys\`; sustained traffic reaching \`HotPromoteQPS = 10.0\` promotes them back. Cold ranges mount lazily through \`objstore.OpenHybridSnapshot\` backed by \`NodeColdCache\` (shared RAM \`SharedRangeBlockCache\` + opt-in NVMe \`DiskRangeBlockCache\`). Standalone \`treedb-node -mode=cloud-cold\` opens \`s3cas\` without wiring a snapshot-cut trigger (enforcing the \`64\`-segment / \`32 MiB\` bounded cold WAL thresholds requires \`BoundedColdWALCompactor\` or an embedded compaction callback). Likewise, standalone \`treedb-node -role=query-only\` initializes \`QueryOnlyHostManager\` with a \`RangeCache\` to serve \`POST /v1/query/plan\` and \`POST /v1/query/hybrid\`, leaves \`ColdCacheConfig.DiskDir\` unset (RAM-only block cache unless configured in Go), disables wire listeners, rejects writes with \`node.ErrQueryOnlyReadOnly\`, and mounts no \`PartitionHost\` (HTTP \`POST /v1/kv/read\` forwards via the Control Plane or returns HTTP \`503\` without one).

All measurements below ran on a single bare-metal Linux NVMe host (\`AMD Ryzen 7 9700X\`, \`29 GiB\` RAM, \`2 TB\` NVMe, \`fsync=true\`) against a local in-memory TCP S3-compatible simulator (\`S3Sim\`) configured at \`4.0 ms\` PUT and \`2.0 ms\` GET rather than live cloud AWS S3 or Cloudflare R2. Warm cache hit rate was \`100.0%\` with \`0\` full-object \`/objects/\` GETs on mount across all three scales:

### Lazy cold mount scaling and NodeColdCache speedup (\`S3Sim\` \`4 ms PUT / 2 ms GET\`)

| Dataset (per-range size) | Mount full GETs | Mount + 1st read p99 | Warm RAM p50 | Warm NVMe disk p50 |
| --- | ---: | ---: | --- | --- |
${coldMountRows.map(row => `| **${row.dataset}** | ${row.fullGets} | **${row.mountRead}** | ${row.warmRam} | ${row.warmDisk} |`).join("\n")}

The first point read after mount stayed flat at \`2.5–2.6 ms\` across all three dataset sizes; mount p99 latency grew from \`62.91 ms\` to \`78.85 ms\` and \`172.88 ms\` at \`25.7–205.0 MiB/range\` because \`OpenHybridSnapshot\` unpacks \`meta.tar.zst\` and opens local snapshot metadata up front.

### Physical NVMe reclamation after 80% cold demotion (\`stat.Blocks*512\`, compacted steady state)

Before demotion, \`SharedDB\` ran \`Checkpoint\` and \`CompactStorageFull\` so initial sizes reflect compacted steady-state NVMe allocation (\`stat.Blocks*512\`).

| Dataset (80% demoted) | Compacted NVMe (before to after) | Reclaimed (% demoted) | Post-demotion cleanup | Integrity check |
| --- | --- | ---: | ---: | --- |
${nvmeReclamationRows.map(row => `| **${row.dataset}** | ${row.beforeAfter} | **${row.reclaimed}** | ${row.maintenance} | ${row.verification} |`).join("\n")}

On the \`4.00 GiB\` dataset, demotion plus \`PurgeRangeKeys\` first reduced local NVMe footprint from \`4,109.27 MiB\` to \`1,876.87 MiB\`, and **\`232.2 ms\` of post-demotion maintenance** (\`Checkpoint\`, \`ValueLogRewriteOnline\`, \`CompactStorageFull\`) reclaimed the remaining \`1,051.42 MiB\` down to \`825.45 MiB\` (\`3,283.82 MiB\` = \`99.89%\` of demoted footprint). Across the full \`826.9 s\` run with \`8\` concurrent hot writers and \`8\` concurrent cold readers, total Go mutex delay was \`1.96 s\` (\`0.23%\` of wall time) and \`NodeColdCache\` never appeared in top mutex or block profiles; hot write p50 stayed near flat (\`4.09 → 4.41 ms\`) while \`59,529\` cold reads ran concurrently (\`20.5 µs\` p50, \`0\` errors), and hot write p99 shifted \`7.77 → 21.07 ms\` from shared host CPU and NVMe \`fdatasync\` contention rather than mutex stalls.

[Optional S3/R2 cold-tiering guide](${distributedLinks.docColdTiering}) · [Object storage snapshot architecture](https://treedb.dev/object-storage#three-tiers)

## Distributed ACID transactions (1-RTT Parallel Commit, SSI & SI)

Single-range Raft serializes writes within one shard, while multi-shard transfers and inventory reservations span several ranges. \`treedb-distributed\` runs cross-shard ACID transactions in pure Go (\`CGO_ENABLED=0\`) over standard NTP clocks using Hybrid Logical Clocks (\`hlc.Clock\`, default \`250 ms\` uncertainty bound with \`hlc.OffsetMonitor\` majority-median self-fencing), 256-stripe per-key latches (\`LatchManager\`), MVCC write intents (\`txn.IntentStore\`), deadlock-free Wound-Wait queuing (\`IntentWaitQueue\`), and 1-RTT Parallel Commit (\`txn.TxnCoordinator\`).

Single-shard writes execute in one phase through \`CommitSingleRange\`. Multi-shard writes pipeline participant \`StageIntentBatch\` RPCs in parallel with writing the anchor \`TxnRecord\` in state \`STAGING\`, acknowledging the client after one consensus round-trip and resolving intents asynchronously off the critical path. If a coordinator crashes mid-\`STAGING\`, readers invoke \`RecoverStagingTxn\` and \`ProbeOrPreventIntent\` to either roll forward to \`COMMITTED\` or fence missing participants with a durable \`PreventIntentGuard\` tombstone before rolling back. Transactions default to Serializable Snapshot Isolation (\`SERIALIZABLE\` / \`SSI\`) with opt-in Snapshot Isolation (\`REPEATABLE READ\` / \`SI\`) and map retryable conflicts across PostgreSQL v3 (\`gateway.NewDistributedPGServer\` → \`SQLSTATE 40001\`), MongoDB wire (\`gateway.NewMongoMultiShardTxnAdapter\` → \`TransientTransactionError\`), and NativeWire (\`gateway.NewNativeTxnHandler\` → \`collections.ErrTxnConflict\` or \`txn.IsRetryableConflict\`).

**Standalone vs. library boundary:** Standalone \`treedb-node\` exposes \`-locality\`, \`-az\`, \`-clock-source\` (\`ntp\`, \`auto\`, \`clockbound\`, or \`ptp\`), and \`-clock-max-offset\` on the CLI with peer \`/healthz\` \`hlc.OffsetMonitor\` self-fencing (embedded callers integrate \`CheckHealthy\` on their serving path), while serving single-partition Raft on its wire listeners. Multi-range distributed transactions (\`hlc\`, \`txn\`, \`hlc.OpenClockSource\`, and distributed gateway adapters) are composable Go library APIs.

Measured on bare-metal Linux NVMe (\`AMD Ryzen 7 9700X\`, \`8 cores / 16 threads\`, \`29 GiB\` RAM, \`Samsung SSD 990 EVO 2 TB\` NVMe; \`go1.26.0\`, \`CGO_ENABLED=0\`). In the contended flash-sale rows, *attempted txns* counts total checkout and restock attempts, *out-of-stock* counts valid reads observing \`qty == 0\`, and *retried conflict aborts* counts serialization or wound retries (\`0\` fatal errors):

| Workload and durability | Latency (p50 / p99) | Throughput or path | Verification and caveats |
| --- | --- | --- | --- |
${distributedTxnRows.map(row => `| **${row.workload}** | **${row.latency}** | ${row.throughput} | ${row.verification} |`).join("\n")}

**Durable group commit, single-fsync commit resolution, and latch caveats:** Baton-handoff durable group commit, \`StagingRecoveryGrace\` (\`25 ms\` default) with per-\`TxnID\` recovery singleflight, and single-fsync \`commitResolveAtomically\` with zero-fsync post-finalize ordered-WAL cleanup on \`ProfileCommandWALRelaxed\` plus bounded parallel \`asyncResolveWorker\` fan-out lifted contended \`fsync=true\` flash-sale throughput by \`+106.9%\` (\`493.9 → 1,022.0 ops/s\`) and cut p99 latency by \`72.2%\` (\`171.29 → 47.59 ms\`). On single-NVMe \`M4-G3\` \`fsync=true\`, total \`mutex.pprof\` delay dropped \`11.1×\` vs. baseline (\`1,214.80 s → 109.45 s\`; \`ResolveIntentBatch\` wait down \`7.03×\`), unlocking a \`1.21×\` 3-run median \`SI\` speedup (\`904.2 → 1,095.4 ops/s\`, \`0\` vs. \`17,616\` refresh RPCs) alongside \`1.94×\` under \`fsync=false\` (\`1,413.6\` vs. \`726.8 ops/s\`, \`2\` \`SI\` aborts). Prefer point reads (\`AcquirePoint\`) over broad read-write range scans (\`AcquireSpan\`) on hot OLTP keyspaces: switching background readers to point lookups cut \`fsync=false\` mutex delay by \`291×\` (\`638.46 s → 2.19 s\`) because span latches drain all 256 point stripes.

[Deep dive: 1-RTT distributed transactions and zero-copy branching](https://treedb.dev${distributedBlogLinks.distributedTxnsBranching}) · [Four pprof profiles, four targeted fixes](https://treedb.dev${distributedBlogLinks.pprofPerfSprint}) · [Distributed ACID transactions guide](${distributedLinks.docTransactions})

## S3/R2 PITR, zero-copy branching, and stateless query-only OLAP

With an S3 or Cloudflare R2 backend configured, \`controlplane.PITRBranchManager\` publishes incremental copy-on-write range snapshots under content-addressed \`<prefix>/objects/<sha256>\` keys and archives CRC32C/SHA-256 verified WAL segments under \`<prefix>/wal/<RangeID>/...\` so snapshot garbage collection never sweeps active WAL history. \`RestoreAsOf\` / \`RestoreDatabaseAsOf\` restores every range to a consistent \`hlc.Timestamp\` (requiring complete archived WAL coverage between the selected base snapshot and \`TargetHLC\`) by rolling forward committed 1-RTT transactions and stripping uncommitted intents. \`CloneDatabaseZeroCopy\` creates an independent writable database branch by copying lightweight range manifests with zero data-blob copies; its optional \`AsOfHLC\` field acts as a snapshot-selection bound without WAL replay.

**Standalone vs. library boundaries:** Standalone \`treedb-node -role=query-only\` enforces write rejection (\`ErrQueryOnlyReadOnly\`), initializes \`QueryOnlyHostManager\` with a \`RangeCache\`, and serves authenticated \`POST /v1/query/plan\` (\`GROUP BY\`) and \`POST /v1/query/hybrid\` (BM25 + vector) endpoints directly over published snapshots, while standalone \`-pg-addr\` with opt-in \`-objstore\` supports SQL \`CLONE DATABASE\` over \`pgwire\`. Point-in-time WAL replay (\`RestoreAsOf\` / \`RestoreDatabaseAsOf\`), \`distexec\` (\`ScatterGatherIterator\`, \`ScannerPushdownExecutor\`, and \`DistributedHybridSearch\` under a fail-closed \`32 MiB\` \`MemoryBudget\`), and \`Node.QueryOnlyManager()\` (configuring branch \`Database\`/prefix or \`ManifestKeyForRange\`) are composable Go library APIs.

**Remote GC safety:** Pass \`PITRRetention\` explicitly to \`MultiRootGC\` (leaving \`MultiRootGCOptions.PITRRetention\` at \`0\` does not default to \`24h\`; only \`PinnedSnapshotIDs\` defaults \`<= 0\` to \`24h\`), and pass \`PITRBranchManager.PinnedSnapshotIDs()\` whenever running \`objstore.GarbageCollectRemote\`.

Measured on bare-metal Linux NVMe (\`AMD Ryzen 7 9700X\`, \`29 GiB\` RAM, \`2 TB\` NVMe; \`go1.26.0\`, \`CGO_ENABLED=0\`) against a local in-memory TCP S3-compatible simulator (\`S3Sim\`, \`4.0 ms\` PUT / \`2.0 ms\` GET) rather than live cloud S3 or R2:

| Scenario and configuration | Measured latency or OLTP impact | Data copied or OLTP isolation | Verification and profiling notes |
| --- | --- | --- | --- |
${pitrQueryOnlyRows.map(row => `| **${row.scenario}** | **${row.latency}** | ${row.isolation} | ${row.audit} |`).join("\n")}

[Read the branching and query-only isolation walkthrough](https://treedb.dev${distributedBlogLinks.distributedTxnsBranching}) · [Live 3-host standalone operations walkthrough](https://treedb.dev${distributedBlogLinks.standaloneBareMetal}) · [PITR, branching, and query-only workers guide](${distributedLinks.docBranching})

## Multi-region topologies, WAN muxing, and S3/R2 disaster recovery

Hierarchical node localities (\`controlplane.ParseLocality\`, such as \`region=us-east,zone=us-east-1a,rack=r3\`) pair with four declarative placement modes: \`REGIONAL\` (\`SURVIVE ZONE\`, 3 local voters, 0 WAN hops), \`REGIONAL BY ROW\` (automatic \`O(1)\` region-prefix splits via \`rangedir.EnsureRegionPrefixSplits\` pinning each user slice to its home region), \`GLOBAL\` (3 home voters plus non-voting learners serving sub-millisecond local \`SafeTime\` reads in every remote region), and \`SURVIVE REGION\` \`2+2+1\` (2 primary voters, 2 nearest-secondary voters, and 1 zero-TreeDB WAL-only witness voter surviving full-region loss with \`RPO = 0\`). For unpinned tables, \`PlanFollowTheWorkload\` migrates leaseholder affinity once a region holds \`70%\` of traffic for \`10m\`.

Setting \`tcp.TCPConfig{EnableWANLanes: true}\` alongside a positive \`MaxBulkBytesPerSec\` activates \`MultiLanePeerPool\` and \`BulkPacer\`: an Express socket prioritizes \`ClassControl\` frames ahead of \`ClassOLTP\`, while a paced Bulk socket isolates \`ClassBulk\` snapshots and backs off automatically whenever control RTT exceeds \`2.0×\` EWMA baseline. Synchronous zero-data-loss region survival (\`RPO = 0\`) belongs to \`SURVIVE REGION\` (\`2+2+1\`). Clusters running \`SURVIVE ZONE\` for zero-WAN-RTT writes can opt into asynchronous disaster recovery (\`RPO = 0\` at \`T_safe\`, where commits acknowledged after \`T_safe\` can be lost on total region loss): embedded \`dr.AsyncWALShipper\` mirrors WAL segments and snapshots to a second region's bucket before failure, and \`treedb-controlplane dr-recover\` computes \`T_safe = min(ShippedClosedTimestamp)\`, fences the zombie primary via HTTP \`412\` CAS, and materializes recovered range directories for operators to mount and promote after isolating old-primary writers.

**CLI vs. library and credential security boundaries:** Standalone \`treedb-node\` accepts \`-locality\` (auto-populating \`-az\` from \`zone\`) and \`treedb-controlplane dr-recover\` accepts a mode-\`0600\` \`-config\` JSON file (required on Unix whenever the file contains S3/R2 secrets) or \`TREEDB_S3_*\` / \`TREEDB_DR_S3_*\` environment variables. Region flags (\`-s3-region\`, \`-dr-s3-region\`) remain standard, while legacy secret CLI flags (\`-s3-access-key\`, \`-s3-secret-key\`, \`-dr-s3-access-key\`, and \`-dr-s3-secret-key\`) emit a deprecation warning because CLI secrets appear in host process listings. SQL locality DDL parsers, \`EnsureRegionPrefixSplits\`, \`PlanGeoPinnedPlacement\`, \`PlanFollowTheWorkload\`, \`tcp.TCPConfig{EnableWANLanes: true}\`, and \`dr.AsyncWALShipper\` remain composable Go library APIs.

Measured on single-host bare-metal Linux NVMe (\`AMD Ryzen 7 9700X\`, \`8 cores / 16 threads\`, \`29 GiB\` RAM, \`2 TB\` NVMe; \`go1.26.0\`, \`CGO_ENABLED=0\`, \`fsync=true\`, 5-run medians) over an emulated 3-region WAN (\`80 / 150 / 170 ms\` RTT, \`128 MiB/s\` shared loopback pipe) and two local in-memory TCP S3-compatible simulators (\`S3Sim\`, \`4.0 ms\` PUT / \`2.0 ms\` GET):

| Multi-region scenario | Primary latency or RTO | Throughput or resource impact | Comparator and integrity audit |
| --- | --- | --- | --- |
${multiRegionRows.map(row => `| **${row.scenario}** | **${row.latency}** | ${row.impact} | ${row.audit} |`).join("\n")}

**DR consistency and unlocked mirroring:** Asynchronous S3/R2 DR guarantees \`RPO = 0\` at \`T_safe\` (every shipped-closed commit at or before \`T_safe\` is recovered with zero torn cross-shard transactions, while unshipped asymmetric writes above \`T_safe\` are stripped). Moving immutable snapshot blob transfers in \`AsyncWALShipper.MirrorRangeSnapshot\` outside global \`flushMu\` cut mirror mutex wait by \`3.97×\` (\`12.64 s → 3.18 s\`, \`-74.8%\`) and total DR setup mutex delay by \`2.75×\` (\`15.13 s → 5.50 s\`) across 64 ranges while serializing the final fence check, pointer CAS, and range DR manifest update locally under \`flushMu\`.

[Deep dive: geo-pinned ranges, WAL-only witnesses, WAN muxing, and R2 DR](https://treedb.dev${distributedBlogLinks.multiRegionWitnessDr}) · [Multi-region topologies and DR guide](${distributedLinks.docMultiRegion})

## Opt-in asynchronous active-active CRDTs

**Consistency model boundary:** Every table and collection defaults to synchronous ACID (\`SERIALIZABLE\` or \`SNAPSHOT\`). \`ASYNC ACTIVE_ACTIVE\` is opt-in per table for AP workloads such as user profiles, shopping carts, feature flags, and distributed counters. It provides eventual bit-identical CRDT convergence with zero cross-region write coordination — never linearizable ACID or \`SSI\`. Keep financial ledgers, \`qty=1\` inventory, and unique-email constraints on synchronous ACID.

Enabling a per-table conflict policy (\`LWW_ROW\`, \`LWW_FIELD\`, or \`CRDT\`) checks schema constraints automatically and fails closed with \`gateway.ErrConflictPolicyGuardrail\` if the table declares \`FOREIGN KEY\`/\`REFERENCES\`, secondary \`UNIQUE\`, or \`CHECK\` constraints unless \`FORCE\` is supplied explicitly. Convergent join-semilattice types in \`crdt/\` and \`asyncmm/\` (\`WholeRowLWW\`, \`FieldLWWEnvelope\`, \`PNCounter\`, \`ORSet\`, and \`CompositeCRDT\`, totally ordered by \`crdt.OriginStamp{Timestamp, RegionID, NodeID}\`) ship asynchronously via loop-free origin filtering in \`asyncmm.PeerReplicationShipper\` and heal long partitions past WAL retention via 256-bucket SipHash-2-4-128 \`asyncmm.RangeMerkleTree\` diffs (\`DiffAndRepairBuckets\`).

**Standalone vs. library boundary:** Standalone \`treedb-node\` supports opt-in cross-host CRDT replication over mTLS 1.3 via \`-async-crdt-region\`, \`-async-crdt-table\`, \`-async-crdt-policy\`, \`-async-crdt-peers\`, and \`-async-crdt-repair-interval\` (verified across two physical Linux hosts with \`23.62 ms\` Merkle convergence). Embedded Go callers also compose \`crdt/\`, \`asyncmm/\`, and \`gateway\` conflict-policy DDL APIs directly, passing \`*TableSchemaConstraints\` for schema guardrail validation.

Measured on bare-metal Linux NVMe (\`AMD Ryzen 7 9700X\`, \`8 cores / 16 threads\`, \`29 GiB\` RAM, \`2 TB\` NVMe; \`go1.26.0\`, \`CGO_ENABLED=0\`, 5-run medians) across three simulated regions separated by an emulated \`150 ms\` WAN RTT:

| Consistency mode and workload | Measured latency | Throughput or convergence | Parity and conflict audit |
| --- | --- | --- | --- |
${asyncCrdtRows.map(row => `| **${row.mode}** | **${row.latency}** | ${row.throughput} | ${row.convergence} |`).join("\n")}

**Single-NVMe and MergeScratch allocation notes:** Under \`fsync=true\`, all three simulated regions wrote synchronously to one shared consumer NVMe drive, elevating per-commit latency (\`1.24 ms\` p50 / \`3.45 ms\` p99) compared to three physically independent regional disks. Combining streaming \`MergeScratch\` encoding with double-buffered scratch CRDT decoding, two-pointer wire-sorted composite merges, and exact-sized encode buffers cut same-key CPU samples by \`39.5%\` (\`760 → 460 ms\`), cut relaxed same-key max-region p99 by \`57.8%\` (\`0.160 → 0.067 ms\`, \`2,327.4×\` lower than \`SSI\`), lifted relaxed inbound merge throughput to \`536,664.0 mut/s\` (\`-28.7%\` batch p99), and sped up the \`1,000\`-seed split-brain soak by \`22.3%\` (\`125.1 → 97.3 ms\`).

[Deep dive: mixing strict serializable Raft and field-level CRDTs](https://treedb.dev${distributedBlogLinks.asyncCrdts}) · [Opt-in async active-active and CRDTs guide](${distributedLinks.docAsyncCrdts})

## Core capabilities

| Capability | Packages and types | Implemented behavior and invariants |
| --- | --- | --- |
${raftFeatures.map(row => `| **${row.area}** | \`${row.components}\` | ${row.details} |`).join("\n")}

## Two-tier VirtualLog and zero-TOCTOU snapshots

- **Monotonic epoch handoff:** \`virtuallog.VirtualLog\` and \`EpochCoordinator\` own a monotonic epoch sequence per partition. \`Promote\` and \`Demote\` seal epoch E, replay committed tail records into \`StateApplier\`, export a CAS-fenced copy-on-write snapshot cut, and open epoch E+1 while fencing stale owners.
- **Zero-TOCTOU ETag fencing and GC safety:** \`PartitionHost\` passes the exact ETag returned by \`replication.InstallSnapshotCutWithPrefix\` as \`ExpectedETag\` into \`ExportSnapshotCut\` (\`If-None-Match: *\` on empty mounts). \`loglet/s3cas\` and \`PITRBranchManager\` store WAL segments under \`<prefix>/wal/...\` so \`objstore.GarbageCollectRemote\` never sweeps active or archived WAL objects.

## Standalone binaries vs. composable Go library layers

| Layer | Available today | Explicit boundaries and follow-up work |
| --- | --- | --- |
${scopeBoundaryRows.map(row => `| **${row.area}** | ${row.included} | ${row.excluded} |`).join("\n")}

## Verified bare-metal benchmark scorecards

| Benchmark suite | Hardware and durability | Verified headline results | Source |
| --- | --- | --- | --- |
${distributedScorecards.map(row => `| **${row.suite}** | ${row.environment} | ${row.headline} | [${row.sourceLabel}](${row.href}) |`).join("\n")}

## Bare-metal Raft WAL benchmarks (\`main@${distributedMeta.revision}\`, 52 runs, 0 errors)

Measured across a 3-node bare-metal Linux NVMe cluster (Node 1: \`AMD Ryzen 7 9700X\`, Node 2: \`Intel Core i5-11400F\`, and Node 3: \`Intel Core Ultra 5 225F\`) over **${distributedMeta.matrixRuns} full-matrix runs** at revision \`${distributedMeta.revision}\` with **0 errors**. Replacing \`fallocate(0)\` with geometric chunked zero-fill, fusing synced writes into Linux \`pwritev2(RWF_DSYNC)\`, and batching proposals via fire-and-forget enqueue lifted 1-node durable Raft (\`c=64\`, \`fsync=true\`) to **${distributedMeta.oneNodeSyncC64}** (\`p50 ${distributedMeta.oneNodeSyncC64P50}\`, \`p95 ${distributedMeta.oneNodeSyncC64P95}\`), **${distributedMeta.oneNodeSpeedupVsWave0}** faster than the initial baseline (\`${distributedMeta.baselineRevision}\`), **${distributedMeta.oneNodeSpeedupVsWave2}** faster than the relaxed-WAL baseline (\`${distributedMeta.wave2Revision}\`), and **${distributedMeta.oneNodeAdvantageOverNonRaft} faster than bare non-Raft sync TreeDB** (${distributedMeta.bareNonRaftSyncC64}) because Safekeeper group-commits concurrent writers into one synced extent write. Unlike the multi-protocol and sharding runs above (which used the wired \`1.31 ms\` LAN link between Nodes 1 and 2), this WAL qualification matrix ran across the lab's shared Wi-Fi link.

Cells show throughput in \`ops/s\` with median (\`p50\`) latency in parentheses (and \`p95\` where noted).

| Topology and workload | Initial (\`${distributedMeta.baselineRevision}\`) | Relaxed WAL (\`${distributedMeta.wave2Revision}\`) | RWF_DSYNC (\`${distributedMeta.revision}\`) | Gain vs. initial |
| --- | ---: | ---: | ---: | ---: |
${walBenchCompactRows.map(row => `| **${row.workload}** | ${row.initial} | ${row.relaxed} | **${row.current}** | **${row.gain}** |`).join("\n")}

## Control-layer decomposition (55 control runs, 0 errors)

Across **${distributedMeta.controlRuns} control runs** (\`0\` errors), we benchmarked bare non-Raft TreeDB (\`sync\` and zero-fsync \`relaxed\`), a no-op Raft harness (\`MemoryWALStore\`, unsynced \`DiskWALStore\`, and synced \`DiskWALStore\` with zero TreeDB/StateApplier), and raw \`TCP_NODELAY\` ping alongside full \`treedb-node\`. Cells show throughput in \`ops/s\` with median (\`p50\`) latency in parentheses (and \`p95\` where noted).

| Control or stack layer | 256 B c=1 | 256 B c=16 | 256 B c=64 | What this layer isolates |
| --- | ---: | ---: | ---: | --- |
${controlCompactRows.map(row => `| **${row.layer}** | ${row.c1} | ${row.c16} | **${row.c64}** | ${row.takeaway} |`).join("\n")}

### NVMe floor and shared Wi-Fi ceiling

- **Local NVMe stack:** In the matched control run, full durable 1-node \`treedb-node\` (${distributedMeta.oneNodeControlSyncC64}) achieved ${distributedMeta.oneNodeControlEfficiencyVsNoop} of synced no-op Raft (${distributedMeta.noopRaftDiskSyncC64}, a ${distributedMeta.oneNodeControlDeltaVsNoop} delta) while beating bare non-Raft sync (${distributedMeta.bareNonRaftControlSyncC64}) by ${distributedMeta.oneNodeControlAdvantageOverNonRaft}. Without disk sync, in-memory no-op Raft reached ${distributedMeta.noopRaftMemC64} (3.43× lift). At \`c=1\`, synced p50 (${distributedMeta.oneNodeSyncC1P50}) sat within 26 µs of raw NVMe \`fdatasync\` (\`0.724 ms\`), with p95 cut ${distributedMeta.oneNodeC1P95ReductionVsWave2} from ${distributedMeta.oneNodeWave2C1P95} to ${distributedMeta.oneNodeSyncC1P95}.
- **Multi-node Wi-Fi ceiling:** In this WAL qualification matrix, the three lab hosts communicated over a shared consumer Wi-Fi AP where raw \`tcp-ping\` exposed 802.11 idle power-save sleep (99.7 ms DTIM idle RTT on Nodes 1-to-3; 20.0 ms on Nodes 1-to-2). On two nodes at \`c=64\`, synced no-op Raft (5,180 ops/s, 11.48 ms) added only 0.16 ms (1.5%) over in-memory no-op Raft (5,259 ops/s). On three nodes, half-duplex Wi-Fi airtime contention capped in-memory no-op Raft at 3,893 ops/s, and full \`treedb-node\` (2,767 ops/s synced; 3,842 ops/s unsynced) captured 90.6% and 98.7% of those ceilings.

## Seeded simulation, Jepsen Elle, and crash recovery testing

- \`sim/\` and \`loglet/safekeeper\` run seeded simulation tests (\`go-dst-kit\` + \`dstlint -only map-order\`) covering leader crashes, minority partitions, message drops and reorders, S3 HTTP 412 fencing, GC safety, online Hot↔Cold epoch handoff, and failover retry liveness. Distributed transaction and \`2+2+1\` region-kill suites verify Porcupine linearizability and Jepsen \`Elle\` (\`rw-register\` + \`list-append\`) histories with zero anomalies.
- \`wal_prealloc_test.go\` verifies written-extent chunk growth, seccomp \`EPERM\` and runtime \`RWF_DSYNC\` fallbacks, unsynced-prefix poisoning on writeback errors, deferred boundary commit-only frames, and 0/1/2/3-byte torn CRC trailer recovery on oversized appends while keeping complete corrupt frames fail-closed.

[Deep dive: seeded simulation, Porcupine, and Jepsen Elle](https://treedb.dev${distributedBlogLinks.correctnessDstElle}) · [Browse sim/ suite](${distributedLinks.sim}) · [Core TreeDB Lean 4 formal verification](https://treedb.dev/verification.md)

## Build and run a local 3-node multi-protocol cluster

Clone [\`tree-db/treedb-distributed\`](${distributedLinks.repo}), run the pure-Go verification gates, and start a three-node \`selfhosted\` cluster on loopback with zero S3 dependency. Node 1 opens as primary exposing HTTP KV (\`:8081\`), \`nativewire\` (\`:9101\`), \`pgwire\` (\`:5431\`), and \`mongo_gateway\` (\`:27011\`); the \`PUT /kv/hello\` check targets Node 1 directly as primary.

\`\`\`sh
${distributedCommands.buildAndVerify}
\`\`\`

\`\`\`sh
${distributedCommands.threeNodeLocal}
\`\`\`

### Configure optional S3 or Cloudflare R2 object storage (\`0600\` \`-config\`)

When opting into object storage for cold tiering or off-leader seeding, store bucket keys in a mode \`0600\` JSON file passed via \`-config\` alongside \`-objstore\` so secrets never appear in shell history or process listings.

\`\`\`sh
${distributedCommands.optInColdStore}
\`\`\`

### Inspect a cross-region S3/R2 DR frontier (\`treedb-controlplane dr-recover -dry-run\`)

Check the global consistent \`T_safe\` frontier with \`-dry-run\` before executing a fenced cutover. For \`s3://\` URIs, prefer a mode \`0600\` \`-config\` JSON file or \`TREEDB_S3_*\` / \`TREEDB_DR_S3_*\` environment variables; if passing legacy \`-s3-region\`, \`-s3-access-key\`, and \`-s3-secret-key\` (or \`-dr-s3-*\`) CLI flags, run inside an isolated runner because CLI credential flags appear in host process listings, or invoke \`dr.ExecuteDRRecover\` from Go with mode \`0600\` credentials.

\`\`\`sh
${distributedCommands.drRecoverDryRun}
\`\`\`

[treedb-distributed](${distributedLinks.repo}) · [README](${distributedLinks.readme}) · [Architecture](${distributedLinks.docArchitecture}) · [Multi-protocol HA & mTLS](${distributedLinks.docMultiProtocol}) · [Sharding & auto-balancing](${distributedLinks.docSharding}) · [S3/R2 cold tiering](${distributedLinks.docColdTiering}) · [Distributed ACID transactions](${distributedLinks.docTransactions}) · [PITR, branching & query workers](${distributedLinks.docBranching}) · [Multi-region topologies & DR](${distributedLinks.docMultiRegion}) · [Async active-active CRDTs](${distributedLinks.docAsyncCrdts}) · [loglet/safekeeper](${distributedLinks.safekeeper}) · [loglet/s3cas](${distributedLinks.s3cas}) · [virtuallog](${distributedLinks.virtuallog}) · [controlplane](${distributedLinks.controlplane}) · [sim/](${distributedLinks.sim}) · [Dependency firewall](${distributedLinks.firewall}) · [Object storage](https://treedb.dev/object-storage.md) · [Benchmarks](https://treedb.dev/benchmarks.md) · [Verification](https://treedb.dev/verification.md)
`;

  const fullGuide = (name, pages) => [
    `# ${name} — Complete Machine Reference (llms-full.txt)`,
    "For a single page, request its `.md` URL or send `Accept: text/markdown`.",
    ...pages.map(page => "---\n\n" + page.trim()),
  ].join("\n\n") + "\n";
  const guidesJson = JSON.parse(readFileSync(new URL("../src/data/treedb-guides.json", import.meta.url), "utf8"));
  const embeddedGuide = (guidesJson.guides || []).find(g => g.slug === "guides/embedded-bindings");
  const embeddedGuideMd = embeddedGuide ? `# ${embeddedGuide.title}\n\n${embeddedGuide.body}\n` : "";
  const llmsFull = fullGuide("TreeDB database engine", [
    indexMd, useCasesMd, engineMd, objectStorageMd, distributedMd, analyticsMd, benchmarksMd, clickbenchMd, verificationMd, docsMd,
    ...(embeddedGuideMd ? [embeddedGuideMd] : []),
  ]);
  const agentLlmsFull = fullGuide("TreeDB for Agents", [
    agentsMd, agentCodeReviewMd, readFileSync(new URL("../src/content/agent-tools.md", import.meta.url), "utf8"),
    agentCasesMd, agentBenchmarksMd, agentDocsMd,
  ]);

  function paletteLine(role, [, name, light, dark], labels = ["", "bright ", "soft ", "tint "]) {
    const format = (scale) => scale.split(" ").map((hex, i) => labels[i] + "`" + hex + "`").join(" / ");
    const hue = (scale) => Math.round(oklch(scale.split(" ")[0]).hue) % 360 + "°";
    const angles = hue(light) === hue(dark) ? hue(light) : hue(light) + " light / " + hue(dark) + " dark";
    return `- **${role} (${name} · OKLCH ${angles}):** Light ${format(light)} · Dark ${format(dark)}`;
  }

  function harmonyLine(theme, column) {
    const { best, points } = measureHarmony([greens, blues, reds].map((options) =>
      oklch(options[0][column].split(" ")[0]).hue,
    ));
    const gaps = points.map((p) => p.gap.toFixed(1) + "°").join(" / ");
    return `- **${theme}** · ${gaps} · ${best.name} · ${best.error.toFixed(1)}° average gap difference`;
  }

  const palletteMd = `# TreeDB Palette Studio & Component Kit

> **Pre-Alpha Developer Preview:** TreeDB is in Pre-Alpha Developer Preview — APIs & on-disk formats may evolve. Test it out & share feedback on GitHub: https://github.com/tree-db/treedb

## ${defaultCollection} · Default palette

${paletteLine("Paper & Ink", papers[0], ["canvas ", "recessed ", "surface ", "text "])}
${paletteLine("Primary Green", greens[0])}
${paletteLine("Secondary Blue", blues[0])}
${paletteLine("Warm / Semantic Red", reds[0])}

Sunrise Mix keeps the accent hues and uses lighter, less saturated colors in dark mode. Sunrise and Sunrise Triad keep Base and Bright the same in both themes. Soft and Tint adapt to the background. Button hovers and notice icons share Bright. For example, \`--accent-hover\` and \`--accent-icon\` both reference \`--accent-bright\`. Badges use Soft.

The logo nodes and “DB” use \`--brand-green\` (\`${studioBrand}\`). In light mode, the mark keeps 70% of the primary green’s HSL lightness. In dark mode, brand green (\`${studioDarkBrand}\`) sits 8 OKLCH lightness points above Bright, capped at white. Buttons and benchmark headings use the primary green.

Paper & Ink starts in Harmonized mode. It keeps Canvas fixed and derives Recessed, Surface and Text in OKLab. On light paper, Recessed combines the canvas tint with green, red and the complement of blue. Surface is white at 99% canvas lightness or higher. On dark paper, Recessed and Surface share a faint tint of canvas, green and blue, with Recessed slightly lighter. Text takes its hue from blue. The studio checks for at least 4.5∶1 text contrast on all three backgrounds. [Manual mode](https://treedb.dev/palette/?paper=manual) lets you edit each swatch independently.

## Color harmony

The default OKLCH hue gaps run from green to blue to red and back to green. The closest of the triadic, split-complementary and analogous patterns has the smallest mean absolute difference between sorted gaps. The canvas also appears on the wheel and contributes to the area-weighted lightness and chroma estimates.

${harmonyLine("Light", 2)}
${harmonyLine("Dark", 3)}

[Preview the palette](https://treedb.dev/pallette) to edit swatches, lock rows, compare ${Object.keys(collections).join(", ")} and copy the current CSS.

- Blue presets include ${blues.map(([, name]) => name).join(", ")}.
- Green presets include ${greens.map(([, name]) => name).join(", ")}.
- Red presets include ${reds.map(([, name]) => name).join(", ")}.
- Paper & Ink presets include ${papers.map(([, name]) => name).join(", ")}.
`;

  const syncedGuides = JSON.parse(readFileSync(new URL("../src/data/treedb-guides.json", import.meta.url), "utf8"));
  const syncedApi = JSON.parse(readFileSync(new URL("../src/data/treedb-api.json", import.meta.url), "utf8"));

  const docMarkdownPages = [];
  for (const g of syncedGuides.guides) {
    const bodyAbs = g.body.replace(/\]\(\/docs\//g, "](https://treedb.dev/docs/");
    const md = `# ${g.title}\n\n> Synced from \`${g.sourcePath}\` (${syncedGuides.commit.slice(0, 7)}). [View on GitHub](${g.githubUrl}) · [HTML version](https://treedb.dev${g.route})\n\n${bodyAbs}\n`;
    docMarkdownPages.push([g.markdownPath.slice(1), md]);
  }

  const pkgDirMd = `# Go Package Reference (${syncedApi.module})\n\nModule \`${syncedApi.module}\` (${syncedApi.version}) — [HTML directory](https://treedb.dev/docs/pkg) · [pkg.go.dev](https://pkg.go.dev/${syncedApi.module}@${syncedApi.version})\n\n${syncedApi.packages.map((p) => `- [\`${p.importPath}\`](https://treedb.dev/docs/pkg/${p.slug}) — ${p.synopsis || p.group}`).join("\n")}\n`;
  docMarkdownPages.push(["docs/pkg.md", pkgDirMd]);

  for (const p of syncedApi.packages) {
    const sections = [
      `# package ${p.name} (\`${p.importPath}\`)`,
      "",
      `\`import "${p.importPath}"\` · ${syncedApi.version} · [HTML reference](https://treedb.dev/docs/pkg/${p.slug}) · [pkg.go.dev](${p.pkgGoDevUrl}) · [GitHub](${p.githubUrl})`,
      "",
    ];
    const appendExamples = (exs) => {
      for (const ex of exs ?? []) {
        sections.push(`#### Example${ex.suffix ? ` (${ex.suffix})` : ""}`, "", "```go", ex.code, "```", "");
        if (ex.output) {
          sections.push("Output:", "", "```text", ex.output, "```", "");
        }
      }
    };
    if (p.doc) {
      sections.push("## Overview", "", p.doc, "");
    }
    appendExamples(p.examples);
    if (p.consts?.length) {
      sections.push("## Constants", "");
      for (const c of p.consts) {
        sections.push("```go", c.decl, "```", "");
        if (c.doc) sections.push(c.doc, "");
      }
    }
    if (p.vars?.length) {
      sections.push("## Variables", "");
      for (const v of p.vars) {
        sections.push("```go", v.decl, "```", "");
        if (v.doc) sections.push(v.doc, "");
      }
    }
    if (p.funcs?.length) {
      sections.push("## Functions", "");
      for (const fn of p.funcs) {
        sections.push(`### func ${fn.name}`, "", "```go", fn.decl, "```", "");
        if (fn.doc) sections.push(fn.doc, "");
        appendExamples(fn.examples);
      }
    }
    if (p.types?.length) {
      sections.push("## Types", "");
      for (const t of p.types) {
        sections.push(`### type ${t.name}`, "", "```go", t.decl, "```", "");
        if (t.doc) sections.push(t.doc, "");
        appendExamples(t.examples);
        for (const fn of t.funcs ?? []) {
          sections.push(`#### func ${fn.name}`, "", "```go", fn.decl, "```", "");
          if (fn.doc) sections.push(fn.doc, "");
          appendExamples(fn.examples);
        }
        for (const m of t.methods ?? []) {
          sections.push(`#### func (${m.recv}) ${m.name}`, "", "```go", m.decl, "```", "");
          if (m.doc) sections.push(m.doc, "");
          appendExamples(m.examples);
        }
      }
    }
    docMarkdownPages.push([`docs/pkg/${p.slug}.md`, sections.join("\n")]);
  }

  const llmsTxt = databaseGuide({ goGuide, moreGo, sourceGuide }).replace(
    /^- \[Distributed TreeDB:[^\n]+$/m,
    `- [Distributed TreeDB: Raft HA, O(1) sharding, 1-RTT ACID, S3/R2 branching, multi-region DR, and opt-in CRDTs](https://treedb.dev/distributed.md) — ${distributedMeta.oneNodeSyncC64} 1-node durable Raft (${distributedMeta.oneNodeAdvantageOverNonRaft} vs. bare sync), ${distributedMeta.safeTimeReadOps} SafeTime follower reads (${distributedMeta.safeTimeReadP99} p99), ${distributedMeta.parallelCommitP50} 3-shard 1-RTT ACID (${distributedMeta.parallelCommitRatio} 1-shard), ${distributedMeta.zeroCopyClone4g} zero-copy 4.00 GiB clone, ${distributedMeta.regionalWriteP50} 3-region local writes, ${distributedMeta.drCutoverRto} 64-range S3/R2 DR cutover, ${distributedMeta.crdtMergeRelaxed}/${distributedMeta.crdtMergeDurable} (fsync=false/true) CRDT merged mut/s, and selfhosted / cloud-hot / cloud-cold / query-only modes`,
  );

  return [
    ["index.md", indexMd],
    ["agents.md", agentsMd],
    ["agent-code-review.md", agentCodeReviewMd],
    ["agent-docs.md", agentDocsMd],
    ["agent-benchmarks.md", agentBenchmarksMd],
    ["agent-use-cases.md", agentCasesMd],
    ["agent-llms-full.txt", agentLlmsFull],
    ["use-cases.md", useCasesMd],
    ["engine.md", engineMd],
    ["object-storage.md", objectStorageMd],
    ["distributed.md", distributedMd],
    ["analytics.md", analyticsMd],
    ["benchmarks.md", benchmarksMd],
    ["clickbench.md", clickbenchMd],
    ["verification.md", verificationMd],
    ["docs.md", docsMd],
    ["pallette.md", palletteMd],
    ...docMarkdownPages,
    ["llms.txt", llmsTxt],
    ["agents-llms.txt", agentGuide],
    ["llms-full.txt", llmsFull],
  ];
}

export { buildMarkdownPages, studioDefault, studioBrand, studioDarkBrand };
