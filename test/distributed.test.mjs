import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  controlDecompositionRows,
  deploymentModes,
  distributedCommands,
  distributedLinks,
  distributedMeta,
  optimizationWaves,
  raftFeatures,
  waveMatrixRows,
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

const assertHtmlRowSequence = (rows, expectedCells, label) => {
  const match = rows.some(cells =>
    cells.length === expectedCells.length &&
    expectedCells.every((expected, idx) => cells[idx] === expected),
  );
  assert.ok(match, `distributed/index.html missing exact row sequence for ${label}: ${JSON.stringify(expectedCells)}`);
};

test("distributed HTML, Markdown, and LLM guides share exact Raft features, modes, benchmarks, and controls", () => {
  const rawHtml = readFileSync("dist/distributed/index.html", "utf8");
  const html = decodeEntities(rawHtml);
  const htmlRows = extractHtmlRows(rawHtml);
  const md = readFileSync("dist/distributed.md", "utf8");
  const llms = readFileSync("dist/llms.txt", "utf8");
  const llmsFull = readFileSync("dist/llms-full.txt", "utf8");

  assert.ok(llmsFull.includes(md.trim()), "llms-full.txt must include distributed.md");
  assert.ok(llms.includes("https://treedb.dev/distributed.md"), "llms.txt must link to distributed.md");

  const requiredTokens = [
    distributedMeta.revision,
    distributedMeta.baselineRevision,
    distributedMeta.wave2Revision,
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
    "99.7 ms",
  ];

  for (const [label, body] of [["distributed/index.html", html], ["distributed.md", md]]) {
    for (const token of requiredTokens) {
      assert.ok(body.includes(token), `${label} missing ${token}`);
    }
    for (const [name, href] of Object.entries(distributedLinks)) {
      assert.ok(body.includes(href), `${label} missing link ${name}: ${href}`);
    }
    for (const [key, cmd] of Object.entries(distributedCommands)) {
      assert.ok(body.includes(cmd), `${label} missing command ${key}`);
    }
  }

  for (const row of deploymentModes) {
    assertHtmlRowSequence(htmlRows, [row.mode, row.binary, row.logTier, row.objectStore, row.bestFor], row.mode);
    const mdRow = `| **${row.mode}** | \`${row.binary}\` | ${row.logTier} | ${row.objectStore} | ${row.bestFor} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact mode row: ${mdRow}`);
  }
  for (const row of raftFeatures) {
    assertHtmlRowSequence(htmlRows, [row.area, row.components, row.details], row.area);
    const mdRow = `| **${row.area}** | \`${row.components}\` | ${row.details} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact feature row: ${mdRow}`);
  }
  for (const row of waveMatrixRows) {
    assertHtmlRowSequence(htmlRows, [row.workload, row.w0, row.w2, row.w3, row.w3w2, row.w3w0], row.workload);
    const mdRow = `| **${row.workload}** | ${row.w0} | ${row.w2} | **${row.w3}** | ${row.w3w2} | **${row.w3w0}** |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact wave row: ${mdRow}`);
  }
  for (const row of controlDecompositionRows) {
    assertHtmlRowSequence(htmlRows, [row.layer, row.c1, row.c16, row.c64, row.lin16, row.takeaway], row.layer);
    const mdRow = `| **${row.layer}** | ${row.c1} | ${row.c16} | **${row.c64}** | ${row.lin16} | ${row.takeaway} |`;
    assert.ok(md.includes(mdRow), `distributed.md missing exact control row: ${mdRow}`);
  }
  for (const wave of optimizationWaves) {
    assertHtmlRowSequence(htmlRows, [wave.wave, wave.changes], wave.wave);
    const mdLine = `- [${wave.wave}](${wave.href}): ${wave.changes}`;
    assert.ok(md.includes(mdLine), `distributed.md missing exact wave line: ${mdLine}`);
  }
});

test("distributed page exposes all expected anchors and links from homepage and benchmarks", () => {
  const html = readFileSync("dist/distributed/index.html", "utf8");
  for (const id of ["modes", "features", "architecture", "benchmarks", "controls", "testing", "quickstart"]) {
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
});
