import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadWorker, makeMockEnv } from "../scripts/worker-preview.mjs";
import {
  balancerResultsRows,
  coldMountRows,
  controlCompactRows,
  deploymentModes,
  distributedCommands,
  distributedLinks,
  distributedMeta,
  distributedWalkthrough,
  haOperationsRows,
  multiProtocolRows,
  nvmeReclamationRows,
  raftFeatures,
  scopeBoundaryRows,
  shardingMetricsRows,
  walBenchCompactRows,
} from "../src/data/distributed.mjs";

const decodeEntities = text => text
  .replaceAll("&quot;", '"')
  .replaceAll("&#34;", '"')
  .replaceAll("&#39;", "'")
  .replaceAll("&lt;", "<")
  .replaceAll("&gt;", ">")
  .replaceAll("&amp;", "&");

const extractHtmlRows = html => {
  const rows = [];
  for (const [, tr] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...tr.matchAll(/<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/g)]
      .map(([, cell]) => decodeEntities(cell.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()));
    if (cells.length > 0) rows.push(cells);
  }
  return rows;
};

const stripCode = text => text.replace(/<code\b[^>]*>[\s\S]*?<\/code>/g, "");

const assertHtmlRowSequence = (rows, expectedCells, label) => {
  const match = rows.some(cells =>
    cells.length === expectedCells.length &&
    expectedCells.every((expected, idx) => cells[idx] === expected),
  );
  assert.ok(match, `distributed/index.html missing exact row sequence for ${label}: ${JSON.stringify(expectedCells)}`);
};

test("distributed HTML, Markdown, and LLM guides share exact multi-protocol HA, sharding, auto-balancing, cold-tiering, and Raft WAL facts", () => {
  const rawHtml = readFileSync("dist/distributed/index.html", "utf8");
  const html = decodeEntities(rawHtml);
  const htmlRows = extractHtmlRows(rawHtml);
  const md = readFileSync("dist/distributed.md", "utf8");
  const llms = readFileSync("dist/llms.txt", "utf8");
  const llmsFull = readFileSync("dist/llms-full.txt", "utf8");

  assert.ok(llmsFull.includes(md.trim()), "llms-full.txt must include distributed.md");
  assert.ok(llms.includes("https://treedb.dev/distributed.md"), "llms.txt must link to distributed.md");
  for (const token of ["multi-protocol Raft HA", "SafeTime", "298,245 r/s", "SharedDB", "42.71 MiB", "two-speed auto-balancing", "cold tiering", "99.89%", "query-only"]) {
    assert.ok(llms.includes(token), `llms.txt missing distributed summary token: ${token}`);
  }

  const requiredTokens = [
    // Core Raft + WAL facts
    distributedMeta.revision,
    distributedMeta.raftLibrary,
    distributedMeta.oneNodeSyncC64,
    distributedMeta.oneNodeControlSyncC64,
    distributedMeta.bareNonRaftSyncC64,
    distributedMeta.noopRaftDiskSyncC64,
    distributedMeta.noopRaftMemC64,
    distributedMeta.oneNodeControlEfficiencyVsNoop,
    "pwritev2(RWF_DSYNC)",
    "CGO_ENABLED=0",
    "ConfChangeV2",
    "go-dst-kit",
    // Multi-protocol HA, SafeTime, mTLS, static drain & https:// forwarding
    "nativewire",
    "pgwire",
    "mongo_gateway",
    "TransferLeader",
    "POST /v1/admin/transfer-leader",
    "20.27 ms",
    "AdminDrain",
    "POST /v1/admin/drain",
    "target_node_addr",
    "target_addr_by_partition",
    "peer_http_addrs",
    "ControlPlaneURL",
    "https://",
    "SIGHUP",
    "96.21 ms",
    "11.44 ms",
    "SafeTime",
    "298,245 r/s",
    "0.317 ms",
    "+2.47%",
    "DynamicCertBundle",
    "CommandStats",
    // O(1) Sharding, SharedDB density, Off-leader seeding
    "SharedDB",
    "SplitBarrier",
    "MergeBarrier",
    "2,000",
    "42.71 MiB",
    "debug.FreeOSMemory()",
    "486.0 ms",
    "24.8 ns/op",
    "AllowPrimaryFallback",
    "S3Sim",
    "642.3 MB/s",
    "343.7 MB/s",
    "0.79×",
    // Two-speed Auto-Balancer & standalone vs embedded caveats
    "perNodeCap",
    "1.08×",
    "10.50×",
    "49.24×",
    "8.33%",
    "0.00%",
    "300s",
    "2.41 s",
    "PlanReconcile",
    "LeaseTransferExecutor",
    "ReplicaLearnerMover",
    // Opt-in S3/R2 Cold Tiering, NVMe Reclamation & standalone caveats
    "-objstore",
    "0600",
    "NodeColdCache",
    "BoundedColdWALCompactor",
    "QueryOnlyHostManager",
    "ColdCacheConfig.DiskDir",
    "meta.tar.zst",
    "65.44 ms",
    "81.44 ms",
    "175.51 ms",
    "4,109.27",
    "1,876.87",
    "825.45",
    "3,283.82 MiB",
    "99.89%",
    "232.2 ms",
    "21.07 ms",
    "query-only",
    // Blog cross-links
    "/blog/sub-millisecond-follower-reads-pure-go-raft",
    "/blog/zero-copy-btree-range-splits-and-r2-seeding",
  ];

  for (const [label, body] of [["distributed/index.html", html], ["distributed.md", md]]) {
    for (const token of requiredTokens) {
      assert.ok(body.includes(token), `${label} missing required token: ${token}`);
    }
    for (const [name, href] of Object.entries(distributedLinks)) {
      assert.ok(body.includes(href), `${label} missing link ${name}: ${href}`);
    }
    for (const [key, cmd] of Object.entries(distributedCommands)) {
      assert.ok(body.includes(cmd), `${label} missing command ${key}`);
    }
  }

  // Anti-slop & privacy hygiene checks on rendered /distributed HTML main content and distributed.md
  const mainHtml = html.split("<main")[1]?.split("</main>")[0] ?? html;
  for (const [label, body] of [["distributed/index.html", stripCode(mainHtml)], ["distributed.md", md]]) {
    assert.doesNotMatch(body, /\bhost(?:111|171|185)\b|111[+↔→>-]+(?:171|185)/i, `${label} leaked private hostname`);
    assert.doesNotMatch(body, /\bM[1-6]-G\d+\b|\bADR\s*09\b|\bWave\s+[0-3]\b|\bRP-[78]\b|#140\b/i, `${label} leaked internal sprint/gate/issue label`);
    assert.doesNotMatch(body, /\b(?:honest|strictly|deterministic|deterministically)\b/i, `${label} contains performative honesty/rigor label`);
  }

  for (const step of distributedWalkthrough) {
    assert.ok(html.includes(step.detail), `distributed/index.html missing walkthrough detail: ${step.label}`);
    assert.ok(md.includes(step.detail), `distributed.md missing walkthrough detail: ${step.label}`);
  }

  for (const row of deploymentModes) {
    assertHtmlRowSequence(htmlRows, [row.mode, row.binary, row.logTier, row.objectStore, row.bestFor], row.mode);
    const mdRow = `| **${row.mode}** | \`${row.binary}\` | ${row.logTier} | ${row.objectStore} | ${row.bestFor} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact mode row: ${mdRow}`);
  }
  for (const row of haOperationsRows) {
    assertHtmlRowSequence(htmlRows, [row.operation, row.throughput, row.latency, row.notes], row.operation);
    const mdRow = `| **${row.operation}** | ${row.throughput} | ${row.latency} | ${row.notes} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact HA row: ${mdRow}`);
  }
  for (const row of multiProtocolRows) {
    assertHtmlRowSequence(htmlRows, [row.protocol, row.topology, row.writeOps, row.latency, row.allocs], `${row.protocol} ${row.topology}`);
    const mdRow = `| \`${row.protocol}\` | ${row.topology} | **${row.writeOps}** | ${row.latency} | ${row.allocs} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact protocol row: ${mdRow}`);
  }
  for (const row of shardingMetricsRows) {
    assertHtmlRowSequence(htmlRows, [row.benchmark, row.measurement, row.tail, row.caveats], row.benchmark);
    const mdRow = `| **${row.benchmark}** | **${row.measurement}** | ${row.tail} | ${row.caveats} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact sharding row: ${mdRow}`);
  }
  for (const row of balancerResultsRows) {
    assertHtmlRowSequence(htmlRows, [row.scenario, row.convergence, row.moves, row.integrity], row.scenario);
    const mdRow = `| **${row.scenario}** | **${row.convergence}** | ${row.moves} | ${row.integrity} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact balancer row: ${mdRow}`);
  }
  for (const row of coldMountRows) {
    assertHtmlRowSequence(htmlRows, [row.dataset, row.fullGets, row.mountRead, row.warmRam, row.warmDisk], row.dataset);
    const mdRow = `| **${row.dataset}** | ${row.fullGets} | **${row.mountRead}** | ${row.warmRam} | ${row.warmDisk} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact cold mount row: ${mdRow}`);
  }
  for (const row of nvmeReclamationRows) {
    assertHtmlRowSequence(htmlRows, [row.dataset, row.beforeAfter, row.reclaimed, row.maintenance, row.verification], row.dataset);
    const mdRow = `| **${row.dataset}** | ${row.beforeAfter} | **${row.reclaimed}** | ${row.maintenance} | ${row.verification} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact NVMe reclamation row: ${mdRow}`);
  }
  for (const row of raftFeatures) {
    assertHtmlRowSequence(htmlRows, [row.area, row.components, row.details], row.area);
    const mdRow = `| **${row.area}** | \`${row.components}\` | ${row.details} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact feature row: ${mdRow}`);
  }
  for (const row of scopeBoundaryRows) {
    assertHtmlRowSequence(htmlRows, [row.area, row.included, row.excluded], row.area);
    const mdRow = `| **${row.area}** | ${row.included} | ${row.excluded} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact scope row: ${mdRow}`);
  }
  for (const row of walBenchCompactRows) {
    assertHtmlRowSequence(htmlRows, [row.workload, row.initial, row.relaxed, row.current, row.gain], row.workload);
    const mdRow = `| **${row.workload}** | ${row.initial} | ${row.relaxed} | **${row.current}** | **${row.gain}** |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact WAL benchmark row: ${mdRow}`);
  }
  for (const row of controlCompactRows) {
    assertHtmlRowSequence(htmlRows, [row.layer, row.c1, row.c16, row.c64, row.takeaway], row.layer);
    const mdRow = `| **${row.layer}** | ${row.c1} | ${row.c16} | **${row.c64}** | ${row.takeaway} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact control row: ${mdRow}`);
  }
});

test("distributed page exposes all expected anchors, blog links, homepage/benchmarks links, and intact /cluster 301 redirect", async () => {
  const html = readFileSync("dist/distributed/index.html", "utf8");
  for (const id of [
    "modes",
    "protocols",
    "sharding",
    "balancing",
    "cold-tiering",
    "features",
    "architecture",
    "scope",
    "benchmarks",
    "controls",
    "testing",
    "quickstart",
  ]) {
    assert.ok(html.includes(`id="${id}"`), `distributed/index.html missing #${id}`);
  }

  const indexHtml = readFileSync("dist/index.html", "utf8");
  const indexMd = readFileSync("dist/index.md", "utf8");
  for (const href of ["/distributed", "/distributed#features", "/distributed#benchmarks", "/distributed#quickstart"]) {
    assert.ok(indexHtml.includes(`href="${href}"`), `index.html missing ${href}`);
  }
  assert.ok(indexMd.includes("https://treedb.dev/distributed.md"));
  assert.ok(indexMd.includes("https://treedb.dev/distributed#benchmarks"));

  const benchHtml = readFileSync("dist/benchmarks/index.html", "utf8");
  const benchMd = readFileSync("dist/benchmarks.md", "utf8");
  assert.ok(benchHtml.includes('href="/distributed#benchmarks"'), "benchmarks/index.html missing /distributed#benchmarks link");
  assert.ok(benchMd.includes("https://treedb.dev/distributed#benchmarks"), "benchmarks.md missing /distributed#benchmarks link");

  const { handleRequest } = await loadWorker();
  const env = makeMockEnv();
  const redirectRes = await handleRequest(new Request("https://treedb.dev/cluster"), env);
  assert.equal(redirectRes.status, 301);
  assert.equal(redirectRes.headers.get("Location"), "https://treedb.dev/distributed");

  const redirectMdRes = await handleRequest(new Request("https://treedb.dev/cluster.md"), env);
  assert.equal(redirectMdRes.status, 301);
  assert.equal(redirectMdRes.headers.get("Location"), "https://treedb.dev/distributed.md");
});
