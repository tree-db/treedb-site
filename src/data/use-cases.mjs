import { findings } from "./workloads.mjs";
import { goResult } from "./go.mjs";
import { searchExample } from "./product.mjs";
import { atlasSearch } from "./atlas.mjs";

// The task list and the text-only guide use the same examples and destinations.
export const starters = [
  ["/#browser-demo", "Try in browser"],
  ["/#quickstart", "Run in Go"],
  ["/engine#eng-native", "Run a server"],
];
export const firstTask = "Start with a key lookup, a text search or a count over JSON events. Open an example to see the code and the matching benchmark.";

export const databaseCases = [
  {
    id: "embedded-kv", title: "Store application state",
    summary: `Save a city on disk and read back “${goResult}”.`,
    primary: ["/#quickstart", "Write a key in Go"],
    detail: "The application opens the database directly. Use a key for one city or scan a range of keys to list several cities in order. The range example returns Honolulu and Lihue.",
    links: [["/engine#range-scan", "Scan a range in Go"], ["/benchmarks#raw-engine", "Compare read and write rates"]],
  },
  {
    id: "column-store", title: "Analyze JSON events",
    summary: "Read a post by ID and count two posts and one like.",
    primary: ["/analytics#json-example", "Count events in Go"],
    detail: "Keep full events and store selected fields in compressed columns. The example counts events twice. The first query scans three rows. The second reads stored counts and scans none.",
    links: [["#json-results", "Compare five queries on Bluesky data"], ["/analytics#layouts", "Choose a storage layout"], ["/benchmarks#json-analytics-1000m", "Read the JSONBench report"]],
  },
  {
    id: "remote-search", title: "Search a published index",
    summary: "Find “quantum group” in math papers and Lean code.",
    primary: [atlasSearch, "Search in your browser"],
    detail: "The browser fetches index blocks from object storage as needed. Try a single 128 KiB read to see what the server returns.",
    links: [["/object-storage#range-example", "Fetch one block"], ["/benchmarks#searchbench-1b-s3", "Compare log searches on S3"], ["/object-storage#go-snapshot", "Read a snapshot in Go"]],
  },
  {
    id: "document-db", title: "Index JSON or BSON documents",
    summary: "Find a customer by email and reject duplicate addresses.",
    primary: ["/engine#index-example", "Try an email index in Go"],
    detail: "Your app knows Ada’s email. The index returns her customer ID, which you use to read her profile. Each new account also updates that index. Compare insert rates as you add more indexes.",
    finding: findings.engine + " Each database loaded one million documents with an age index.",
    links: [["/benchmarks#core-engine", "Compare insert rates"], ["/engine#eng-mongo", "Try the MongoDB gateway"]],
  },
  {
    id: "hybrid-search", title: searchExample.title,
    summary: "Match a support request with a relevant help article.",
    primary: ["/engine#search", "Combine text and vector search"],
    detail: searchExample.text,
    links: [["/benchmarks#vector-quantized-codecs", "Compare vector indexes"]],
  },
  {
    id: "server", title: "Connect an application to a server",
    summary: "Try native TCP or test a MongoDB driver on localhost.",
    primary: ["/engine#eng-native", "Run a local server"],
    detail: "Use a TreeDB client for the native protocol. The MongoDB gateway supports a subset of commands. Check driver operations and write concerns before testing your application.",
    links: [["/engine#eng-mongo", "Try the MongoDB gateway"], ["/benchmarks#document-operations", "Compare document operations"]],
  },
];

export const agentCases = [
  {
    id: "code-review", title: "Automated PR code review",
    summary: "Run commit-exact PR reviews in your IDE or across your GitHub org.",
    primary: ["/code-review", "Explore PR code review"],
    detail: "Call review_context(base_ref, ref) to assemble touched symbols, untouched callers, boundary diffs, static test-reachability, cached CI gates, co-change siblings, semantic clones and drift-checked memories in one round trip (<8.5 KB --profile=review schema, 7 <= 16 KiB paged views). Run interactively in any MCP client or enable [auto_review] (single-pass with Turn-0 <treedb-review-dossier> pre-gathering and pi confirm → cross_file follow-up rounds via max_followup_rounds = 2 on source builds from main) across 8 CLI harnesses (pi, codex-alpha, codex, claude, gemini, opencode, agy, command) with GitHub App webhooks.",
    finding: findings["code-review"],
    links: [["/benchmarks#code-review-bench", "See PR review benchmarks"], ["/docs#code-review-setup", "Daemon setup & shadow mode"]],
  },
  {
    id: "code-docs-mcp", title: "Commit-exact code search and call graphs",
    summary: "Search symbols, callers and blast radius pinned to ref=HEAD with zero drift.",
    primary: ["https://treedb.ai/#setup", "Connect your agent"],
    detail: "When a branch is ahead of the indexed base commit, TreeDB computes git diff-tree and overlays git cat-file blobs in memory so queries never return stale code. Includes O(1) depth-3 blast radius and pure-Go cross-repo HTTP route matching.",
    links: [["/docs#commit-pinning", "Pin searches to HEAD"], ["/benchmarks#agent-suites", "See 4 GiB Linux survival"]],
  },
  {
    id: "agent-memory", title: "Self-healing agent memory and handoffs",
    summary: "Carry verified findings into a fresh session and auto-flag stale code.",
    primary: ["https://treedb.ai/#how-it-works", "Copy the handoff prompt"],
    detail: "Attach timeless architectural invariants to linked_paths and linked_symbols with memory_retain, or save branch progress with memory_handoff. When a linked file changes, recall emits stale_code_warning before an agent acts on outdated notes.",
    links: [["/docs#agent-memory", "Memory & handoff guide"], ["https://treedb.ai/#multi-agent-coordination", "Coordinate several agents"]],
  },
  {
    id: "enterprise-rag-pr-bot", title: "Runnable customer RAG and PR review demos",
    summary: "Match aliased customer records or flag outdated pricing callers locally.",
    primary: ["/docs#install", "Install the CLI"],
    detail: "Install the agent CLI first. With Git and Python 3 available, clone the examples once and run either self-contained script from the repository root.",
    links: [["/docs#publish-pack", "Publish an index"]],
  },
  {
    id: "llm-observability", title: "Inspect local agent traces",
    summary: "Find the slowest step in a 50-span agent request in 0.58 ms.",
    primary: ["/docs#dashboard", "Set up the dashboard"],
    detail: "After registering a repository, configure local OTLP trace exporters and start the receiver. Restart the client, send a request and open the dashboard at http://127.0.0.1:7337/dashboard.",
    finding: findings.observability + " ClickHouse was faster on full scans of seven or thirty days.",
    links: [["/benchmarks#llm-observability", "Compare trace queries"]],
  },
];
