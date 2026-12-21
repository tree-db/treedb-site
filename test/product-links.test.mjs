import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { previews } from "../src/data/share.mjs";
import { loadWorker, makeMockEnv } from "../scripts/worker-preview.mjs";
import { bookmarks } from "../src/data/bookmarks.ts";

const database = "https://treedb.dev";
const agents = "https://treedb.ai";

test("the public navigation, examples and Markdown links resolve on their own host", async () => {
  const { handleRequest } = await loadWorker();
  const env = makeMockEnv();
  const cache = new Map();
  async function read(url) {
    const { origin, pathname } = new URL(url);
    const key = origin + pathname;
    if (!cache.has(key)) {
      const response = await handleRequest(new Request(key), env);
      assert.equal(response.status, 200, key);
      cache.set(key, await response.text());
    }
    return cache.get(key);
  }

  for (const origin of [database, agents]) {
    const xml = await read(origin + "/sitemap.xml");
    const pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
    const files = [origin + "/llms.txt", origin + "/llms-full.txt"];
    for (const address of pages) {
      const html = await read(address);
      const alternate = html.match(/rel="alternate" type="text\/markdown" href="([^"]+)"/)?.[1];
      if (!new URL(address).pathname.startsWith("/blog")) assert.ok(alternate, address);
      if (alternate) files.push(new URL(alternate, address).href);
      const main = html.split("<footer")[0];
      for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
        const url = new URL(href.replaceAll("&amp;", "&"), address);
        if (![agents, database].includes(url.origin)) continue;
        if (url.origin !== origin) assert.ok(!main.includes('href="' + href + '"'), address + " → " + url);
        await checkLink(address, url);
      }
    }
    for (const address of files) {
      assert.equal(new URL(address).origin, origin);
      const guide = await read(address);
      for (const [, href] of guide.matchAll(/\]\((https:\/\/treedb\.(?:ai|dev)\/[^\s)]*)\)/g)) {
        const url = new URL(href);
        assert.equal(url.origin, origin, address + " → " + url);
        await checkLink(address, url);
      }
    }
  }

  async function checkLink(source, url) {
    const html = await read(url);
    if (!url.hash) return;
    const id = decodeURIComponent(url.hash.slice(1));
    assert.ok(html.includes('id="' + id + '"') || html.includes('data-suite-filter="' + id + '"'), source + " → " + url);
  }
});

test("moved bookmarks have a single public MCP destination and a script-free link", async () => {
  const { handleRequest } = await loadWorker();
  const env = makeMockEnv();
  const get = async url => (await handleRequest(new Request(url), env)).text();
  for (const [route, { path, ids }] of Object.entries(bookmarks)) {
    const source = await get(database + route);
    const target = await get(agents + path);
    assert.ok(source.includes('href="' + agents + path + '" data-mcp-bookmarks="' + ids + '"'));
    for (const id of ids.split(" ")) {
      assert.ok(!source.includes('id="' + id + '"'), route + "#" + id);
      assert.ok(target.includes('id="' + id + '"') || target.includes('data-suite-filter="' + id + '"'), path + "#" + id);
    }
  }
});

test("only shared assets bypass product routing", async () => {
  const config = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  // A wildcard exclusion lets the asset binding return the database 404
  // for unknown agent assets before the Worker can handle the request.
  assert.doesNotMatch(config, /"!\/[^"]*\*/);
  const { handleRequest } = await loadWorker();
  const env = makeMockEnv();
  const get = path => handleRequest(new Request(agents + path), env);
  for (const { image } of previews) {
    const path = "/" + image + "?v=test";
    const response = await get(path);
    assert.equal(response.status, 301, image);
    assert.equal(response.headers.get("location"), database + path);
  }
  assert.equal((await get("/og-agents.png")).status, 200);
  for (const path of ["/fonts/missing.otf", "/og-missing.png"]) {
    const response = await get(path);
    assert.equal(response.status, 404);
    assert.match(await response.text(), /Page not found — TreeDB for Agents/);
  }
});
