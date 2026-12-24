export const traceCommand = [
  "# After registering a repository, configure local trace exporters",
  "treedb-repo-mcp setup --emit-otlp",
  "# Run the receiver in the foreground",
  "treedb-repo-mcp daemon --config ~/.config/treedb-mcp/repos.toml --otlp-http --http 127.0.0.1:7337",
].join("\n");

// Run each script from the repository root. Both use the installed CLI on PATH.
export const demoSource = "https://github.com/tree-db/treedb-repo-mcp";
export const demoCheckout = `git clone ${demoSource}\ncd treedb-repo-mcp`;
export const demos = [
  {
    title: "Match one customer across different records",
    code: "./examples/customer-rag-demo/run_demo.sh",
    href: demoSource + "/tree/main/examples/customer-rag-demo",
    detail: "Look for a single customer, cust:acme, behind Acme Corp and Acme Industries LLC. The demo uses explicit aliases in ontology.json to link SQL records and documents.",
    result: "The deterministic run passed 14/14 checks on six files and 11 SQL rows. This measures the supplied examples with known aliases.",
    report: demoSource + "/tree/94bd6878e2353ad000dcf4ba42ad65e2489ab9a1/examples/customer-rag-demo#measured-results-3-way-bake-off",
  },
  {
    title: "Review a change to pricing logic",
    code: "./examples/pr-review-demo/run_pr_review_demo.sh",
    href: demoSource + "/tree/main/examples/pr-review-demo",
    detail: "The script creates a temporary Git repository. Check the report for callers of CalculatePricing and a stale-code warning about rounding prices.",
  },
];

export const codeReviewConfig = [
  "[auto_review]",
  "enabled = true",
  'mode = "shadow" # switch to "comment" after verifying findings via GET /api/auto-reviews',
  'allowlist = ["github.com/<your-org>/*"]',
  'poll_interval = "60s"',
  "max_concurrency = 1",
  'runner = "pi" # pi | codex-alpha | codex | claude | gemini | opencode | agy | command',
  'runner_provider = "openai-codex"',
  'runner_model = "gpt-6.2-sol"',
  'runner_effort = "medium"',
  'mcp_profile = "review"',
  "org_discovery = true",
  '# pipeline_mode = "multipass" # optional Gen-2 3-pass + Adversarial Static Defender',
].join("\n");

export const codeReviewPrompt = [
  'Call review_context(repo="<OWNER/REPO>", base_ref="<BASE_SHA>", ref="<HEAD_SHA>", view="outline") and review_context(..., view="evidence") in parallel first.',
  "Inspect untouched callers, test-reachability gaps, and sibling-repo callers via batched get_file_context at head_sha.",
  "Verify every stale_code_warning memory against head_sha before reporting.",
].join("\n");
