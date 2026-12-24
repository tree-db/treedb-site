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

test("cluster HTML, Markdown, and LLM guides share exact Raft features, modes, benchmarks, and controls", () => {
  const html = decodeEntities(readFileSync("dist/cluster/index.html", "utf8"));
  const md = readFileSync("dist/cluster.md", "utf8");
  const llms = readFileSync("dist/llms.txt", "utf8");
  const llmsFull = readFileSync("dist/llms-full.txt", "utf8");

  assert.ok(llmsFull.includes(md.trim()), "llms-full.txt must include cluster.md");
  assert.ok(llms.includes("https://treedb.dev/cluster.md"), "llms.txt must link to cluster.md");

  const requiredTokens = [
    clusterMeta.revision,
    clusterMeta.raftLibrary,
    clusterMeta.oneNodeSyncC64,
    clusterMeta.bareNonRaftSyncC64,
    clusterMeta.noopRaftDiskSyncC64,
    clusterMeta.noopRaftMemC64,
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
    for (const row of deploymentModes) {
      assert.ok(body.includes(row.mode) && body.includes(row.binary), `${label} missing mode ${row.mode}`);
    }
    for (const row of raftFeatures) {
      assert.ok(body.includes(row.area) && body.includes(row.components), `${label} missing feature ${row.area}`);
    }
    for (const row of waveMatrixRows) {
      assert.ok(body.includes(row.workload) && body.includes(row.w3), `${label} missing matrix row ${row.workload}`);
    }
    for (const row of controlDecompositionRows) {
      assert.ok(body.includes(row.layer) && body.includes(row.c64), `${label} missing control row ${row.layer}`);
    }
    for (const wave of optimizationWaves) {
      assert.ok(body.includes(wave.wave) && body.includes(wave.href), `${label} missing wave ${wave.wave}`);
    }
    for (const [key, cmd] of Object.entries(clusterCommands)) {
      assert.ok(body.includes(cmd), `${label} missing command ${key}`);
    }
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
  assert.ok(benchHtml.includes('href="/cluster#benchmarks"'), "benchmarks/index.html missing /cluster#benchmarks link");
});
