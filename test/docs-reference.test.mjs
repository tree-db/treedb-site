import assert from "node:assert/strict";
import test from "node:test";
import { loadWorker, makeMockEnv } from "../scripts/worker-preview.mjs";

test("Go-style documentation hub, guides, and package API reference serve HTML and Markdown", async () => {
  const { handleRequest } = await loadWorker();
  const env = makeMockEnv();

  const get = async (url, headers = {}) => handleRequest(new Request(url, { headers }), env);

  // 1. /docs hub exposes search, concepts, developer guides, and package reference
  const hubRes = await get("https://treedb.dev/docs");
  assert.equal(hubRes.status, 200);
  const hubHtml = await hubRes.text();
  assert.match(hubHtml, /data-ui="DocSearch\.reference"/);
  assert.match(hubHtml, /href="\/docs\/concepts\/architecture"/);
  assert.match(hubHtml, /href="\/docs\/guides\/sql-quickstart"/);
  assert.match(hubHtml, /href="\/docs\/pkg"/);

  // 2. /docs/pkg directory serves HTML and Accept: text/markdown
  const pkgDirRes = await get("https://treedb.dev/docs/pkg");
  assert.equal(pkgDirRes.status, 200);
  const pkgDirHtml = await pkgDirRes.text();
  assert.match(pkgDirHtml, /treedb\.dev\/collections/);
  assert.match(pkgDirHtml, /treedb\.dev\/sql/);
  assert.match(pkgDirHtml, /treedb\.dev\/protocol\/pgwire/);

  const pkgDirMdRes = await get("https://treedb.dev/docs/pkg", { Accept: "text/markdown" });
  assert.equal(pkgDirMdRes.status, 200);
  assert.match(pkgDirMdRes.headers.get("content-type") || "", /text\/markdown/);
  assert.match(await pkgDirMdRes.text(), /# Go Package Reference/);

  // 3. Individual Go package pages render overview, Index, symbols, and runnable Examples
  for (const [slug, symbol, expectedOutput] of [
    ["treedb", "example-Open", "Honolulu"],
    ["engine/kv", "example-Open", "v"],
    ["collections", "CollectionManager", "Found Ada (u1)"],
    ["sql", "OpenDB", "top dept=eng cnt=1 total=120"],
  ]) {
    const res = await get(`https://treedb.dev/docs/pkg/${slug}`);
    assert.equal(res.status, 200, slug);
    const html = await res.text();
    assert.match(html, /data-ui="GoPackageDoc\.reference"/);
    assert.ok(html.includes(symbol), `${slug} missing ${symbol}`);
    assert.ok(html.includes(expectedOutput), `${slug} missing example output ${expectedOutput}`);
  }

  // 3b. Search index includes all exported functions and type constructors, and pkg Markdown preserves type-attached APIs
  assert.ok(hubHtml.includes("treedb.ParseProfile"), "search index missing treedb.ParseProfile");
  assert.ok(hubHtml.includes("pgwire.New"), "search index missing pgwire.New");
  const pgwireMdRes = await get("https://treedb.dev/docs/pkg/protocol/pgwire", { Accept: "text/markdown" });
  assert.equal(pgwireMdRes.status, 200);
  const pgwireMd = await pgwireMdRes.text();
  assert.match(pgwireMd, /#### func New/);

  // 4. Synced guides serve prose + Markdown alternate
  const guideRes = await get("https://treedb.dev/docs/guides/sql-quickstart");
  assert.equal(guideRes.status, 200);
  const guideHtml = await guideRes.text();
  assert.match(guideHtml, /data-ui="DocProse\.guide"/);
  assert.match(guideHtml, /TreeDB Pure-Go SQL Quickstart/);

  const guideMdRes = await get("https://treedb.dev/docs/guides/sql-quickstart", { Accept: "text/markdown" });
  assert.equal(guideMdRes.status, 200);
  assert.match(await guideMdRes.text(), /# TreeDB Pure-Go SQL Quickstart/);

  // 5. Host isolation: treedb.ai/docs stays MCP docs; /docs/pkg/* redirects to treedb.dev
  const aiDocsRes = await get("https://treedb.ai/docs");
  assert.equal(aiDocsRes.status, 200);
  assert.match(await aiDocsRes.text(), /treedb-repo-mcp|MCP/i);

  const aiPkgRedirect = await get("https://treedb.ai/docs/pkg/treedb");
  assert.equal(aiPkgRedirect.status, 301);
  assert.equal(aiPkgRedirect.headers.get("location"), "https://treedb.dev/docs/pkg/treedb");

  // 6. Embedded Rust & Python bindings guide serves HTML + Markdown + treedb.ai 301 redirect
  const ebRes = await get("https://treedb.dev/docs/guides/embedded-bindings");
  assert.equal(ebRes.status, 200);
  const ebHtml = await ebRes.text();
  assert.match(ebHtml, /Embedded Bindings \(Rust and Python\)/);

  const ebMdRes = await get("https://treedb.dev/docs/guides/embedded-bindings", { Accept: "text/markdown" });
  assert.equal(ebMdRes.status, 200);
  assert.match(await ebMdRes.text(), /# Embedded Bindings \(Rust and Python\)/);

  const aiEbRedirect = await get("https://treedb.ai/docs/guides/embedded-bindings");
  assert.equal(aiEbRedirect.status, 301);
  assert.equal(aiEbRedirect.headers.get("location"), "https://treedb.dev/docs/guides/embedded-bindings");
});
