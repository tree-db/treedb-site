// @ts-check
const repo = "https://github.com/tree-db/treedb-repo-mcp";

export const codeReviewLinks = {
  architectureDoc: `${repo}/blob/main/docs/code-review.md`,
  resultsDoc: `${repo}/blob/main/benchmarks/code-review/RESULTS.md`,
  benchSuite: `${repo}/tree/main/benchmarks/code-review`,
  reviewPagesDoc: `${repo}/blob/main/docs/review-pages.md`,
  githubAppDoc: `${repo}/blob/main/docs/github-app-and-webhooks.md`,
  demoKit: `${repo}/tree/main/examples/pr-review-demo`,
  trackerWave5: `${repo}/issues/428`,
  trackerGen2: `${repo}/issues/536`,
  trackerCost: `${repo}/issues/556`,
  trackerGate: `${repo}/issues/560`,
};

export const codeReviewWalkthrough = [
  {
    label: "1 · Overlay",
    code: "review_context(base, head)",
    detail: "git diff-tree + git cat-file overlay at exact base_ref/ref (52–253 ms p50 workflow with batched caller fetch, drift: false, zero per-PR re-indexing).",
  },
  {
    label: "2 · Signals",
    code: "7 paged views <= 16 KiB",
    detail: "Untouched callers (same-file, cross-file, cross-repo), boundary diffs, test-reachability, CI gates, co-change siblings, clones, and [STALE CODE] memories.",
  },
  {
    label: "3 · Reason",
    code: "Pass 1 -> Pass 2 -> Defender",
    detail: "Pass 1 Decompose & Claim Ledger -> Pass 2 Failure-Mode & Conceptual Test Audit -> Pass 3 Adversarial Static Defender that disproves false positives.",
  },
  {
    label: "4 · Ground",
    code: "head_sha + traces-db",
    detail: "Zero test execution, 0 inline threads on clean PRs, optional Mermaid architecture diff, Agent Remediation Packets, and correlated Pi/MCP traces.",
  },
];

export const codeReviewHeadlineMetrics = [
  /** @type {const} */ (["279×–6,988×", "Smaller PR context workflow vs. grep/read (28.5–35.1 KB in 52–253 ms p50, 0 drift)"]),
  /** @type {const} */ (["50–70% → 10%", "Wave 2 clean-PR FP drop (arm2/arm3 local config; 0% on targeted Wave 5 & #556 controls)"]),
  /** @type {const} */ (["-39.7% USD", "Phase A actual provider spend cut via 16 KiB view=evidence + Turn-1 parallel kickoff"]),
  /** @type {const} */ (["8 harnesses", "pi, codex-alpha, codex, claude, gemini, opencode, agy, and custom command"]),
];

/** @type {import("./table.ts").TableData} */
export const reviewSignalsTable = {
  caption: "Commit-exact review_context signals and 16 KiB paged views (zero test execution)",
  stickyFirst: true,
  columns: ["Signal / View", "What TreeDB computes deterministically", "Source / Issue"],
  rows: [
    [
      [["strong", "7 paged views"], " (", ["code", "<= 16 KiB"], ")"],
      "outline, evidence (ranked caller/wrapper relations + verified exact source), hunks, symbols, callers, tests, memories",
      "review_page.go · #568, #629",
    ],
    [
      [["strong", "Untouched & same-file callers"]],
      "1–2 hop AST callers across untouched files, unchanged call sites inside changed files, and mounted sibling repos (fleet impact)",
      "#433, #549, #566",
    ],
    [
      [["strong", "Boundary diff & public API"]],
      "Cross-package boundary delta, public-API symbol flags, and Before/After Mermaid package-boundary diff",
      "#537, #551",
    ],
    [
      [["strong", "Static test-reachability & CI topology"]],
      "Uncovered changed symbols/branches plus cached .github/workflows/*.yml PR vs. nightly CI gates (suppresses CI-duplicate noise)",
      "#538, #539",
    ],
    [
      [["strong", "Co-change siblings & semantic clones"]],
      "Evolutionary git co-change forgotten-sibling hints and TreeDB vector nearest-neighbor duplicate-helper detection",
      "#547, #548",
    ],
    [
      [["strong", "Living Invariant Twin & [STALE CODE]"]],
      "Symbol- and path-anchored architectural invariants plus Defender guard memories, drift-checked automatically against head_sha",
      "#544, #546",
    ],
    [
      [["strong", "Go-first opt-in StaticAnalyzer"]],
      "Net-new go vet diff, zero-subprocess go/types interface disambiguation, -gcflags=-m escape/inlining diff, and resource-lifecycle taint",
      "#540, #541, #550, #632",
    ],
  ],
};

/** @type {import("./table.ts").TableData} */
export const multipassStagesTable = {
  caption: "Gen-2 multi-pass review architecture (pipeline_mode = \"multipass\", per-pass model/effort routing)",
  stickyFirst: true,
  columns: ["Stage", "Role", "Key Output & Guardrails"],
  rows: [
    [
      [["strong", "Turn-0 Dossier"]],
      "Pre-gather verified outline, hunks, and evidence before model turn 1 (pi harness)",
      "Eliminates blind tool-call fan-out and mid-sync drift; preserves append-only prefix caching (#724, #829)",
    ],
    [
      [["strong", "Pass 1 · Decompose"]],
      "Group PR into 3–6 semantic Change Layers and build a verifiable PR Claim Ledger",
      "Strict <untrusted_pr_content> delimiters; fast structured JSON suitable for low-cost models (#543)",
    ],
    [
      [["strong", "Pass 2 · Audit"]],
      "Failure-mode rubric (concurrency, state-machine, failure containment) & conceptual test audit",
      "Schema v2 cross-file evidence chains, blast_radius, MISSING_TEST_PREDICTED_FAIL / MISSING_BOUNDARY_TEST (#542, #543)",
    ],
    [
      [["strong", "Pass 3 · Adversarial Defender"]],
      "Tries to disprove every candidate at head_sha via code_graph, get_file_context, and cached ci_gates",
      "Zero-cost skip on clean PRs; verdicts UPHOLD_VERIFIED_STATIC, UPHOLD_INFERRED, or DISPROVED; retains guard memories (#544)",
    ],
    [
      [["strong", "Grounded Posting & Remediation"]],
      "Exact head_sha line verification, dedup marker, Mermaid diff, and agent_message packet",
      "0 inline threads on clean PRs; optional Agent Remediation Packet for active coding agents (#551)",
    ],
  ],
};

/** @type {import("./table.ts").TableData} */
export const costForensicsTable = {
  caption: "Matched Billed-USD & Prefix-Cache Gate Progression (#556 / #560 · treedb#490 + clean control #414)",
  stickyFirst: true,
  columns: [
    "Iteration & Commit",
    { content: "Model Reqs", align: "numeric" },
    { content: "Cached Input", align: "numeric" },
    { content: "Billed USD", align: "numeric" },
    { content: "Verified / Spills", align: "numeric" },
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
      "$0.0653–$0.0783 (2.6×–3.7× costlier)",
      "—",
      "Negative result on 4–7 file PRs (3× cold prefix + cross-file duplication); opt-in only for huge PRs",
    ],
  ],
};

/** @type {import("./table.ts").TableData} */
export const scopeBoundaryTable = {
  caption: "Design invariants and explicit evaluation boundaries",
  stickyFirst: true,
  columns: ["Area", "Current State", "Explicit Boundary / Caveat"],
  rows: [
    [
      [["strong", "Test execution"]],
      "Strictly zero test execution inside code review",
      "TreeDB stays fast, read-only, and parallel with CI; predicts MISSING_TEST_PREDICTED_FAIL instead of blocking on test sandboxes.",
    ],
    [
      [["strong", "Language support"]],
      "Go-first deep static analysis; multi-language AST/LLM review",
      "AST overlays cover Go, Rust, Python, TS, JS, Java, C, C++. Deep go vet / go/types / -gcflags=-m analyzers are Go-first; non-Go repos receive an explicit Developer Preview notice.",
    ],
    [
      [["strong", "Gen-2 qualification & N=50"]],
      "Harnesses & manifests merged and validated (93 unit tests)",
      "All 15 Gen-2 PRs (#537–#551) and qualify_n8.json (#545) are merged on main, but a live arm4 vs. arm6/arm7 qualification sweep and full N=50 Martian run have not yet been published.",
    ],
    [
      [["strong", "Production dogfooding"]],
      "Continuous [auto_review] across github.com/tree-db/*",
      "Runs pi + gpt-6.2-sol (medium) with Turn-0 dossier, GitHub App auth, HMAC webhooks, ETag caching, quota governor, and traces-db correlation alongside Codex and CodeRabbit.",
    ],
  ],
};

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
  'mode = "shadow" # verify on /dashboard/operations, then switch to "comment"',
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
  '# pipeline_mode = "multipass"',
  "# retain_defender_guards = true",
  "# static_analysis_enabled = true",
].join("\n");
