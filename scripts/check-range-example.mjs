import assert from "node:assert/strict";
import { atlas, atlasBlockBytes, atlasBlockCommand, atlasRange, atlasSources } from "../src/data/atlas.mjs";

export async function checkRangeExample(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  const demo = page.locator("#range-example");
  const button = demo.getByRole("button");
  const status = demo.getByRole("status");
  const segment = { object_key: "objects/ab/" + "abcd".repeat(16) + "/value-l255-000001.log", sha256: "abcd".repeat(16), bytes: 33540458 };
  const url = new URL("./release/v1/" + segment.object_key, atlas).href;
  let current = segment;
  let reply = { status: 200, body: "ignored range" };
  const requests = [];
  const cors = { "access-control-allow-origin": "*" };
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(6500);
  try {
    await page.route("https://**/*", async route => {
      const request = route.request();
      if (request.url() === atlasSources.manifest) {
        requests.push(request.url());
        return route.fulfill({ headers: cors, json: { block_size: atlasBlockBytes, remote_segments: [current] } });
      }
      if (request.url() === url) {
        requests.push([request.url(), request.headers().range]);
        return route.fulfill({ headers: cors, ...reply });
      }
      return route.abort();
    });
    await page.goto(origin + "/object-storage/");
    await button.waitFor();
    assert.deepEqual(requests, []);
    const press = async state => {
      const start = requests.length;
      await button.press("Enter");
      await page.locator(`#range-example[data-state="${state}"]`).waitFor();
      assert.deepEqual(requests.slice(start), [atlasSources.manifest, [url, "bytes=" + atlasRange]]);
      assert.ok(await button.evaluate(el => el === document.activeElement));
      assert.ok(!await button.getAttribute("aria-disabled"));
    };
    await press("error");
    assert.match(await status.textContent(), /full file/);
    assert.match(await button.textContent(), /Retry/);
    reply = { status: 206, body: Buffer.alloc(32) };
    await press("error");
    assert.match(await status.textContent(), /didn’t match/);
    reply = { status: 206, body: Buffer.alloc(atlasBlockBytes + 1) };
    await press("error");
    assert.match(await status.textContent(), /didn’t match/);
    reply = {
      status: 206, body: Buffer.alloc(atlasBlockBytes),
      headers: { ...cors, "access-control-expose-headers": "Content-Range", "content-range": "bytes 1-131072/33540458" },
    };
    await press("error");
    // Like the public Atlas, a CORS response may hide Content-Range from JavaScript.
    reply = { status: 206, body: Buffer.alloc(atlasBlockBytes) };
    await press("success");
    assert.match(await status.textContent(), /HTTP 206 · 131,072 bytes received/);
    assert.match(await status.textContent(), /0\.39% of a 33,540,458-byte file/);
    assert.ok(await demo.evaluate(el => el.scrollWidth <= el.clientWidth));
    for (const bad of [
      { ...segment, object_key: "https://example.net/other" },
      { ...segment, object_key: "objects/cd/" + "abcd".repeat(16) + "/value-l255-000001.log" },
      { ...segment, sha256: "ab" + "00".repeat(31) },
      { ...segment, object_key: "objects/ab/" + "abcd".repeat(16) + "/other-l255-000001.log" },
      { ...segment, bytes: atlasBlockBytes - 1 },
    ]) {
      const before = requests.length;
      current = bad;
      await button.press("Enter");
      await page.locator('#range-example[data-state="error"]').waitFor();
      assert.deepEqual(requests.slice(before), [atlasSources.manifest]);
      assert.match(await status.textContent(), /format changed/);
    }
    await page.getByRole("link", { name: "Inspect the request" }).press("Enter");
    const panel = page.locator("#browser-reads[open]");
    assert.equal(await panel.locator("pre").textContent(), atlasBlockCommand);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
