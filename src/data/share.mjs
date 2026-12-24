import { headline } from "./product.mjs";

// Keep the old og-agents.png asset available for historical links.
// TreeDB.ai now publishes its own preview from the MCP homepage.
export const previews = [
  { route: "/", image: "og-engine.png", lines: headline },
  { route: "/object-storage", image: "og-browser.png", lines: ["Search object", "storage with", "WebAssembly."] },
  { route: "/distributed", image: "og-distributed.png", lines: ["Replicate TreeDB", "with Raft and", "tiered logs."] },
  { route: "/engine", image: "og-btree.png", lines: ["Inside TreeDB’s", "B+Tree."] },
  { route: "/analytics", image: "og-analytics.png", lines: ["Read one event", "or count millions."] },
  { route: "/benchmarks", image: "og-benchmarks.png", lines: ["Compare results", "by workload."] },
  { route: "/clickbench", image: "og-clickbench.png", lines: ["43 ClickBench", "queries in Go."] },
  { route: "/verification", image: "og-verification.png", lines: ["Formal proofs", "and crash", "verification."] },
  { route: "/docs", image: "og-docs.png", lines: ["Run your first", "TreeDB example."] },
  { route: "/use-cases", image: "og-examples.png", lines: ["Build with the", "TreeDB engine."] },
  { route: "/pallette", image: "og-palette.png", lines: ["Palette studio", "and design kit."] },
].map(card => ({ ...card, host: "treedb.dev" }));
