import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
import {
  policies, mongoComparison, mongoInsertTiered, operationMatrix, adoptionPath,
  engineBuild, engineSource, engineHighlights, operationRates, rawRates,
  reportZip, insertTimings, insertExample, operationExample, repeatSource, repeatSummary, runConditions, count,
} from "../src/data/engine.mjs";

test("The deep report pairs the same client path, index count and timing window", () => {
  assert.equal(engineBuild, "bb26ca748");
  assert.match(engineSource, /https:\/\/github\.com\/tree-db\/treedb-bench\/blob\/bacd850de1e0394996ef30e6cb9db56f748e857c\/docs\/benchmarks\/deep_bench_refresh_2026-12-16\.md$/);
  assert.deepEqual(policies.map(p => [p.profile, p.mongo, p.sqlite]), [
    ["command_wal_durable", "w:1, j:true", "FULL"],
    ["command_wal_relaxed", "w:1", "NORMAL"],
    ["no_wal_fast", "w:1", "OFF"],
  ]);
  for (const [i, p] of policies.entries()) {
    assert.deepEqual(p.inserts.map(row => row[0]), [0, 1, 2, 4, 8, 16, 32]);
    assert.deepEqual(p.collections.map(row => row[0]), [0, 1, 2]);
    const [settled, foreground] = mongoComparison[i].views;
    for (const [j, [n, tree, mongo, treeSettled, mongoSettled]] of p.inserts.entries()) {
      assert.deepEqual(foreground.rows[j], { label: String(n), result: tree, baseline: mongo });
      assert.deepEqual(settled.rows[j], { label: String(n), result: treeSettled, baseline: mongoSettled });
    }
  }
  assert.deepEqual(policies[0].inserts[2], [2, 1350347, 387544, 1033671, 325822]);
  assert.deepEqual(policies[1].inserts[2], [2, 1784222, 420405, 1240877, 329574]);
  assert.deepEqual(policies[2].inserts[2], [2, 1804214, 428460, 1537776, 325671]);
  assert.deepEqual(policies[0].inserts.filter(([, , , a, b]) => a > b).map(([n]) => n), [0, 1, 2, 4, 8, 16, 32]);
  assert.deepEqual(policies[1].inserts.filter(([, , , a, b]) => a > b).map(([n]) => n), [0, 1, 2, 4, 8, 16, 32]);
  assert.deepEqual(policies[2].inserts.filter(([, , , a, b]) => a > b).map(([n]) => n), [0, 1, 2, 4, 8, 16, 32]);
  assert.equal(mongoInsertTiered.panels.length, 18);
  assert.deepEqual(policies[0].nativeInserts[0].slice(0, 3), [0, 2109525, 1478487]);
  assert.deepEqual(policies[0].nativeInserts[2].slice(0, 3), [2, 1749053, 1249190]);
  assert.equal(operationMatrix.panels.length, 4);
  assert.equal(operationMatrix.panels[0].groups.reduce((n, g) => n + g.rows.length, 0), 15);
  assert.equal(adoptionPath.steps.length, 3);
  assert.equal(rawRates.rows.length, 16);
  assert.deepEqual(rawRates.rows.find(([name]) => name === "Batch Write"),
    ["Batch Write", "10,762,205", "10,463,799", "17,394,394", "17,325,111"]);
  assert.deepEqual([engineHighlights.treeJSON, engineHighlights.sqliteJSON], ["1,546,790", "477,327"]);
  assert.deepEqual(operationRates.rows[1],
    ["ID lookup · 32 readers", "78,156", "198,334", "708", "356"]);
  assert.deepEqual(operationRates.rows[7],
    ["Update by ID · 16 writers", "5,392", "18,312", "4,584", "915"]);
  assert.deepEqual(operationRates.rows[11],
    ["OR with negation", "2,492", "1,483", "440", "1,079"]);
  assert.equal(repeatSource, engineSource + "#repeating-durable-inserts");
  assert.ok(repeatSummary.includes("Durable load with two extra indexes 6 times"));
  assert.ok(repeatSummary.includes("TreeDB Mongo Adapter reached a median of 1,013,636 docs/s (range 995,881–1,057,814)"));
  assert.ok(repeatSummary.includes("MongoDB reached a median of 324,774 docs/s (range 315,836–327,881)"));
});

test("download includes the exact three reports for the measured build", () => {
  const files = unzipSync(readFileSync("dist" + reportZip));
  assert.equal(Object.keys(files).length, 3);
  for (const { report, sha256, label } of policies) {
    const name = report.split("/").pop();
    const file = files[name];
    assert.ok(file, name);
    assert.equal(createHash("sha256").update(file).digest("hex"), sha256, name);
    const mode = label.toLowerCase();
    assert.ok(Buffer.from(file).toString().includes(`TreeDB Deep Benchmark Report (${mode}, 1MM, main@${engineBuild})`));
  }
});

test("HTML and machine-readable results keep the same evidence and scope", () => {
  const read = file => readFileSync("dist/" + file, "utf-8");
  for (const file of ["benchmarks/index.html", "benchmarks.md", "llms-full.txt"]) {
    const content = read(file);
    for (const { report, inserts, nativeInserts, collections } of policies) {
      assert.ok(content.includes(report), file);
      for (const row of [...inserts, ...collections]) {
        for (const value of row.slice(1)) assert.ok(content.includes(count(value)), file + " " + value);
      }
      for (const row of nativeInserts) {
        // BSON foreground & settled plus Template V1 / JSON settled appear in both HTML and Markdown.
        for (const value of [row[1], row[2], row[4], row[6]]) {
          assert.ok(content.includes(count(value)), file + " native " + value);
        }
      }
    }
    assert.equal(operationRates.rows.length, 12);
    for (const row of operationMatrix.panels[0].groups.flatMap(g => g.rows)) {
      for (const value of [row.name, count(row.mongo.ops), count(row.adapter.ops), count(row.native.ops), count(row.mongo.p95), count(row.adapter.p95), count(row.native.p95)]) {
        assert.ok(content.includes(value), file + " op " + value);
      }
    }
    for (const row of rawRates.rows) {
      for (const value of row) assert.ok(content.includes(value), file + " " + value);
    }
    for (const token of [engineSource, engineBuild, reportZip, insertTimings, insertExample, operationExample, repeatSource, repeatSummary, runConditions, "age_1", "p95"]) {
      assert.ok(content.includes(token), file + " " + token);
    }
    assert.doesNotMatch(content, /1,904,762|41\/42 foreground|105\/105 clean/);
  }
  for (const file of ["engine/index.html", "engine.md"]) {
    assert.ok(read(file).includes(engineHighlights.treeJSON) && read(file).includes(engineHighlights.sqliteJSON));
  }
  const row = read("benchmarks/index.html").split("Concurrent primary key reads")[1].split("</tr>")[0];
  assert.ok(row.includes("4.94M ops/s") && !row.includes("242,014"));
});

test("the range example includes the lower key and stops before the upper key", async () => {
  const { scanSteps, scanOutput, scanProgram } = await import("../src/data/go.mjs");
  const { examples, engineLinks } = await import("../src/content/engine-examples.ts");
  assert.equal(scanOutput, "city:hnl Honolulu\ncity:lih Lihue");
  assert.ok(scanProgram.includes('db.Iterator([]byte("city:hnl"), []byte("city:ogg"))'));
  assert.ok(scanProgram.includes("defer it.Close()") && scanProgram.includes("it.Error()"));
  assert.equal(examples[1].id, "eng-mongo");
  assert.equal(examples[2].id, "eng-native");
  for (const path of ["engine/index.html", "engine.md"]) {
    const text = readFileSync("dist/" + path, "utf8").replaceAll("&quot;", '"')
      .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&").replaceAll("&#39;", "'");
    for (const { code } of [...scanSteps, ...examples]) assert.ok(text.includes(code), path + " " + code);
    assert.ok(text.includes(scanOutput));
    assert.ok(text.includes(engineLinks.gateway));
    assert.ok(text.includes("directConnection=true"));
  }
});
