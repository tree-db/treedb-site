import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { catalog, sample } from "../src/design/catalog.ts";

const html = readFileSync("dist/palette/index.html", "utf8");
function checkExamples(page) {
  const examples = new Set([...page.matchAll(/ data-ui="([^"]+)"/g)].map(m => m[1]));
  const expected = Object.entries(catalog).flatMap(([name, variants]) => variants.map(v => sample(name, v)));
  assert.deepEqual(examples, new Set(expected));
}

test("informative headings lead with tasks and answers in both sites and reader guides", () => {
  // Any necessary question needs a specific path, exact wording and a rationale here.
  const questions = [];
  for (const file of readdirSync("dist", { recursive: true })) {
    if (!/\.(?:html|md)$|(?:^|-)llms(?:-full)?\.txt$/.test(file)) continue;
    const page = readFileSync("dist/" + file, "utf8");
    const headings = file.endsWith(".html")
      ? [...page.matchAll(/<(h[1-6]|summary|figcaption|caption|title)\b[^>]*>(.*?)<\/\1>/gs)].map(m => m[2].replace(/<[^>]*>/g, ""))
      : page.replace(/^```.*?^```\s*$/gms, "").match(/^#{1,6} .+$/gm) ?? [];
    for (const heading of headings) {
      const text = heading.replace(/\s+/g, " ").trim();
      if (/[?？]/.test(text)) questions.push(file + " — " + text);
    }
  }
  assert.deepEqual(questions, []);
});

test("Studio renders all public catalog variants and unique fragment destinations", () => {
  checkExamples(html);
  assert.throws(() => checkExamples(html.replaceAll('data-ui="Page.documentation"', "")), assert.AssertionError);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.throws(() => sample("Card", "bespoke"), /Card.bespoke/);
});

test("each homepage shares its examples and outcomes with the relevant reference", async () => {
  const { agentResults, example, highlights, tokenCosts } = await import("../src/data/agents.mjs");
  const { clients } = await import("../src/data/setup.ts");
  const home = readFileSync("dist/index.html", "utf8");
  const agents = readFileSync("dist/agent-home/index.html", "utf8");
  const benchmarks = readFileSync("dist/agent-benchmarks/index.html", "utf8");
  const { goQuickstart } = await import("../src/data/go.mjs");
  const { clickhouseQueries } = await import("../src/data/queries.mjs");
  const agentGuide = readFileSync("dist/agents.md", "utf8");
  for (const file of ["agent-home/index.html", "agent-use-cases/index.html", "agents.md",
    "agent-use-cases.md", "agents-llms.txt", "agent-llms-full.txt", "agent-benchmarks/index.html", "agent-benchmarks.md"]) {
    const text = readFileSync("dist/" + file, "utf8");
    assert.ok(text.includes("review_context"), file + " lost review_context");
    assert.doesNotMatch(text, /Pylint|pylint-4603|#try-pylint|Find the test (that protects local edits|to run after a change)|git_pull_test\.go|TestPullRepoFastForward/);
  }
  for (const { code, href } of example.steps) {
    assert.ok(agents.includes(code) && agents.includes(href));
    assert.ok(agentGuide.includes(code) && agentGuide.includes(href));
  }
  assert.equal(new Set(clients.map(c => c.prompt)).size, 5);
  for (const { label, code, prompt } of clients) {
    assert.ok(prompt.includes(code) && prompt.includes(label));
  }
  for (const [value, label] of highlights) assert.ok(agents.includes(value) && agents.includes(label));
  for (const { id } of goQuickstart) assert.ok(home.includes('id="' + id + '"'));
  for (const cache of ["warm", "cold"]) {
    const { postLoad } = clickhouseQueries[0][cache];
    for (const { ms, ratio } of [postLoad.auto, postLoad.scan]) {
      assert.ok(home.includes(ms) && home.includes(ratio + "×"));
    }
  }
  for (const { id } of clients) assert.ok(agents.includes('id="agents-' + id + '"'));
  for (const { before, after } of Object.values(agentResults)) {
    assert.ok(benchmarks.includes(before) && benchmarks.includes(after));
  }
  const tokenCard = benchmarks.split('id="token-efficiency"')[1].split("</table>")[0];
  const costRows = [...tokenCard.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)].slice(1);
  assert.deepEqual(costRows.map(([, row]) => [...row.matchAll(/<t[dh]\b[^>]*>(.*?)<\/t[dh]>/gs)]
    .map(([, cell]) => cell.replace(/<[^>]*>/g, "").trim())), tokenCosts);
  assert.ok(home.includes('data-no-hash'));
  assert.equal(home.match(/data-copy-source=/g)?.length, goQuickstart.length);
  assert.equal(agents.match(/data-copy-source=/g)?.length, 4);
});

test("published guides use the shared navigation, disclosures and query measurements", async () => {
  const { scanReadings, autoReadings } = await import("../src/data/queries.mjs");
  const docs = readFileSync("dist/docs/index.html", "utf8");
  assert.doesNotMatch(docs, /&amp;amp;/);
  assert.match(docs, /data-ui="Navigation.contents"/);
  const guide = readFileSync("dist/use-cases/index.html", "utf8");
  const markdown = readFileSync("dist/use-cases.md", "utf8");
  for (const { warm, cold } of [...scanReadings, ...autoReadings]) {
    for (const { ms, ratio } of [warm, cold]) {
      assert.ok(guide.replace(/<[^>]*>/g, "").includes(ms + " ms") && guide.includes(ratio + "×"));
      assert.ok(markdown.includes(ms + " ms") && markdown.includes(ratio + "x"));
    }
  }
  const { databaseCases, agentCases, firstTask, starters } = await import("../src/data/use-cases.mjs");
  const { footprints, eventFootprint } = await import("../src/content/use-cases-tables.ts");
  const agentHtml = readFileSync("dist/agent-use-cases/index.html", "utf8");
  const agentMd = readFileSync("dist/agent-use-cases.md", "utf8");
  const cases = [...databaseCases, ...agentCases];
  assert.equal(cases.length, 11);
  assert.equal(new Set(cases.map(item => item.id)).size, cases.length);
  assert.ok(guide.includes(firstTask) && markdown.includes(firstTask));
  for (const [href] of starters) {
    assert.ok(guide.includes(`href="${href}"`) && markdown.includes(new URL(href, "https://treedb.dev").href));
  }
  const editions = [
    [guide, markdown, databaseCases, "https://treedb.dev/use-cases"],
    [agentHtml, agentMd, agentCases, "https://treedb.ai/use-cases"],
  ];
  for (const [guide, markdown, cases, base] of editions) {
    assert.equal(guide.match(/data-ui="ResultList.tasks"/g)?.length, 2);
    for (const { id, title, summary, primary, links } of cases) {
      const panel = guide.split(`<details id="${id}"`)[1]?.split("</details>")[0];
      assert.ok(panel && panel.includes(`<summary>${title}<span> ${summary}</span></summary>`), id);
      assert.ok(markdown.includes("## " + title) && markdown.includes(summary), id);
      for (const [href] of [primary, ...links]) {
        assert.ok(panel.includes(`href="${href}"`), href);
        assert.ok(markdown.includes(new URL(href, base).href));
      }
    }
  }
  const { jsonStudy } = await import("../src/data/jsonbench.mjs");
  for (const note of [jsonStudy.counts, jsonStudy.modes, jsonStudy.hashes, jsonStudy.timing, jsonStudy.tradeoff]) {
    assert.ok(guide.includes(note) && markdown.includes(note), note);
  }
  assert.match(eventFootprint, /excluding the write-ahead log/);
  assert.ok(guide.includes(eventFootprint) && markdown.includes(eventFootprint));
  assert.equal(footprints.length, 4);
  for (const [label, scope, tree, other] of footprints) {
    for (const value of [label, scope, tree, other]) assert.ok(agentHtml.includes(value) && agentMd.includes(value));
  }
});

test("Object Storage and the benchmark hub show the same two SearchBench cohorts", () => {
  const site = readFileSync("dist/object-storage/index.html", "utf8");
  const hub = readFileSync("dist/benchmarks/index.html", "utf8");
  const results = page => [...page.split('id="searchbench-1b-s3"')[1].split("</section>")[0].matchAll(/<table\b[^]*?<\/table>/g)].map(m => m[0]);
  assert.equal(results(site).length, 2);
  assert.deepEqual(results(site), results(hub));
});

test("the Markdown report follows the workload index and keeps the two Bluesky runs separate", async () => {
  const { database, agents, clickbench } = await import("../src/data/workloads.mjs");
  for (const [host, prefix, workloads] of [
    ["treedb.dev", "", [...database, clickbench]], ["treedb.ai", "agent-", agents],
  ]) {
    const report = readFileSync("dist/" + prefix + "benchmarks.md", "utf8");
    const full = readFileSync("dist/" + prefix + "llms-full.txt", "utf8");
    assert.ok(full.includes(report));
    const [intro, ...sections] = report.split(/^## /m);
    assert.equal(sections.length, workloads.length);
    for (const [i, { key, href, title, summary }] of workloads.entries()) {
      const url = new URL(href, `https://${host}/benchmarks`).href;
      assert.ok(intro.includes("[" + title + "](" + url + ")"), key);
      assert.ok(sections[i].startsWith(title + "\n\n" + summary), key);
      assert.ok(sections[i].includes("](" + url + ")"), key);
    }
    if (prefix) continue;
    const [billion, smaller] = sections[workloads.findIndex(item => item.key === "clickhouse")]
      .split("### Separate comparison on 10 million events");
    assert.ok(smaller.includes("https://treedb.dev/analytics#load-times"));
    for (const time of ["24.21 s", "24.27 s", "2.07 s"]) {
      assert.ok(smaller.includes(time) && !billion.includes(time), time);
    }
  }
});

test("the JSONBench report preserves the run conditions, SQL and both timing tables", async () => {
  const { cacheModes, clickhouseQueries } = await import("../src/data/queries.mjs");
  const { jsonStudy, jsonSources } = await import("../src/data/jsonbench.mjs");
  const page = readFileSync("dist/benchmarks/index.html", "utf8");
  const report = readFileSync("dist/benchmarks.md", "utf8");
  const guide = readFileSync("dist/use-cases.md", "utf8");
  for (const text of [page, report]) {
    for (const url of Object.values(jsonSources)) assert.ok(text.includes(url), url);
    for (const [key, value] of Object.entries(jsonStudy)) {
      if (key !== "example") assert.ok(text.includes(value), key);
    }
  }
  assert.ok(page.includes('id="clickhouse"') && report.includes("https://treedb.dev/benchmarks#clickhouse"));
  const [loaded, compacted] = report.split("### Optional ZSTD compaction");
  assert.ok(compacted);
  for (const query of clickhouseQueries) {
    assert.ok(report.includes("```sql\n" + query.sql + "\n```"), query.title);
    for (const { key, label } of cacheModes) {
      const cache = query[key];
      for (const [stage, sources] of [["postLoad", [guide, loaded]], ["compacted", [compacted]]]) {
        const { scan, auto } = cache[stage];
        const row = `| ${query.title} | ${label} | ${cache.clickhouse} ms | ${scan.ms} ms · ${scan.ratio}x | ${auto.ms} ms · ${auto.ratio}x |`;
        for (const source of sources) assert.ok(source.includes(row), row);
      }
    }
  }
});

test("query measurements stay in shared data, outside the templates", async () => {
  const { clickhouseQueries } = await import("../src/data/queries.mjs");
  const { CLICKBENCH_ROWS } = await import("../src/data/clickbench.mjs");
  const hub = readFileSync("src/pages/benchmarks.astro", "utf8");
  const guide = readFileSync("src/pages/use-cases.astro", "utf8");
  const tables = readFileSync("src/content/use-cases-tables.ts", "utf8");
  const queryTable = readFileSync("src/components/BenchmarkTable.astro", "utf8");
  const markdown = readFileSync("scripts/markdown.mjs", "utf8");
  const report = readFileSync("scripts/benchmark-report.mjs", "utf8");
  // Compare whole readings so unrelated measurements such as 274.68 ms and 4.68 ms do not collide.
  for (const template of [hub, guide, tables, queryTable, report]) {
    const literals = new Set(template.match(/(?<![\d.,])\d[\d.,]*(?: ms|×|x\b)/g));
    for (const { warm, cold } of clickhouseQueries) {
      for (const { postLoad } of [warm, cold]) {
        for (const reading of Object.values(postLoad)) {
          if (!reading) continue;
          for (const value of [reading.ms + " ms", reading.ratio + "×", reading.ratio + "x"]) {
            assert.ok(!literals.has(value), "Use the shared query record for " + value);
          }
        }
      }
    }
  }
  const clickbench = readFileSync("src/content/clickbench-tables.ts", "utf8");
  for (const [, best, median] of CLICKBENCH_ROWS) {
    for (const source of [clickbench, markdown]) {
      assert.ok(!source.includes(String(best)) && !source.includes(String(median)), "Use the shared ClickBench rows");
    }
  }
});

test("the workload index links to each published report and cites its results", async () => {
  const { database, agents, clickbench } = await import("../src/data/workloads.mjs");
  assert.equal(database.length + agents.length, 12);
  for (const [prefix, workloads] of [["", database], ["agent-", agents]]) {
    const body = readFileSync("dist/" + prefix + "benchmarks/index.html", "utf8");
    const index = body.split('id="benchmark-index"')[1].split(prefix ? 'id="agent-results"' : 'id="core-engine"')[0];
    assert.equal(index.includes('href="' + clickbench.href + '"'), !prefix);
    for (const { href, key, summary } of workloads) {
      assert.ok(index.includes('href="' + href + '"'), key);
      assert.ok(body.includes('data-suite-filter="' + key + '"'), key);
      const chapter = body.split('id="' + href.slice(1) + '"')[1].split('data-suite="')[1];
      assert.ok(chapter.startsWith(key + '"'), key);
      assert.ok(chapter.includes(summary), key);
      assert.ok(summary.split(/\s+/).length <= 35, key);
      // Independently transcribed summaries must stay consistent with the evidence.
      const evidence = chapter.slice(chapter.indexOf(summary) + summary.length).split('data-suite="')[0].replace(/<[^>]*>/g, "");
      for (const value of summary.match(/\b[\d,.]+ (?:docs\/s|ms|s\b)|\d+h \d+m \d+s|\d+m \d+s/g) ?? []) {
        const [number, unit] = value.split(" ");
        assert.ok((value.includes("m ") ? evidence.includes(value) : evidence.includes(number) && evidence.includes(unit)), key + " " + value);
      }
    }
  }
});

test("homepage examples and measured results lead to the same guides in HTML and Markdown", async () => {
  const { atlasDataSize, atlasReads } = await import("../src/data/atlas.mjs");
  const { jsonStudy } = await import("../src/data/jsonbench.mjs");
  const html = readFileSync("dist/index.html", "utf8");
  const guide = readFileSync("dist/index.md", "utf8");
  for (const url of [
    "/analytics#json-example", "/benchmarks#clickhouse", "/object-storage#browser-demo",
    "/object-storage#range-example", "/engine#index-example", "/docs#parquet-ingest", "/object-storage#go-snapshot",
    "/verification#lean-proofs", "/verification#power-loss", "/verification#scope",
  ]) {
    assert.ok(html.includes(`href="${url}"`), url);
    assert.ok(guide.includes(`](https://treedb.dev${url})`), url);
  }
  for (const text of [html, guide]) {
    assert.ok(text.includes(atlasReads[1].code) && text.includes(atlasDataSize));
  }
  assert.ok(html.includes(jsonStudy.example));
  assert.ok(guide.includes(jsonStudy.summary) && guide.includes(jsonStudy.counts) && guide.includes(jsonStudy.hashes));
});

test("the Go example and its output agree across the guides", async () => {
  const { goOpen, goPreview, goQuickstart, goResult } = await import("../src/data/go.mjs");
  const home = readFileSync("dist/index.html", "utf8");
  for (const step of goPreview) assert.ok(goOpen.includes(step.code));
  assert.match(goOpen, /if err := db\.SetSync\(.+; err != nil/);
  assert.match(goOpen, /value, err := db\.Get\(key\)\s+if err != nil/);
  for (const route of ["index", "docs", "engine"]) {
    const markdown = readFileSync(`dist/${route}.md`, "utf8");
    for (const { code } of goQuickstart) assert.ok(markdown.includes(code), route);
    assert.ok(markdown.includes(`Expected output: \`${goResult}\``));
  }
  const docs = readFileSync("dist/docs/index.html", "utf8");
  for (const html of [home, docs]) {
    assert.ok(html.includes("fmt.Println(string(value))"));
    assert.ok(html.includes(`print <code>${goResult}</code>`));
  }
  for (const route of ["engine", "analytics", "use-cases"]) {
    assert.ok(readFileSync(`dist/${route}/index.html`, "utf8").includes('href="/#quickstart"'), route);
  }
});

test("Atlas search and the Wasm build agree across the site and plain text guides", async () => {
  const { atlasBlockCommand, atlasBuild, atlasSearch, atlasSources, atlasReads, atlasRequests, atlasResult, atlasPipeline } = await import("../src/data/atlas.mjs");
  assert.equal(atlasSearch, "https://math.treedb.dev/?q=quantum+group");
  for (const path of readdirSync("dist", { recursive: true }).filter(p => /\.(html|md|txt|xml|js)$/.test(p))) {
    const text = readFileSync("dist/" + path, "utf8");
    assert.doesNotMatch(text, /formal-papers\.treedb\.dev/i, path);
    assert.doesNotMatch(text, /\/release\/manifest\.json/i, path);
  }
  for (const path of ["index.html", "index.md", "object-storage/index.html", "object-storage.md", "llms.txt", "llms-full.txt"]) {
    assert.ok(readFileSync("dist/" + path, "utf8").includes(atlasSearch), path);
  }
  assert.match(readFileSync("dist/docs/index.html", "utf8"), /href="\/object-storage#wasm-build"/);
  assert.match(readFileSync("dist/engine/index.html", "utf8"), /href="https:\/\/math\.treedb\.dev\/"/);
  assert.match(atlasBuild, /GOOS=js GOARCH=wasm go build/);
  assert.match(atlasBuild, /go env GOROOT\)\/lib\/wasm/);
  assert.match(atlasBuild, /cp "\$runtime\/wasm_exec\.js"/);
  for (const path of ["object-storage/index.html", "object-storage.md", "llms-full.txt"]) {
    const body = readFileSync("dist/" + path, "utf8")
      .replaceAll("&#34;", '"').replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&");
    assert.ok(body.includes(atlasBuild), path);
    assert.ok(body.includes(atlasBlockCommand), path);
    assert.ok(body.includes(atlasResult), path);
    assert.ok(body.includes(atlasRequests), path);
    for (const { detail } of atlasReads) assert.ok(body.includes(detail), path);
    for (const href of Object.values(atlasSources)) assert.ok(body.includes(href), href);
    for (const { code } of [...atlasReads, ...atlasPipeline]) assert.ok(body.includes(code), code);
  }
});

test("public pack queries, expected hits and templates agree across HTML and Markdown", async () => {
  const { publicPacks, templates, packInstall } = await import("../src/content/object-storage-examples.ts");
  for (const path of ["agent-docs/index.html", "agent-docs.md"]) {
    const page = readFileSync("dist/" + path, "utf8").replaceAll("&quot;", '"');
    assert.ok(page.includes(packInstall));
    for (const { code, result, href } of publicPacks) {
      assert.ok(page.includes(code) && page.includes(result) && page.includes(href), path);
      assert.doesNotMatch(code, /example\.org|my-bucket|--profile| mcp /);
    }
    for (const { code } of templates) assert.ok(page.includes(code));
  }
});

test("registry setup and local adapter commands match the released CLI", async () => {
  const { servers } = await import("../src/content/agent-examples.ts");
  const { traceCommand } = await import("../src/content/use-cases-examples.ts");
  const { autoSetup, syncRegistry } = await import("../src/data/setup.ts");
  const unwrapped = code => code.replace(/\\\n\s*/g, "");
  assert.match(unwrapped(autoSetup), /sync --config ~\/.config\/treedb-mcp\/repos.toml\n\s*treedb-repo-mcp repos status/);
  assert.match(servers.memory.code, /memory-serve --compat=server-memory --data-dir /);
  assert.match(servers.mem0.code, /memory-serve --enable-mem0-api --data-dir .* --http 127\.0\.0\.1:7338/);
  assert.match(servers.es.code, /daemon --repo "\$\(pwd\)" --no-github --enable-es-compat --http 127\.0\.0\.1:7339/);
  assert.match(traceCommand, /daemon --config \S+ --otlp-http --http 127\.0\.0\.1:7337/);
  for (const path of ["agent-home/index.html", "agent-use-cases/index.html", "agents.md", "agent-use-cases.md", "agent-docs.md"]) {
    const page = readFileSync("dist/" + path, "utf8").replaceAll("&quot;", '"');
    for (const { code } of Object.values(servers)) assert.ok(page.includes(code), path + " " + code);
    assert.doesNotMatch(page, /treedb-repo-mcp (serve |memory-serve [^\n<]*--db )/);
  }
  for (const path of ["install.sh", "agents-llms.txt", "agent-docs/index.html", "agents.md", "agent-docs.md", "agent-home/index.html"]) {
    const page = readFileSync("dist/" + path, "utf8");
    assert.ok(unwrapped(page).includes(syncRegistry.slice("treedb-repo-mcp ".length)), path);
    assert.doesNotMatch(page, /treedb-repo-mcp sync\n/);
  }
});

test("the layout guide compares the same measurements for all three storage layouts", async () => {
  const { layouts, layoutRows, queryResults, loadRows, matrixSource, comparisonSource } =
    await import("../src/content/analytics-tables.ts");
  assert.deepEqual(layouts.map(l => l.short), ["Row", "Hybrid", "Column"]);
  assert.deepEqual(layoutRows[0].slice(1), ["8.9 µs", "13.7 µs", "38.4 ms"]);
  assert.deepEqual(layoutRows[2].slice(1), ["621.01 ms", "0.82 ms", "3.62 ms"]);
  assert.equal(queryResults.length, 6);
  for (const path of ["analytics/index.html", "analytics.md"]) {
    const guide = readFileSync("dist/" + path, "utf8");
    for (const row of [...layoutRows, ...queryResults, ...loadRows]) {
      for (const cell of row) assert.ok(guide.includes(cell), path + " " + cell);
    }
    for (const item of [matrixSource, comparisonSource, "9,999,994", "ran it once", "write-ahead log"]) {
      assert.ok(guide.includes(item), path + " " + item);
    }
  }
  const home = readFileSync("dist/index.html", "utf8");
  assert.ok(home.includes('href="/analytics#aggregate-metadata"'));
});

test("docs share CLI examples and keep alternative imports separate", async () => {
  const { addRepo, dashboards, indexFolder, serveFolder, examples, okfSource, exampleSource } =
    await import("../src/content/docs-examples.ts");
  assert.equal(dashboards.length, 2);
  for (const { code, url } of dashboards) {
    assert.ok(code.includes("--http " + new URL(url).host));
    assert.equal(code.split("\n").length, 1);
  }
  for (const { code } of examples.filter(e => e.language === "sql")) {
    assert.equal(code.match(/\bCOPY\b/g)?.length, 1);
  }
  for (const path of ["docs/index.html", "docs.md", "agent-docs/index.html", "agent-docs.md"]) {
    const mcp = path.startsWith("agent-");
    const page = readFileSync("dist/" + path, "utf8").replaceAll("&quot;", '"').replaceAll("&#39;", "'");
    for (const value of mcp
      ? [addRepo, indexFolder, serveFolder, okfSource, ...dashboards.flatMap(d => [d.url, d.code])]
      : [exampleSource, ...examples.map(e => e.code)]) {
      assert.ok(page.includes(value), path + " " + value);
    }
    if (mcp) assert.match(page, /v0\.22\.0/);
    assert.doesNotMatch(page, /upcoming in the next tagged release/);
  }
});

test("ClickBench labels, SQL links and timings match the source rows", async () => {
  const { queries, groupedPct, querySource } = await import("../src/data/clickbench.mjs");
  const html = readFileSync("dist/clickbench/index.html", "utf8");
  const md = readFileSync("dist/clickbench.md", "utf8");
  assert.equal(queries.length, 43);
  assert.equal(groupedPct, "27.0%");
  for (const [i, q] of queries.entries()) {
    assert.equal(q.id, "Q" + String(i).padStart(2, "0"));
    assert.ok(q.label && q.best <= q.median && q.best <= q.first);
    assert.ok(q.best1m <= q.med1m && q.best100k <= q.med100k);
    assert.equal(q.href, querySource + "#L" + (6 + i));
    const row = html.split(`<details id="${q.id}">`)[1]?.split("</details>")[0];
    for (const token of [q.label, q.href, q.plan, q.best.toFixed(3) + " s", q.median.toFixed(3) + " s", q.first.toFixed(3) + " s"]) {
      assert.ok(row?.includes(token) && md.includes(token), q.id + " missing " + token);
    }
    const baseline = [q.best1m, q.med1m, q.best100k, q.med100k].map(v => v.toFixed(2) + " ms");
    assert.ok(md.includes([q.id, ...baseline].join(" | ")));
    for (const token of baseline) assert.ok(row.includes(token), q.id + " missing " + token);
  }
});

test("the code review workflows stay in sync across HTML, Markdown and LLM guides", async () => {
  const { ablationSummary, example, reviewSpecimen } = await import("../src/data/agents.mjs");
  const { prompts } = await import("../src/content/agent-examples.ts");
  assert.deepEqual(prompts.map(p => p.id), ["search", "handoff", "review", "daemon", "traces"]);
  assert.match(prompts[0].code, /search_code/);
  assert.match(prompts[1].code, /memory_handoff.*memory_pack/s);
  assert.match(prompts[2].code, /review_context/);
  assert.match(prompts[3].code, /\[auto_review\]/);
  assert.match(prompts[4].code, /--otlp-http/);
  for (const file of ["agent-home/index.html", "agents.md", "agents-llms.txt", "agent-llms-full.txt"]) {
    const text = readFileSync("dist/" + file, "utf8").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    const indices = prompts.map(p => text.indexOf(p.code));
    assert.ok(indices.every((idx, i) => idx >= 0 && (i === 0 || indices[i - 1] < idx)), file + " lost the workflow sequence");
    assert.ok(text.includes(reviewSpecimen.title) && text.includes(reviewSpecimen.href), file + " lost the live PR review specimen");
    assert.ok(text.includes(ablationSummary.headline), file + " lost the 5-PR ablation headline");
    for (const step of example.steps) assert.ok(text.includes(step.href), file + " missing " + step.href);
  }
  for (const file of ["agent-code-review.md", "agent-docs.md", "agents-llms.txt", "agent-benchmarks.md", "agents.md", "agent-llms-full.txt", "agent-code-review/index.html", "agent-home/index.html", "agent-docs/index.html", "agent-use-cases/index.html", "agent-benchmarks/index.html"]) {
    const text = readFileSync("dist/" + file, "utf8");
    assert.doesNotMatch(text, /Pylint|pylint-4603|#try-pylint/);
  }
});

test("agent client setup stays consistent and uses the verified installer", async () => {
  const { cliInstall, piCliInstall, setupScope, clients, autoSetup } = await import("../src/data/setup.ts");
  assert.match(cliInstall, /^PATH="\$HOME\/\.local\/bin:\$PATH"\nif ! command -v treedb-repo-mcp >\/dev\/null 2>\/dev\/null; then\n  if _tdb_inst="\$\(mktemp\)"; then\n    if curl -fsSL https:\/\/treedb\.ai\/install\.sh -o "\$_tdb_inst"; then\n      if sh "\$_tdb_inst"; then\n        rm -f "\$_tdb_inst"\n        hash -r 2>\/dev\/null \|\| true\n      else\n        rm -f "\$_tdb_inst"\n        false\n      fi\n    else\n      rm -f "\$_tdb_inst"\n      false\n    fi\n  else\n    false\n  fi\nfi$/s);
  assert.ok(!cliInstall.includes("--client pi"), "shared cliInstall must not require Pi CLI support for non-Pi clients");
  assert.match(piCliInstall, /if ! treedb-repo-mcp setup --client pi --dry-run >\/dev\/null 2>\/dev\/null; then/);
  assert.ok(autoSetup.startsWith(cliInstall));
  const site = readFileSync("dist/agent-home/index.html", "utf8");
  assert.match(site, /id="trace-title".*id="agent-benchmarks".*id="how-it-works".*id="setup"/s);
  const setup = site.split('id="setup"')[1].split("</section>")[0];
  assert.ok(setup.includes(setupScope) && setup.indexOf(setupScope) < setup.indexOf("data-copy-target"));
  for (const client of clients) {
    assert.ok(setup.includes('id="agents-tab-' + client.id + '"'));
    assert.ok(setup.indexOf('id="agents-tab-' + client.id + '"') < setup.indexOf("data-copy-target"));
    assert.ok(client.code.startsWith(client.id === "pi" ? piCliInstall : cliInstall));
    assert.ok(client.prompt.includes(setupScope) && client.prompt.includes(client.code));
  }
});

test("Codex and Pi code-review setup, billing guidance, and /dashboard?view=reviews stay in sync across HTML, Markdown, and llms guides", async () => {
  const {
    codeReviewLinks,
    codexInteractiveSetup,
    codexReviewConfig,
    codexVsPiTable,
    githubAppReviewConfig,
  } = await import("../src/data/code-review.mjs");
  const { codeReviewCodexConfig, codeReviewConfig } = await import("../src/content/use-cases-examples.ts");
  assert.equal(
    codeReviewLinks.codexGuide,
    "https://github.com/tree-db/treedb-repo-mcp/blob/main/docs/codex-code-review.md",
  );
  assert.equal(
    codeReviewLinks.codexConfigExample,
    "https://github.com/tree-db/treedb-repo-mcp/blob/main/examples/pr-review-demo/repos.codex.example.toml",
  );
  assert.match(codexInteractiveSetup, /codex login/);
  assert.match(codexInteractiveSetup, /setup --client codex/);
  assert.match(codexInteractiveSetup, /~\/\.codex\/config\.toml/);
  assert.match(codexInteractiveSetup, /treedb-code-review/);
  assert.match(codexReviewConfig, /runner = "codex"/);
  assert.match(codexReviewConfig, /runner_effort = "medium"/);
  assert.match(codexReviewConfig, /max_followup_rounds = 2/);
  assert.match(codexReviewConfig, /mode = "shadow"/);
  assert.match(codeReviewCodexConfig, /runner = "codex"/);
  assert.match(codeReviewConfig, /runner = "pi"/);
  assert.equal(codexVsPiTable.rows.length, 3);
  assert.doesNotMatch(githubAppReviewConfig, /\/dashboard\/operations/);

  const unescapeHtml = text =>
    text.replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

  const reviewHtml = unescapeHtml(readFileSync("dist/agent-code-review/index.html", "utf8"));
  const reviewMd = readFileSync("dist/agent-code-review.md", "utf8");
  const docsHtml = unescapeHtml(readFileSync("dist/agent-docs/index.html", "utf8"));
  const docsMd = readFileSync("dist/agent-docs.md", "utf8");
  const agentLlms = readFileSync("dist/agents-llms.txt", "utf8");
  const agentFull = readFileSync("dist/agent-llms-full.txt", "utf8");

  assert.ok(reviewHtml.includes('id="setup"'), "agent-code-review must preserve id=setup");
  assert.ok(reviewHtml.includes('id="configure"'), "agent-code-review must expose id=configure");
  assert.ok(reviewHtml.includes('href="#configure"'), "agent-code-review nav must link to #configure");
  assert.ok(docsHtml.includes('id="code-review-setup"'), "agent-docs must preserve id=code-review-setup");

  for (const [label, text] of [
    ["agent-code-review/index.html", reviewHtml],
    ["agent-code-review.md", reviewMd],
    ["agent-llms-full.txt", agentFull],
  ]) {
    for (const token of [
      codexInteractiveSetup,
      codexReviewConfig,
      githubAppReviewConfig,
      codeReviewLinks.codexGuide,
      codeReviewLinks.codexConfigExample,
      "codex login",
      "OPENAI_API_KEY",
      "codex exec resume",
      "/dashboard?view=reviews",
      "Check HEAD",
    ]) {
      assert.ok(text.includes(token), `${label} missing ${token}`);
    }
    assert.doesNotMatch(text, /\/dashboard\/operations/, `${label} still has stale /dashboard/operations`);
  }

  for (const [label, text] of [
    ["agent-docs/index.html", docsHtml],
    ["agent-docs.md", docsMd],
  ]) {
    for (const token of [
      codeReviewCodexConfig,
      codeReviewConfig,
      codeReviewLinks.codexGuide,
      "treedb-repo-mcp doctor",
      "codex login",
      "/dashboard?view=reviews",
    ]) {
      assert.ok(text.includes(token), `${label} missing ${token}`);
    }
    assert.doesNotMatch(text, /\/dashboard\/operations/, `${label} still has stale /dashboard/operations`);
  }

  assert.ok(agentLlms.includes(codeReviewLinks.codexGuide), "agents-llms.txt missing docs/codex-code-review.md");
  assert.ok(agentLlms.includes("/dashboard?view=reviews"), "agents-llms.txt missing /dashboard?view=reviews");
  assert.doesNotMatch(agentLlms, /\/dashboard\/operations/, "agents-llms.txt still has stale /dashboard/operations");
});
