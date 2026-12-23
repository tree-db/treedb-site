import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { brotliDecompressSync, gunzipSync } from "node:zlib";

const digest = data => createHash("sha256").update(data).digest("hex");
const directory = "dist/demo/fc572a5";
const brotliDirectory = "dist/demo/fc572a5-br";

test("the browser Worker ships only the pinned runtime, compressed engine and notices", () => {
  const entries = readFileSync("examples/browser/SHA256SUMS", "utf8").trim().split("\n").map(line => line.split("  "));
  assert.deepEqual(readdirSync(directory).sort(), entries.map(([, name]) => name).sort());
  for (const [hash, name] of entries) {
    assert.equal(digest(readFileSync(`${directory}/${name}`)), hash, name);
  }
  const gzip = readFileSync(`${directory}/treedb.wasm.gz`);
  assert.equal(gzip.length, 8_745_080);
  const module = gunzipSync(gzip);
  assert.equal(digest(module), "1d2bb80b328f32694c64d3c1de855665b4ff2c4a33e2784f8ae5627ac36290d1");
  assert.ok(WebAssembly.validate(module));

  const brEntries = readFileSync("examples/browser/SHA256SUMS-br", "utf8").trim().split("\n").map(line => line.split("  "));
  assert.deepEqual(readdirSync(brotliDirectory).sort(), brEntries.map(([, name]) => name).sort());
  for (const [hash, name] of brEntries) {
    assert.equal(digest(readFileSync(`${brotliDirectory}/${name}`)), hash, name);
  }
  const brotli = readFileSync(`${brotliDirectory}/treedb.wasm.br`);
  assert.equal(brotli.length, 6_211_722);
  const brModule = brotliDecompressSync(brotli);
  assert.equal(digest(brModule), "1d2bb80b328f32694c64d3c1de855665b4ff2c4a33e2784f8ae5627ac36290d1");
  assert.ok(WebAssembly.validate(brModule));
});

test("the same local example and source links are discoverable without client rendering", () => {
  const contents = path => readFileSync(`dist/${path}`, "utf8");
  for (const path of ["index.html", "palette/index.html"]) {
    const html = contents(path);
    assert.match(html, /id="browser-demo"/);
    assert.match(html, /5\.9 MiB download/);
    assert.match(html, /Go example · Expected output/);
    assert.match(html, /href="\/engine#browser"/);
    assert.doesNotMatch(html, /(?:src|href)="\/demo\//);
  }
  for (const path of ["index.md", "engine.md", "docs.md", "llms-full.txt"]) {
    assert.ok(contents(path).includes("https://treedb.dev/#browser-demo"), path);
  }
  for (const path of ["engine/index.html", "engine.md"]) {
    assert.match(contents(path), /examples\/treedb_browser/);
    assert.match(contents(path), /examples\/browser/);
    assert.match(contents(path), /OPFS/);
  }
});
