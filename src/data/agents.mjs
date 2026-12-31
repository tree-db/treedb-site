// @ts-check
const repo = "https://github.com/tree-db/treedb-repo-mcp";
const revision = "94bd6878e2353ad000dcf4ba42ad65e2489ab9a1";
const directory = "benchmarks/agent-evals";
export const evaluationSource = `${repo}/tree/${revision}/${directory}`;
export const codeReviewRelease = `${repo}/releases/tag/v0.20.0`;
export const codeReviewTracker = `${repo}/issues/428`;

// Paired pilot summary retained for /benchmarks#agent-results (no Pylint narrative).
const total = 20;
const baseline = { label: "Grep and file reads", hits: 10, mean: "53,762", perHit: "107,524" };
const scoped = { label: "TreeDB with issue handoff", hits: 15, mean: "58,638", perHit: "78,184" };

/** @param {number} before @param {number} after @param {number} count */
function pairedResults(before, after, count) {
  const basePct = 100 * before / count;
  const resPct = 100 * after / count;
  const gain = resPct - basePct;
  return {
    baselineHits: before, resultHits: after, total: count,
    before: `${before} / ${count} (${basePct.toFixed(1)}%)`,
    after: `${after} / ${count} (${resPct.toFixed(1)}%)`,
    gain: gain === 0 ? "Tie" : `${gain > 0 ? "+" : ""}${gain.toFixed(1)} pp`,
  };
}

export const agentResults = {
  swe: {
    ...pairedResults(baseline.hits, scoped.hits, total),
    baselineMean: baseline.mean, handoffMean: scoped.mean,
    meanTokens: `${baseline.mean} → ${scoped.mean}`, perHit: `${baseline.perHit} → ${scoped.perHit}`, tokens: "-27.3%",
  },
  orca: pairedResults(12, 20, 23),
  tokenDiet: pairedResults(6, 7, 8),
  claude: pairedResults(2, 2, 3),
};

export const tokenCosts = [baseline, scoped].map(({ label, mean, perHit }) =>
  /** @type {const} */ ([label, mean, perHit]));

export const intro = {
  benefit: "Commit-exact code search, self-healing memory, automated PR code review, sub-ms trace observability, docs/OKF and multi-agent coordination—in one self-hosted binary for your IDE and GitHub org.",
  platform: "Self-hosted CLI and MCP server for macOS and Linux · v0.22.0",
  clients: "Works with Codex, Claude Code, Cursor, Gemini, OpenCode, Pi and Antigravity",
};

export const pillars = [
  {
    kicker: "01 · Code search",
    title: "Commit-exact search & 4 GiB index",
    detail: "Fail-closed ref=\"HEAD\" overlays, AST call graphs and cross-repo routes. Only tool of 5 to finish indexing both Kubernetes (32k) and Linux (97k files) inside 4 GiB RAM (2.7 ms cold p50 vs. 167 ms XERJ).",
    href: "/benchmarks#agent-suites",
    linkLabel: "Compare 5 indexers →",
  },
  {
    kicker: "02 · Agent memory",
    title: "Self-healing memory & handoffs",
    detail: "Link invariants and branch handoffs to linked_paths and linked_symbols with automatic stale_code_warning drift checks. Lifted SWE-bench file hits from 10/20 to 15/20 (-27.3% tokens/match) and ORCA-Bench from 12/23 to 20/23.",
    href: "/use-cases#agent-memory",
    linkLabel: "Memory & handoffs →",
  },
  {
    kicker: "03 · PR code review",
    title: "IDE & autonomous org PR review",
    detail: "Commit-exact review_context workflow (52–253 ms p50, 279×–6,988× smaller payload), single-pass pi review with Turn-0 dossier pre-gathering and confirm → cross_file follow-up rounds, and 8-harness [auto_review] with GitHub App webhooks alongside Codex and CodeRabbit.",
    href: "/code-review",
    linkLabel: "Explore PR code review →",
  },
  {
    kicker: "04 · Traces, docs & fleet",
    title: "0.58 ms OTLP traces, OKF & leases",
    detail: "Local OTLP trace receiver (0.577 ms 50-span lookup vs. 6.742 ms ClickHouse), PDFs/Office/OKF v0.3 packs (0.9524 Recall@1, --remote-range), and multi-agent coordination (agent_activity, agent_lease) + /dashboard?view=reviews.",
    href: "/docs#dashboard",
    linkLabel: "Dashboard & traces →",
  },
];

// Real live PR catch on tree-db/treedb-site#152 verified cross-repo against tree-db/treedb-repo-mcp@88cb1c6.
export const example = {
  title: "Catch cross-repo bugs in one review_context call",
  answer: "On treedb-site#152, TreeDB caught a HIGH sandbox-bypass bug that both hosted Codex and CodeRabbit missed—by verifying the PR against treedb-repo-mcp@88cb1c6 in a sibling repository.",
  steps: [
    {
      label: "1 · Context",
      code: "review_context(base, head)",
      href: codeReviewRelease,
      detail: "One commit-exact MCP call returns touched symbols, untouched callers and tests in 52–253 ms (28.5–35.1 KB, zero drift).",
    },
    {
      label: "2 · Verify",
      code: "treedb-repo-mcp@88cb1c6",
      href: `${repo}/blob/88cb1c6/internal/autoreview/harness.go#L190-L245`,
      detail: "Checked codexHarness.BuildCommand across repos and proved the copyable flag disabled the default -s read-only sandbox.",
    },
    {
      label: "3 · Catch",
      code: "treedb-site#152 · HIGH",
      href: "https://github.com/tree-db/treedb-site/pull/152#pullrequestreview-6345886394",
      detail: "Posted a grounded inline security review in 47.8 s—caught by all 5 TreeDB model/effort configs, missed by Codex & CodeRabbit.",
    },
  ],
};

export const reviewSpecimen = {
  repo: "tree-db/treedb-site#152",
  file: "src/content/use-cases-examples.ts:37",
  severity: "HIGH · security",
  title: "Preserve the read-only sandbox for automated PR reviews",
  diffLines: [
    { kind: "ctx", num: "35", text: '  runner = "codex-alpha"' },
    { kind: "ctx", num: "36", text: '  runner_model = "gpt-6.3-astra"' },
    { kind: "add", num: "37", text: '+ runner_args = ["--dangerously-bypass-approvals-and-sandbox", "-c", "model_reasoning_effort=\\"medium\\""]' },
  ],
  body: "codexHarness.BuildCommand in treedb-repo-mcp@88cb1c6 explicitly treats this flag as a sandbox override and omits -s read-only while reviewing untrusted PR content.",
  suggestion: "Remove the bypass flag to retain the harness’s default read-only sandbox and start in shadow mode.",
  telemetry: "47.8 s · 0 commit drift · verified across 2 repos · caught by 5/5 TreeDB configs",
  href: "https://github.com/tree-db/treedb-site/pull/152#pullrequestreview-6345886394",
};

export const highlights = [
  /** @type {const} */ (["279×–6,988×", "Smaller PR context vs. grep/read (28.5–35.1 KB, 52–253 ms p50)"]),
  /** @type {const} */ (["15/20 vs. 10/20", "SWE-bench file hits with memory handoff (-27.3% tokens/match)"]),
  /** @type {const} */ (["14 (0 FP) vs. 4", "Verified bugs on older gpt-6.2-sol (medium) vs. hosted Codex (5 PRs)"]),
  /** @type {const} */ (["0.577 ms", "Local 50-span OTLP trace lookup vs. 6.742 ms ClickHouse (11.7×)"]),
];

export const ablationSummary = {
  scope: "5 live tree-db/* PR commits (#256, #247, #480, #478, #152) on host185 with identical review_context + --profile=review.",
  headline: "Stronger catches across model tiers—not just the newest model. Across 5 live PRs, all 14 findings reported by TreeDB with older gpt-6.2-sol (medium) were verified (100% precision, 0 FP; recall not measured), versus hosted Codex’s 4 exact-head findings (9 across pushes) and CodeRabbit’s 7 exact-head threads (32 across pushes; 78% Minor nits).",
  pareto: "gpt-6.3-astra (medium) is the fast always-on default (all 10 findings verified, 0 FP, 4 HIGH bugs, 78.7 s median, 442k input tok). gpt-6.2-sol (xhigh) is the deepest audit mode (all 19 findings verified, 0 FP, 289.7 s median).",
  caveat: "Sample size n=5 live org PRs. Counts reflect verified findings posted (precision, not a fixed ground-truth recall denominator). Hosted Codex and CodeRabbit report exact-head threads alongside all-push PR totals. gpt-6-luna (max) timed out at 600 s on #480; gpt-6-luna (high) emitted 1 out-of-diff FP on #480.",
};
