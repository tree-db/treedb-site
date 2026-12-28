import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadWorker, makeMockEnv } from "../scripts/worker-preview.mjs";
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

const stripCodeAndUrls = text => text
  .replace(/<code\b[^>]*>[\s\S]*?<\/code>/g, "")
  .replace(/```[\s\S]*?```/g, "")
  .replace(/`[^`\n]+`/g, "")
  .replace(/https?:\/\/[^\s)>"]+/g, "")
  .replace(/href="[^"]*"/g, "");

const assertHtmlRowSequence = (rows, expectedCells, label) => {
  const match = rows.some(cells =>
    cells.length === expectedCells.length &&
    expectedCells.every((expected, idx) => cells[idx] === expected),
  );
  assert.ok(match, `distributed/index.html missing exact row sequence for ${label}: ${JSON.stringify(expectedCells)}`);
};

test("distributed HTML, Markdown, and LLM guides share exact multi-protocol HA, sharding, 1-RTT ACID, branching, multi-region DR, CRDT, and Raft WAL facts", () => {
  const rawHtml = readFileSync("dist/distributed/index.html", "utf8");
  const html = decodeEntities(rawHtml);
  const htmlRows = extractHtmlRows(rawHtml);
  const md = readFileSync("dist/distributed.md", "utf8");
  const llms = readFileSync("dist/llms.txt", "utf8");
  const llmsFull = readFileSync("dist/llms-full.txt", "utf8");

  assert.ok(llmsFull.includes(md.trim()), "llms-full.txt must include distributed.md");
  assert.ok(llms.includes("https://treedb.dev/distributed.md"), "llms.txt must link to distributed.md");
  for (const token of [
    "38,780 ops/s",
    "298,245 r/s",
    "42.94 ms",
    "13.26 ms",
    "4.65 ms",
    "3.072 s",
    "536,664.0",
    "query-only",
  ]) {
    assert.ok(llms.includes(token), `llms.txt missing distributed summary token: ${token}`);
  }

  // Published blog cross-links: all 10 published distributed posts.
  assert.deepEqual(Object.values(distributedBlogLinks), [
    "/blog/single-cut-distributed-treedb-architecture",
    "/blog/running-standalone-treedb-distributed-on-bare-metal",
    "/blog/proving-distributed-correctness-with-go-dst-and-jepsen-elle",
    "/blog/profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal",
    "/blog/seven-pprof-waves-distributed-treedb-oltp",
    "/blog/sub-millisecond-follower-reads-pure-go-raft",
    "/blog/zero-copy-btree-range-splits-and-r2-seeding",
    "/blog/one-rtt-distributed-transactions-and-s3-branching",
    "/blog/multi-region-active-active-wal-witnesses-and-r2-dr",
    "/blog/mixing-strict-serializable-raft-and-field-level-crdts",
  ]);
  assert.equal(distributedScorecards.length, 7, "expected all 7 verified treedb-bench scorecards");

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
    // Multi-protocol HA, SafeTime, mTLS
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
    // Two-speed Auto-Balancer & Cold Tiering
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
    // Distributed ACID transactions (SSI & SI)
    "hlc.OpenClockSource",
    "hlc.OffsetMonitor",
    "txn.TxnCoordinator",
    "PreventIntentGuard",
    "IntentWaitQueue",
    "SQLSTATE 40001",
    "TransientTransactionError",
    "42.69",
    "42.94",
    "1.006×",
    "85.36",
    "70,081.6 ops/s",
    "144,824.6 ops/s",
    "493.9 ops/s",
    "1,575.8 ops/s",
    "27,573",
    "877.93 ms",
    "3,910",
    "1,398.9",
    "621.7",
    "2.25×",
    "1.21×",
    "291×",
    // S3/R2 PITR, zero-copy branching, distexec & query-only OLAP
    "PITRBranchManager",
    "CloneDatabaseZeroCopy",
    "MultiRootGC",
    "PITRRetention",
    "ScatterGatherIterator",
    "ScannerPushdownExecutor",
    "DistributedHybridSearch",
    "13.26 ms",
    "27,568 B",
    "9,742",
    "9,745,250",
    "-14.58%",
    "+11.91%",
    "encoding/json.Unmarshal",
    // Multi-region topologies, 2+2+1 witness, WAN mux & S3/R2 DR
    "controlplane.ParseLocality",
    "REGIONAL BY ROW",
    "SURVIVE REGION",
    "2+2+1",
    "EnableWANLanes: true",
    "MultiLanePeerPool",
    "BulkPacer",
    "treedb-controlplane dr-recover",
    "-s3-region",
    "-s3-access-key",
    "-s3-secret-key",
    "-dr-s3-region",
    "-dr-s3-access-key",
    "-dr-s3-secret-key",
    "4.65 ms",
    "0.008",
    "0.039 ms",
    "2,080×",
    "4,680.3 ms",
    "89.0%",
    "30.2×",
    "3.080 s",
    "T_safe",
    // Opt-in async active-active CRDTs
    "ASYNC ACTIVE_ACTIVE",
    "ErrConflictPolicyGuardrail",
    "WholeRowLWW",
    "FieldLWWEnvelope",
    "PNCounter",
    "ORSet",
    "CompositeCRDT",
    "PeerReplicationShipper",
    "RangeMerkleTree",
    "0.124–0.160 ms",
    "3.415–3.646 ms",
    "478,126.0",
    "69,939.4",
    "1,000/1,000",
    "96.84%",
    "178,831.7–181,135.9",
    // Exact scorecard commit attribution
    "0f808b9d",
    "1f3ccab4",
    "11224abc",
    "3a778786",
    "ca443aaf",
    // Post-sprint @7d5336f6 verified perf gains
    "1,022.0 ops/s",
    "47.59 ms",
    "1,095.4",
    "109.45 s",
    "20,206",
    "375 B/row",
    "3.072 s",
    "3.18 s",
    "0.067 ms",
    "536,664.0",
    "71,356.0",
    // All 9 published distributed blog cross-links
    "/blog/single-cut-distributed-treedb-architecture",
    "/blog/running-standalone-treedb-distributed-on-bare-metal",
    "/blog/proving-distributed-correctness-with-go-dst-and-jepsen-elle",
    "/blog/profiling-and-fixing-four-distributed-bottlenecks-on-bare-metal",
    "/blog/sub-millisecond-follower-reads-pure-go-raft",
    "/blog/zero-copy-btree-range-splits-and-r2-seeding",
    "/blog/one-rtt-distributed-transactions-and-s3-branching",
    "/blog/multi-region-active-active-wal-witnesses-and-r2-dr",
    "/blog/mixing-strict-serializable-raft-and-field-level-crdts",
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
    // Standalone-vs-embedded accuracy checks (strip HTML tags so inline <code> matches prose)
    const plainBody = body.replace(/<[^>]+>/g, "");
    assert.ok(plainBody.includes("-az") && plainBody.includes("-locality") && plainBody.includes("-clock-source"), `${label} must document standalone -locality, -az, and -clock-source CLI flags`);
    assert.ok(plainBody.includes("POST /v1/query/plan") && plainBody.includes("POST /v1/query/hybrid") && plainBody.includes("CLONE DATABASE"), `${label} must document standalone query-only HTTP routes and pgwire CLONE DATABASE`);
    assert.match(plainBody, /PITRRetention`?(?::\s*`?0`?|\s+(?:at\s+`?0`?\s+)?does not default to `?24h`?)/i, `${label} must document PITRRetention: 0 caveat`);
    assert.match(plainBody, /process list/i, `${label} must warn that CLI credential flags appear in process listings`);
    assert.ok(plainBody.includes("Node.QueryOnlyManager()") && plainBody.includes("ManifestKeyForRange"), `${label} must document embedded QueryOnlyHostManager API`);
    assert.ok(plainBody.includes("AsOfHLC") && plainBody.includes("snapshot-selection bound") && plainBody.includes("PinnedSnapshotIDs()"), `${label} must clarify AsOfHLC snapshot bound and GarbageCollectRemote PinnedSnapshotIDs()`);
    assert.ok(plainBody.includes("MaxBulkBytesPerSec") && plainBody.includes("CheckHealthy") && plainBody.includes("*TableSchemaConstraints"), `${label} must clarify MaxBulkBytesPerSec, CheckHealthy, and *TableSchemaConstraints`);
    assert.match(plainBody, /commits acknowledged after `?T_safe`? can be lost/i, `${label} must distinguish synchronous SURVIVE REGION RPO=0 from async DR RPO=0 at T_safe`);
  }

  // Anti-slop & privacy hygiene checks on rendered /distributed, /, and /benchmarks
  const mainHtml = html.split("<main")[1]?.split("</main>")[0] ?? html;
  for (const [label, body] of [["distributed/index.html", stripCodeAndUrls(mainHtml)], ["distributed.md", stripCodeAndUrls(md)]]) {
    assert.doesNotMatch(body, /\bhost(?:111|171|185)\b|111[+↔→>-]+(?:171|185)/i, `${label} leaked private hostname`);
    assert.doesNotMatch(body, /\bM[1-6](?:-G\d+)?\b|\bADR\s*0?\d+\b|\bWave\s+\d+\b|\bPhase\s+[0-9A-Z]\b|\bRP-[78]\b|#1[0-4]\d\b/i, `${label} leaked internal sprint/gate/issue label`);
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
  for (const row of distributedTxnRows) {
    assertHtmlRowSequence(htmlRows, [row.workload, row.latency, row.throughput, row.verification], row.workload);
    const mdRow = `| **${row.workload}** | **${row.latency}** | ${row.throughput} | ${row.verification} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact txn row: ${mdRow}`);
  }
  for (const row of pitrQueryOnlyRows) {
    assertHtmlRowSequence(htmlRows, [row.scenario, row.latency, row.isolation, row.audit], row.scenario);
    const mdRow = `| **${row.scenario}** | **${row.latency}** | ${row.isolation} | ${row.audit} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact PITR/query-only row: ${mdRow}`);
  }
  for (const row of multiRegionRows) {
    assertHtmlRowSequence(htmlRows, [row.scenario, row.latency, row.impact, row.audit], row.scenario);
    const mdRow = `| **${row.scenario}** | **${row.latency}** | ${row.impact} | ${row.audit} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact multi-region row: ${mdRow}`);
  }
  for (const row of asyncCrdtRows) {
    assertHtmlRowSequence(htmlRows, [row.mode, row.latency, row.throughput, row.convergence], row.mode);
    const mdRow = `| **${row.mode}** | **${row.latency}** | ${row.throughput} | ${row.convergence} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact CRDT row: ${mdRow}`);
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
  for (const row of distributedScorecards) {
    assertHtmlRowSequence(htmlRows, [row.suite, row.environment, row.headline, row.sourceLabel], row.suite);
    const mdRow = `| **${row.suite}** | ${row.environment} | ${row.headline} | [${row.sourceLabel}](${row.href}) |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact scorecard row: ${mdRow}`);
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

test("distributed page exposes all expected anchors, blog links, homepage/benchmarks twin parity, and intact /cluster 301 redirect", async () => {
  const html = readFileSync("dist/distributed/index.html", "utf8");
  for (const id of [
    "modes",
    "protocols",
    "sharding",
    "balancing",
    "cold-tiering",
    "transactions",
    "branching",
    "multiregion",
    "crdts",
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
  for (const href of [
    "/distributed",
    "/distributed#features",
    "/distributed#benchmarks",
    "/distributed#quickstart",
    "/distributed#transactions",
    "/distributed#multiregion",
    "/distributed#branching",
  ]) {
    assert.ok(indexHtml.includes(`href="${href}"`), `index.html missing ${href}`);
  }
  for (const token of ["42.94 ms", "4.65 ms", "13.26 ms", "38,780 ops/s"]) {
    assert.ok(indexHtml.includes(token), `index.html missing distributed metric ${token}`);
    assert.ok(indexMd.includes(token), `index.md missing distributed metric ${token}`);
  }
  assert.doesNotMatch(indexHtml.split('id="distributed"')[1]?.split("</section>")[0] ?? "", /\bWave\s+[0-3]\b/i, "index.html distributed section leaked Wave label");
  assert.ok(indexMd.includes("https://treedb.dev/distributed.md"));
  assert.ok(indexMd.includes("https://treedb.dev/distributed#benchmarks"));

  const benchHtml = readFileSync("dist/benchmarks/index.html", "utf8");
  const benchMd = readFileSync("dist/benchmarks.md", "utf8");
  assert.ok(benchHtml.includes('href="/distributed#benchmarks"'), "benchmarks/index.html missing /distributed#benchmarks link");
  assert.ok(benchMd.includes("https://treedb.dev/distributed#benchmarks"), "benchmarks.md missing /distributed#benchmarks link");
  for (const token of [
    "38,780 ops/s",
    "42.94 ms",
    "144,824.6 ops/s",
    "1,575.8 ops/s",
    "13.26 ms",
    "4.65 ms",
    "3.072 s",
    "536,664.0",
    "71,356.0",
  ]) {
    assert.ok(benchHtml.includes(token), `benchmarks/index.html missing distributed OLTP/WAN token: ${token}`);
    assert.ok(benchMd.includes(token), `benchmarks.md missing distributed OLTP/WAN token: ${token}`);
  }
  const benchOverviewCard = benchHtml.split("Distributed OLTP, Multi-Region WAN")[1]?.split("</section>")[0] ?? "";
  assert.ok(benchOverviewCard.length > 0, "benchmarks/index.html missing Distributed OLTP, Multi-Region WAN card");
  assert.doesNotMatch(benchOverviewCard, /\bWave\s+[0-3]\b|\bM[1-6]\b/i, "benchmarks/index.html distributed card leaked Wave/M-number label");

  const { handleRequest } = await loadWorker();
  const env = makeMockEnv();
  const redirectRes = await handleRequest(new Request("https://treedb.dev/cluster"), env);
  assert.equal(redirectRes.status, 301);
  assert.equal(redirectRes.headers.get("Location"), "https://treedb.dev/distributed");

  const redirectMdRes = await handleRequest(new Request("https://treedb.dev/cluster.md"), env);
  assert.equal(redirectMdRes.status, 301);
  assert.equal(redirectMdRes.headers.get("Location"), "https://treedb.dev/distributed.md");
});
