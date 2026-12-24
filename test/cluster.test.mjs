import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  clusterCommands,
  clusterLinks,
  clusterMeta,
  controlDecompositionRows,
  deploymentModes,
  optimizationWaves,
  raftFeatures,
  waveMatrixRows,
} from "../src/data/cluster.mjs";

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

const assertHtmlRowSequence = (rows, expectedCells, label) => {
  const match = rows.some(cells =>
    cells.length === expectedCells.length &&
    expectedCells.every((expected, idx) => cells[idx] === expected),
  );
  assert.ok(match, `cluster/index.html missing exact row sequence for ${label}: ${JSON.stringify(expectedCells)}`);
};

test("cluster HTML, Markdown, and LLM guides share exact Raft features, modes, benchmarks, and controls", () => {
  const rawHtml = readFileSync("dist/cluster/index.html", "utf8");
  const html = decodeEntities(rawHtml);
  const htmlRows = extractHtmlRows(rawHtml);
  const md = readFileSync("dist/cluster.md", "utf8");
  const llms = readFileSync("dist/llms.txt", "utf8");
  const llmsFull = readFileSync("dist/llms-full.txt", "utf8");

  assert.ok(llmsFull.includes(md.trim()), "llms-full.txt must include cluster.md");
  assert.ok(llms.includes("https://treedb.dev/cluster.md"), "llms.txt must link to cluster.md");

  const requiredTokens = [
    clusterMeta.revision,
    clusterMeta.raftLibrary,
    clusterMeta.oneNodeSyncC64,
    clusterMeta.oneNodeControlSyncC64,
    clusterMeta.bareNonRaftSyncC64,
    clusterMeta.noopRaftDiskSyncC64,
    clusterMeta.noopRaftMemC64,
    clusterMeta.oneNodeControlEfficiencyVsNoop,
    "pwritev2(RWF_DSYNC)",
    "CGO_ENABLED=0",
    "ConfChangeV2",
    "go-dst-kit",
    "99.7 ms",
  ];

  for (const [label, body] of [["cluster/index.html", html], ["cluster.md", md]]) {
    for (const token of requiredTokens) {
      assert.ok(body.includes(token), `${label} missing ${token}`);
    }
    for (const [name, href] of Object.entries(clusterLinks)) {
      assert.ok(body.includes(href), `${label} missing link ${name}: ${href}`);
    }
    for (const [key, cmd] of Object.entries(clusterCommands)) {
      assert.ok(body.includes(cmd), `${label} missing command ${key}`);
    }
  }

  for (const row of deploymentModes) {
    assertHtmlRowSequence(htmlRows, [row.mode, row.binary, row.logTier, row.objectStore, row.bestFor], row.mode);
    const mdRow = `| **${row.mode}** | \`${row.binary}\` | ${row.logTier} | ${row.objectStore} | ${row.bestFor} |`;
    assert.ok(md.includes(mdRow), `cluster.md missing exact mode row: ${mdRow}`);
  }
  for (const row of raftFeatures) {
    assertHtmlRowSequence(htmlRows, [row.area, row.components, row.details], row.area);
    const mdRow = `| **${row.area}** | \`${row.components}\` | ${row.details} |`;
    assert.ok(md.includes(mdRow), `cluster.md missing exact feature row: ${mdRow}`);
  }
  for (const row of waveMatrixRows) {
    assertHtmlRowSequence(htmlRows, [row.workload, row.w0, row.w2, row.w3, row.w3w2, row.w3w0], row.workload);
    const mdRow = `| **${row.workload}** | ${row.w0} | ${row.w2} | **${row.w3}** | ${row.w3w2} | **${row.w3w0}** |`;
    assert.ok(md.includes(mdRow), `cluster.md missing exact wave row: ${mdRow}`);
  }
  for (const row of controlDecompositionRows) {
    assertHtmlRowSequence(htmlRows, [row.layer, row.c1, row.c16, row.c64, row.lin16, row.takeaway], row.layer);
    const mdRow = `| **${row.layer}** | ${row.c1} | ${row.c16} | **${row.c64}** | ${row.lin16} | ${row.takeaway} |`;
    assert.ok(md.includes(mdRow), `cluster.md missing exact control row: ${mdRow}`);
  }
  for (const wave of optimizationWaves) {
    assertHtmlRowSequence(htmlRows, [wave.wave, wave.changes], wave.wave);
    const mdLine = `- [${wave.wave}](${wave.href}): ${wave.changes}`;
    assert.ok(md.includes(mdLine), `cluster.md missing exact wave line: ${mdLine}`);
  }
});

test("cluster page exposes all expected anchors and links from homepage and benchmarks", () => {
  const html = readFileSync("dist/cluster/index.html", "utf8");
  for (const id of ["modes", "features", "architecture", "benchmarks", "controls", "testing", "quickstart"]) {
    assert.ok(html.includes(`id="${id}"`), `cluster/index.html missing #${id}`);
  }

  const indexHtml = readFileSync("dist/index.html", "utf8");
  const indexMd = readFileSync("dist/index.md", "utf8");
  for (const href of ["/cluster", "/cluster#features", "/cluster#benchmarks", "/cluster#quickstart"]) {
    assert.ok(indexHtml.includes(`href="${href}"`), `index.html missing ${href}`);
  }
  assert.ok(indexMd.includes("https://treedb.dev/cluster.md"));
  assert.ok(indexMd.includes("https://treedb.dev/cluster#benchmarks"));

  const benchHtml = readFileSync("dist/benchmarks/index.html", "utf8");
  const benchMd = readFileSync("dist/benchmarks.md", "utf8");
  assert.ok(benchHtml.includes('href="/cluster#benchmarks"'), "benchmarks/index.html missing /cluster#benchmarks link");
  assert.ok(benchMd.includes("https://treedb.dev/cluster#benchmarks"), "benchmarks.md missing /cluster#benchmarks link");
});
