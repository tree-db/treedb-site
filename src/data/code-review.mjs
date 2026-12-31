// @ts-check
const repo = "https://github.com/tree-db/treedb-repo-mcp";

export const codeReviewLinks = {
  architectureDoc: `${repo}/blob/main/docs/code-review.md`,
  codexGuide: `${repo}/blob/main/docs/codex-code-review.md`,
  codexConfigExample: `${repo}/blob/main/examples/pr-review-demo/repos.codex.example.toml`,
  resultsDoc: `${repo}/blob/main/benchmarks/code-review/RESULTS.md`,
  benchSuite: `${repo}/tree/main/benchmarks/code-review`,
  reviewPagesDoc: `${repo}/blob/main/docs/review-pages.md`,
  githubAppDoc: `${repo}/blob/main/docs/github-app-and-webhooks.md`,
  demoKit: `${repo}/tree/main/examples/pr-review-demo`,
  trackerCost: `${repo}/issues/556`,
};

export const codeReviewWalkthrough = [
  {
    label: "1 · Pin commits",
    code: "review_context(repo, base_ref, ref, view?)",
    detail: "Overlay git diff-tree and git cat-file blobs in memory against the indexed base commit without re-indexing the repository on every push.",
  },
  {
    label: "2 · Pull impact",
    code: "16 KiB views + fleet impact",
    detail: "Pass view for <= 16 KiB same-repo pages (hunks, untouched callers, test gaps, CI workflows, code-linked notes), or omit view across mounted repos to include sibling-repo callers.",
  },
  {
    label: "3 · Verify & trace",
    code: "Single-pass + 2-phase follow-ups",
    detail: "Run a single-pass review from a Turn-0 <treedb-review-dossier> (or turn-1 MCP views), with up to two warm-session follow-up rounds on pi and codex (confirm then cross_file via max_followup_rounds = 2; codex exec resume on codex) to verify findings and trace untouched callers at head_sha.",
  },
  {
    label: "4 · Post or suppress",
    code: "head_sha line check",
    detail: "Verify exact line numbers at head_sha, post zero inline threads when a pull request is clean, and optionally forward fix notes to coding agents via TreeDB's MCP inbox (agent_message).",
  },
];

export const codeReviewHeadlineMetrics = [
  /** @type {const} */ (["279×–6,988×", "Smaller PR context than git grep + file reads (28.5–35.1 KB in 52–253 ms median across 3 repos, verified against exact commits)"]),
  /** @type {const} */ (["0% / 10% FP", "0 false positives on clean control PR treedb-repo-mcp#414 calling review_context; 10% (1/10) vs. 50–70% diff-only on a 10-clean-PR Claude CLI benchmark"]),
  /** @type {const} */ (["-39.7% spend", "Lower 2-PR billed cost vs. unbounded review_context ($0.06443 → $0.03885 on deepseek-v4.1-flash) by fetching 16 KiB paged views on turn 1"]),
  /** @type {const} */ (["8 CLI runners", "Self-hosted with pi, codex, codex-alpha (preview), claude, gemini, opencode, agy (Antigravity), or a custom read-only command"]),
];

/** @type {import("./table.ts").TableData} */
export const reviewSignalsTable = {
  caption: "Structural signals and 16 KiB paged views returned by review_context",
  stickyFirst: true,
  columns: ["Signal or view", "What TreeDB inspects before the model comments", "Coverage"],
  rows: [
    [
      [["strong", "7 paged views"], " (", ["code", "<= 16 KiB"], ")"],
      ["Same-repo ", ["code", "outline"], ", ", ["code", "evidence"], " (ranked caller/wrapper relations paired with verified source windows), ", ["code", "hunks"], ", ", ["code", "symbols"], ", ", ["code", "callers"], ", ", ["code", "tests"], ", and ", ["code", "memories"], " capped at 16,384 UTF-8 bytes so responses fit inside 20 KiB client inline windows"],
      "All indexed languages (same-repo)",
    ],
    [
      [["strong", "Untouched & sibling-repo callers"]],
      ["1–2 hop AST call sites in untouched files and unchanged functions inside edited files; omitting ", ["code", "view"], " in multi-repo mode adds cross-repository ", ["code", "fleet_impact"], " callers across mounted sibling repos"],
      "Single-repo & multi-repo fleets",
    ],
    [
      [["strong", "Package boundaries & public API"]],
      "Cross-package import deltas, exported API symbol flags, and before/after Mermaid package-boundary diagrams",
      "Module & package boundaries",
    ],
    [
      [["strong", "Test reachability & CI workflows"]],
      ["Changed functions and branches with no static test callers, paired with cached ", ["code", ".github/workflows/*.yml"], " PR vs. nightly gates to avoid duplicating CI errors"],
      "Static AST + GitHub Actions YAML",
    ],
    [
      [["strong", "Co-change history & duplicate helpers"]],
      "Files that historically change together in git history (forgotten-sibling hints) plus vector nearest-neighbor checks for near-duplicate helpers",
      "Git history + vector index",
    ],
    [
      [["strong", "Code-linked architectural notes"]],
      ["Project invariants and known review constraints anchored to file paths and symbols in TreeDB memory, flagged with ", ["code", "[STALE CODE]"], " (", ["code", "stale_code_warning"], ") when linked code changes at ", ["code", "head_sha"]],
      "TreeDB agent memory",
    ],
    [
      [["strong", "Opt-in Go static analyzers"]],
      ["Net-new ", ["code", "go vet"], " diagnostics, in-process ", ["code", "go/types"], " interface resolution, ", ["code", "-gcflags=-m"], " escape and inlining diffs, and resource-lifecycle leak checks"],
      "Go repositories (opt-in)",
    ],
  ],
};

/** @type {import("./table.ts").TableData} */
export const followupStagesTable = {
  caption: "Canonical single-pass review flow with Turn-0 dossier pre-gathering and up to two warm-session follow-up rounds on pi and codex (max_followup_rounds = 2)",
  stickyFirst: true,
  columns: ["Stage", "What happens", "Output & guardrails"],
  rows: [
    [
      [["strong", "Turn 0 · Pre-gather dossier"]],
      ["Before turn 1, the ", ["code", "pi"], " and ", ["code", "codex"], " harnesses assemble a deduplicated ", ["code", "<treedb-review-dossier>"], " from commit-pinned ", ["code", "review_context"], " signals and source windows"],
      ["Eliminates early discovery round-trips and stays within ", ["code", "<= 16 KiB"], " paged-view limits with zero ", ["code", ">20 KiB"], " output spills"],
    ],
    [
      [["strong", "Pass 1 · Single-pass audit"]],
      ["Inspect changed hunks, untouched callers, test-reachability gaps, and ", ["code", "[STALE CODE]"], " memories inside one read-only session"],
      ["Runs in parallel with CI (zero test execution); emits structured candidate findings grounded in ", ["code", "head_sha"]],
    ],
    [
      [["strong", "Follow-up 1 · confirm"]],
      ["Re-check candidate findings in the same warm cached session (", ["code", "pi"], " or ", ["code", "codex exec resume"], ") against exact code at ", ["code", "head_sha"]],
      ["Applies a structured delta to remove false positives and tighten file/line evidence; returning ", ["code", "review_confirmed: true"], " ends the review here"],
    ],
    [
      [["strong", "Follow-up 2 · cross_file (conditional)"]],
      ["When ", ["code", "confirm"], " leaves the review unconfirmed (", ["code", "review_confirmed: false"], "), trace untouched callers, callees, and adjacent boundary contracts at ", ["code", "head_sha"]],
      ["Skipped when ", ["code", "confirm"], " already confirms the review; reuses the warm prompt cache (", ["code", "max_followup_rounds = 2"], "), verifies exact ", ["code", "head_sha"], " lines, posts 0 inline threads on clean PRs, and can notify coding agents via ", ["code", "agent_message"]],
    ],
  ],
};

/** @type {import("./table.ts").TableData} */
export const codeReviewSystemsTable = {
  caption: "Single-PR context payload and median latency across three repositories (dedicated Linux NVMe host, 5 iterations, 0 drift errors)",
  stickyFirst: true,
  columns: [
    "Repository & commit range",
    { content: "Grep + file reads", align: "numeric" },
    { content: "Multi-call TreeDB", align: "numeric" },
    { content: "TreeDB review_context", align: "numeric" },
    "Reduction vs. grep + read",
  ],
  rows: [
    {
      cells: [
        [["strong", "tree-db/treedb-repo-mcp"], " (", ["code", "f344aaf..77afdf9"], ")"],
        "9.81 MB · 965.3 ms",
        "193.3 KB · 114.5 ms",
        [["strong", "35.1 KB (8,774 tok)"], " · ", ["strong", "105.6 ms"]],
        [["strong", "279.4× smaller"], " (-99.6%) · ", ["strong", "9.1× faster"], " (5.5× smaller vs. multi-call)"],
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "grafana/grafana#94942"], " (", ["code", "cbe1e7d..f3317b3"], ")"],
        "26.87 MB · 3,796.0 ms",
        "622.6 KB · 80.3 ms",
        [["strong", "28.5 KB (7,129 tok)"], " · ", ["strong", "52.0 ms"]],
        [["strong", "942.4× smaller"], " (-99.9%) · ", ["strong", "73.0× faster"], " (21.8× smaller vs. multi-call)"],
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "sentry/sentry-greptile#1"], " (", ["code", "7461867..8ab8814"], ")"],
        "217.66 MB · 22,357.6 ms",
        "186.7 KB · 84.4 ms",
        [["strong", "31.1 KB (7,788 tok)"], " · ", ["strong", "253.1 ms"]],
        [["strong", "6,987.7× smaller"], " (>99.98% cut) · ", ["strong", "88.3× faster"], " (6.0× smaller vs. multi-call)"],
      ],
      highlight: true,
    },
  ],
};

/** @type {import("./table.ts").TableData} */
export const codeReviewModelsTable = {
  caption: "Five-PR single-pass live comparison across model tiers vs. hosted GitHub Codex and CodeRabbit (n=5 tree-db org PR commits)",
  stickyFirst: true,
  columns: [
    "Reviewer & model",
    { content: "PRs finished", align: "numeric" },
    "Findings (verified / posted)",
    { content: "High-severity", align: "numeric" },
    "Median time & mean tokens (in / out)",
  ],
  rows: [
    {
      cells: [
        [["strong", "TreeDB + gpt-6.3-astra (medium)"], " (fast interactive)"],
        "5/5",
        [["strong", "10 / 10 verified (100%)"]],
        [["strong", "4"]],
        [["strong", "78.7 s"], " · 442k / 1,775"],
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "TreeDB + gpt-6.2-sol (medium)"], " (org daemon)"],
        "5/5",
        [["strong", "14 / 14 verified (100%)"]],
        "1",
        "133.1 s · 1,402k / 4,549",
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "TreeDB + gpt-6.2-sol (xhigh)"], " (deep audit)"],
        "5/5",
        [["strong", "19 / 19 verified (100%)"]],
        "2",
        "289.7 s · 2,028k / 11,137",
      ],
      highlight: true,
    },
    [
      "TreeDB + gpt-6-luna (high)",
      "5/5",
      "4 / 5 verified (80%, 1 out-of-diff FP on #480)",
      "1",
      "44.4 s · 308k / 1,553",
    ],
    [
      "TreeDB + gpt-6-luna (max)",
      "4/5 (1 timeout at 600 s on #480)",
      "10 / 10 verified (100% on 4 finished PRs)",
      "2",
      "406.7 s · 948k / 20,659",
    ],
    [
      "GitHub Codex (hosted, no TreeDB)",
      "5/5",
      "4 exact-head valid (100%; 9 across all pushes)",
      "0",
      "~60–120 s · hosted",
    ],
    [
      "CodeRabbit (hosted, no TreeDB)",
      "5/5",
      "7 exact-head threads (32 all pushes; 78% Minor, precision unreported)",
      "1 (7 Major+ all pushes)",
      "~120–240 s · hosted",
    ],
  ],
};

/** @type {import("./table.ts").TableData} */
export const codeReviewCostTable = {
  caption: "Combined 2-PR provider-billed cost and bug retention across treedb#490 (2 required core bugs) + clean control treedb-repo-mcp#414",
  stickyFirst: true,
  columns: [
    "Configuration & commit",
    { content: "2-PR requests", align: "numeric" },
    { content: "2-PR cached tokens", align: "numeric" },
    { content: "2-PR billed cost", align: "numeric" },
    "Verified MCP calls, >20 KiB spills & gate outcome",
  ],
  rows: [
    [
      ["Unbounded baseline (", ["code", "2720ec6"], " · ", ["code", "deepseek-v4.1-flash"], " low)"],
      "48",
      "4,018,048",
      "$0.06443",
      "64/64 verified MCP calls, 3 spills. Reference pass: caught 2/2 required bugs on #490 with 0 false positives on #414.",
    ],
    [
      ["Outline-only truncation + cached span reuse (", ["code", "08b858e5"], " · ", ["code", "deepseek-v4.1-flash"], " low)"],
      "31",
      "1,695,232 (-57.8%)",
      "$0.02457 (-61.9%)",
      "50/52 verified MCP calls, 0 spills. Held back: run 1 missed an encoding-downgrade bug in vacuum_online.go despite lines 3140–3500 being visible, and 0 of 3 repeats retained both required bugs together.",
    ],
    [
      ["Optional ", ["code", "view=\"evidence\""], " without prompt step (", ["code", "1d4846a"], " · ", ["code", "deepseek-v4.1-flash"], " low)"],
      "37",
      "2,447,488 (-39.1%)",
      "$0.03585 (-44.4%)",
      "83/84 verified MCP calls, 0 spills. Held back: the model stayed on view=\"outline\" and never called view=\"evidence\", missing the unguarded root-options wrapper bug.",
    ],
    {
      cells: [
        [["strong", "Parallel outline + evidence on turn 1"], " (", ["code", "300a998"], " · ", ["code", "deepseek-v4.1-flash"], " low)"],
        [["strong", "32 (-33.3%)"]],
        [["strong", "2,495,232 (-37.9%)"]],
        [["strong", "$0.03885 (-39.7%)"]],
        [["strong", "70/70 verified MCP calls, 0 spills. Passed:"], " caught 2/2 required bugs on #490 and 0 false positives on #414; 88% of cache savings came from fewer turns."],
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "Cold 3-pair stability check on deepseek-v3.2"], " (", ["code", "3b0053f"], " · low)"],
        "34.7 mean (-27.8%)",
        "2,407,247 mean (-40.1%)",
        "$0.05683 mean (-11.8% vs. row 1)",
        "152/160 verified MCP calls across all 6 runs (104/104 on 3× #490; 8 malformed range calls caught locally on 3× #414), 0 spills. On #490 alone: 25.0 mean requests (-34.2%), 2,172,928 mean cached tokens (-43.0%), OpenRouter provider-route price swing $0.027–$0.065, and 2/3 runs retaining both bugs (0 false positives across 3/3 #414 runs).",
      ],
      highlight: true,
    },
  ],
};

/** @type {import("./table.ts").TableData} */
export const codeReviewPregatherTable = {
  caption: "Single-pass pre-gathered turn-0 dossier vs. unprimed turns and 3-way parallel file sharding (low reasoning effort, 0 output spills across all runs)",
  stickyFirst: true,
  columns: [
    "Model & context mode",
    "Clean control (treedb-repo-mcp#414)",
    "Hard PR (treedb#490, 3 known bugs)",
    "Holdout PR (treedb-repo-mcp#416, 2 known bugs)",
    "Comparison vs. unprimed turns",
  ],
  rows: [
    {
      cells: [
        [["strong", "mistral-5-nano · pre-gathered dossier"], " (lowest-cost open-weight)"],
        "0 FP · 21 s · 5 req · $0.0031 (0 MCP err)",
        [["strong", "3/3 bugs"], " · 225 s · 35 req · $0.0382"],
        [["strong", "2/2 bugs + extra flush bug"], " · $0.0216 (0 MCP err)"],
        "Lifted #490 recall from 1/3 to 3/3 bugs at lower cost than unprimed turns ($0.0447, 258 s)",
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "deepseek-v4.1-flash · pre-gathered dossier"]],
        "0 FP · 17 s · 5 req · $0.0087",
        "Caught vacuum loop defect · 218 s · 632k cache",
        "76 s · 17 req · $0.0105 (0 MCP err; bug count unscored)",
        "Finished #490 with a verified defect instead of hitting the 300 s unprimed timeout",
      ],
      highlight: true,
    },
    [
      [["strong", "gpt-6.3-astra (OAuth) · pre-gathered dossier"]],
      "Not included in latency check",
      "38 s · 6 req · 107k cache (latency check; bugs unscored)",
      "16 s · 3 req · 33k cache (0 MCP err; bugs unscored)",
      "Fastest low-effort interactive loop (OAuth subscription, no per-call USD billing)",
    ],
    [
      "3-way parallel file sharding (opt-in, OpenRouter low-effort)",
      "Not needed on small PRs",
      "$0.0653–$0.0783 (1.7×–2.1× vs. $0.0382 mistral-5-nano dossier)",
      "Not needed on small PRs",
      "Cost 2.6×–3.7× more across 4–7 file PRs due to 3× cold-prefix duplication and repeated cross-file lookups; reserve for very large PRs",
    ],
  ],
};

// Retained intact for src/pages/agent-benchmarks.astro prose references (#556, #560, Phase A #588, Phase B #590/#592, PREGATHER=1).
/** @type {import("./table.ts").TableData} */
export const costForensicsTable = {
  caption: "Matched Billed-USD & Prefix-Cache Gate Progression (#556 / #560 · treedb#490 + clean control #414)",
  stickyFirst: true,
  columns: [
    "Iteration & Commit",
    { content: "Model Reqs", align: "numeric" },
    { content: "Cached Input", align: "numeric" },
    { content: "Billed USD", align: "numeric" },
    { content: "Verified MCP / Spills", align: "numeric" },
    "Gate Verdict & Empirical Finding",
  ],
  rows: [
    [
      "Baseline (2720ec6 + pi-treedb@0.3.1 · deepseek-v4.1-flash low)",
      "48",
      "4,018,048",
      "$0.06443",
      "64/64 · 3 spills",
      "Reference (#490 2/2 required defects, #414 0 FP; last 8 turns drove 33.1% of cache reads)",
    ],
    [
      "#561 (08b858e5 · outline + reuse)",
      "31",
      "1,695,232 (-57.8%)",
      "$0.02457 (-61.9%)",
      "50/52 · 0 spills",
      "FAIL (held): missed mixed_encoding_downgrade with lines 3140–3500 visible (0/3 repeats retained both required defects). Proved visibility is not recall.",
    ],
    [
      "Phase 2 (1d4846a · added view=evidence)",
      "37",
      "2,447,488 (-39.1%)",
      "$0.03585 (-44.4%)",
      "83/84 · 0 spills",
      "FAIL (held): missed recoverable_user_root_options because the model never invoked view=evidence. Proved existence is not activation.",
    ],
    {
      cells: [
        [["strong", "Phase A (#588 @ 300a998 · Turn-1 outline+evidence)"]],
        [["strong", "32 (-33.3%)"]],
        [["strong", "2,495,232 (-37.9%)"]],
        [["strong", "$0.03885 (-39.7%)"]],
        [["strong", "70/70 · 0 spills"]],
        [["strong", "PASS (review_cost.py exit 0):"], " 2/2 required defects on #490, 0 FP on #414; 88% of cache savings came from fewer turns."],
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "Phase B (#590/#592 @ 3b0053f · 3× cold, deepseek-v3.2 low)"]],
        [["strong", "34.7 pair (-27.8%) · 25.0 #490 (-34.2%)"]],
        [["strong", "2,407,247 pair (-40.1%) · 2,172,928 #490 (-43.0%)"]],
        "$0.05683 pair (-11.8%; #490 route swing $0.027–$0.065)",
        [["strong", "152/160 (#490 104/104) · 0 spills"]],
        "6/6 invoked outline+evidence, 0 FP (#414 3/3 clean; 8 local validator catches), 2/3 full-pair recall on #490 (3/4 incl. Phase A, vs. 0/3 pre-Phase A).",
      ],
      highlight: true,
    },
  ],
};

/** @type {import("./table.ts").TableData} */
export const pregatherTable = {
  caption: "Turn-0 Pre-Gather (PREGATHER=1) vs. PREGATHER=0 vs. 3-Shard Parallel (#634 / #724 · base_sha-indexed #414, #490, #416)",
  stickyFirst: true,
  columns: ["Model / Strategy (low effort)", "Clean #414", "Hard #490 (3 defects)", "Unseen #416 (2 golden)", "Verdict"],
  rows: [
    {
      cells: [
        [["strong", "mistral-5-nano · PREGATHER=1"], " (default)"],
        "21 s · 5 req · $0.0031 (0 FP)",
        [["strong", "3/3 real defects"], " · 225 s · $0.0382"],
        [["strong", "2/2 + flush bug"], " · $0.0216 (0 err)"],
        "Winner: lifted #490 recall from 1/3 -> 3/3 at lower cost than PREGATHER=0 ($0.0447)",
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "deepseek-v4.1-flash · PREGATHER=1"]],
        "17 s · 5 req · $0.0087 (0 FP)",
        "218 s · 632k cache (vs. 300 s timeout)",
        "76 s · 17 req · $0.0105 (0 err)",
        "Eliminated #490 300 s timeout seen under PREGATHER=0",
      ],
      highlight: true,
    },
    [
      [["strong", "gpt-6.3-astra (OAuth) · PREGATHER=1"]],
      "—",
      "38 s · 6 req · 107k cache",
      "16 s · 3 req · 33k cache (0 err)",
      "Fastest & leanest low-effort interactive loop",
    ],
    [
      "3-Shard Parallel (review_sharded.py)",
      "—",
      "$0.0653–$0.0783 (1.7×–2.1× vs. $0.0382)",
      "—",
      "Negative result (2.6×–3.7× costlier across 4–7 file PRs from 3× cold prefix + cross-file duplication); opt-in only for huge PRs",
    ],
  ],
};

/** @type {import("./table.ts").TableData} */
export const scopeBoundaryTable = {
  caption: "Operational scope, language depth, and unpublished benchmark boundaries",
  stickyFirst: true,
  columns: ["Area", "What runs today", "Scope limit"],
  rows: [
    [
      [["strong", "Test execution"]],
      "Never executes repository tests during code review",
      "Reviews stay fast, read-only, and parallel with CI; static test-reachability signals flag uncovered changed functions and branches instead of booting test sandboxes.",
    ],
    [
      [["strong", "Language support"]],
      "Multi-language AST & call-graph overlays; Go-first deep static analyzers",
      ["Commit-pinned AST overlays cover Go, Rust, Python, TypeScript, JavaScript, Java, C, and C++. Deeper type, escape, and vet analyzers (", ["code", "go vet"], ", ", ["code", "go/types"], ", ", ["code", "-gcflags=-m"], ") are Go-only, and non-Go pull requests include an explicit Developer Preview capability notice."],
    ],
    [
      [["strong", "Offline benchmark sweeps"]],
      "20-PR Martian pilot and paired billed-USD evaluations published on /benchmarks",
      "The 20-PR Martian offline code review pilot and paired cost evaluations are published on /benchmarks, while the full 50-PR Martian offline sweep and the 15-PR memory-drift sweep have not yet been published.",
    ],
    [
      [["strong", "Production telemetry"]],
      ["Continuous self-hosted ", ["code", "[auto_review]"], " on ", ["code", "github.com/tree-db/*"]],
      ["Dogfooded on our own Go and Astro/TypeScript repositories (", ["code", "pi"], " + ", ["code", "gpt-6.2-sol"], " medium with ", ["code", "max_followup_rounds = 2"], " alongside hosted Codex and CodeRabbit); external customer telemetry is not aggregated because deployments run self-hosted."],
    ],
  ],
};

/** @type {import("./table.ts").TableData} */
export const codexVsPiTable = {
  caption: "Three ways to run TreeDB grounded PR code review with OpenAI Codex or Pi",
  stickyFirst: true,
  columns: ["Mode", "Auth & billing", "Context & follow-up rounds", "Operations & traces"],
  rows: [
    {
      cells: [
        [["strong", "Codex CLI (interactive)"], " (", ["code", "--profile=review"], ")"],
        ["ChatGPT Plus/Pro/Team/Enterprise OAuth via ", ["code", "codex login"], " (existing plan quota, $0 API bill) or pay-as-you-go ", ["code", "OPENAI_API_KEY"], " / ", ["code", "CODEX_API_KEY"]],
        ["Wired via ", ["code", "treedb-repo-mcp setup --client codex"], "; calls commit-pinned ", ["code", "review_context"], " over local MCP using the bundled ", ["code", "treedb-code-review"], " skill"],
        "On-demand in your terminal or editor; no background daemon required",
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "Codex daemon"], " (", ["code", 'runner = "codex"'], ")"],
        ["Same ChatGPT subscription OAuth (", ["code", "codex login"], " in ", ["code", "~/.codex/auth.json"], ") or ", ["code", "OPENAI_API_KEY"], " / ", ["code", "CODEX_API_KEY"], " (", ["code", "runner_provider"], " ignored)"],
        ["Turn-0 ", ["code", "<treedb-review-dossier>"], " + up to 2 warm-session ", ["code", "codex exec resume"], " follow-ups (", ["code", "confirm"], " → ", ["code", "cross_file"], ", ", ["code", "max_followup_rounds = 2"], ") inside ", ["code", "-s read-only"]],
        ["Self-hosted PR polling or GitHub App webhooks; managed locally at ", ["code", "/dashboard?view=reviews"]],
      ],
      highlight: true,
    },
    {
      cells: [
        [["strong", "Pi daemon"], " (", ["code", 'runner = "pi"'], ")"],
        ["ChatGPT/OpenAI OAuth via ", ["code", 'runner_provider = "openai-codex"'], " or pay-as-you-go API key for any supported provider (Anthropic, OpenRouter, Google, etc.)"],
        ["Turn-0 ", ["code", "<treedb-review-dossier>"], " + up to 2 warm-session ", ["code", "confirm"], " → ", ["code", "cross_file"], " follow-ups (", ["code", "max_followup_rounds = 2"], ")"],
        ["Managed at ", ["code", "/dashboard?view=reviews"], " + correlated OTLP/Pi trace waterfalls in ", ["code", "traces-db"]],
      ],
      highlight: true,
    },
  ],
};

export const codexInteractiveSetup = [
  "# 1. Sign in with ChatGPT Plus/Pro/Team/Enterprise (or export OPENAI_API_KEY / CODEX_API_KEY)",
  "codex login",
  "",
  "# 2. Register and sync your repo, then wire Codex MCP + the bundled treedb-code-review skill",
  'treedb-repo-mcp repo add "$(pwd)"',
  "treedb-repo-mcp sync --config ~/.config/treedb-mcp/repos.toml",
  "treedb-repo-mcp setup --client codex",
  "",
  "# Optional: append \"--profile=review\" to [mcp_servers.treedb] args in ~/.codex/config.toml",
  "# to limit Codex to the compact read-only review toolset (10 single-repo / 11 multi-repo tools):",
  '#   args = ["mcp", "--config", "<home>/.config/treedb-mcp/repos.toml", "--profile=review"]',
  "",
  "# 3. In Codex CLI, invoke the bundled treedb-code-review skill on your commit range:",
  '#    "Use treedb-code-review to review <OWNER/REPO> from <BASE_SHA> to <HEAD_SHA>."',
].join("\n");

export const codexReviewConfig = [
  "# Extends an existing repos.toml that already has >= 1 registered [[repos]] entry",
  'http_addr = "127.0.0.1:7337" # or pass --http 127.0.0.1:7337 when starting the daemon',
  "allow_repo_admin = true # required for org_discovery auto-mount and POST /api/auto-reviews/run",
  "",
  "# Polling works out of the box with gh auth token / GITHUB_TOKEN (no public tunnel required).",
  "# For org-scale quotas + instant webhook triggers, add [github_auth] and webhook_secret_env.",
  "",
  "[auto_review]",
  "enabled = true",
  'mode = "shadow" # verify on /dashboard?view=reviews, then switch to "comment"',
  'allowlist = ["github.com/<your-org>/*"]',
  'poll_interval = "60s"',
  "max_concurrency = 2",
  'runner = "codex" # uses codex login OAuth or OPENAI_API_KEY / CODEX_API_KEY',
  'runner_effort = "medium" # low | medium | high | xhigh',
  'mcp_profile = "review"',
  "org_discovery = true",
  'pipeline_mode = "single"',
  "max_followup_rounds = 2 # Turn-0 dossier + up to 2 warm codex exec resume follow-ups (confirm -> cross_file)",
].join("\n");

export const githubAppReviewConfig = [
  "# Extends an existing repos.toml that already has >= 1 registered [[repos]] entry",
  "allow_repo_admin = true # required for org_discovery auto-mount and POST /api/auto-reviews/run",
  "",
  "[github_auth]",
  'mode = "github_app"',
  "app_id = 123456",
  "installation_id = 98765432",
  'private_key_file = "/home/<user>/.config/treedb-mcp/github-app.pem" # absolute path (or use private_key_env)',
  "",
  "[auto_review]",
  "enabled = true",
  'mode = "shadow" # verify on /dashboard?view=reviews, then switch to "comment"',
  'allowlist = ["github.com/<your-org>/*"]',
  'poll_interval = "15m" # recurring discovery poll interval (webhooks trigger immediately between polls)',
  'webhook_secret_env = "TREEDB_GITHUB_WEBHOOK_SECRET"',
  "max_concurrency = 2",
  'runner = "pi" # pi | codex-alpha | codex | claude | gemini | opencode | agy | command',
  'runner_provider = "openai-codex"',
  'runner_model = "gpt-6.2-sol"',
  'runner_effort = "medium"',
  'mcp_profile = "review"',
  "org_discovery = true",
  'pipeline_mode = "single" # replace any legacy pipeline_mode = "multipass"',
  "# max_followup_rounds = 2 # Turn-0 dossier + up to 2 warm follow-ups (confirm -> cross_file) on pi and codex",
  "# static_analysis_enabled = true",
].join("\n");
