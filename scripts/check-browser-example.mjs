import assert from "node:assert/strict";
import { goAdd, goKey, goResult } from "../src/data/go.mjs";

export async function checkBrowserExample(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const demo = page.locator("#browser-demo");
  const input = demo.getByRole("textbox");
  const output = demo.getByRole("status").locator("span");
  const fallback = demo.locator("[data-static]");
  const wait = state => demo.locator(`[data-state="${state}"]`).waitFor();
  const press = name => demo.locator(`[data-control="${name}"]`).press("Enter");
  const requests = [];
  page.on("request", request => requests.push(request));
  try {
    await page.route("https://**/*", route => route.fulfill({ body: "" }));
    await page.goto(origin);
    await page.evaluate(() => document.fonts.ready);
    await input.waitFor();
    assert.equal(await demo.locator("[data-key]").textContent(), goKey);
    assert.equal(await input.inputValue(), goResult);
    assert.ok(await fallback.isHidden());
    const run = demo.locator('[data-control="write"]');
    for (const [width, height] of [[320, 740], [390, 844]]) {
      await page.setViewportSize({ width, height });
      const box = await run.boundingBox();
      assert.ok(box.height >= 44 && box.y + box.height <= height, `Write action at ${width}px`);
    }
    await press("read");
    await wait("empty");
    await press("clear");
    await wait("clear");
    assert.ok(!requests.some(request => request.url().includes("/demo/")));

    // Some browsers expose OPFS in private windows but reject access.
    await page.evaluate(() => {
      navigator.storage.getDirectory = async () => { throw new DOMException("Blocked", "UnknownError"); };
    });
    for (const action of ["write", "read", "clear"]) {
      await press(action);
      await wait("error");
      assert.match(await demo.getByRole("status").textContent(), /Browser storage unavailable/);
      assert.ok(await fallback.isVisible());
    }
    assert.ok(!requests.some(request => request.url().includes("/demo/")));
    await page.evaluate(() => { delete navigator.storage.getDirectory; });

    // Leaving the page while storage opens must not start a late write.
    await page.evaluate(() => {
      const open = navigator.storage.getDirectory.bind(navigator.storage);
      navigator.storage.getDirectory = async () => {
        window.dispatchEvent(new Event("pagehide"));
        return open();
      };
    });
    await press("write");
    await wait("error");
    assert.match(await demo.getByRole("status").textContent(), /Run interrupted/);
    assert.ok(!requests.some(request => request.url().includes("/demo/")));
    await page.evaluate(() => { delete navigator.storage.getDirectory; });

    // Block the first download, then retry the same value with the real Worker.
    await page.route("**/treedb.wasm.br", route => route.abort(), { times: 1 });
    const first = "Oʻahu 🌴";
    await input.fill(first);
    await input.press("Tab");
    assert.ok(await run.evaluate(button => button === document.activeElement));
    await page.keyboard.press("Enter");
    await wait("error");
    assert.ok(await fallback.isVisible());
    assert.match(await fallback.textContent(), /Expected output/);
    await press("write");
    await wait("success");
    assert.equal(await output.textContent(), first);
    assert.ok(await fallback.isHidden());
    assert.ok(await run.evaluate(button => button === document.activeElement));

    const second = "<b>local-demo-value</b>";
    await input.fill(second);
    await input.press("Enter");
    await wait("success");
    assert.equal(await output.textContent(), second);
    assert.equal(await output.locator("b").count(), 0);
    await page.reload();
    await press("read");
    await wait("success");
    assert.equal(await output.textContent(), second);
    assert.ok(requests.some(request => request.url().endsWith("/treedb.wasm.br")));
    for (const request of requests) {
      assert.equal(request.method(), "GET");
      assert.ok(!request.url().includes("local-demo-value"));
    }

    const namespace = "gomap-treedb-opfs-v1";
    await page.evaluate(async name => {
      const area = await (await navigator.storage.getDirectory()).getDirectoryHandle(name);
      await area.getDirectoryHandle("unrelated", { create: true });
    }, namespace);
    await press("clear");
    await wait("clear");
    await press("read");
    await wait("empty");
    assert.deepEqual(await page.evaluate(async name => {
      const area = await (await navigator.storage.getDirectory()).getDirectoryHandle(name);
      return Array.fromAsync(area.keys());
    }, namespace), ["unrelated"]);
    assert.equal(await input.inputValue(), goResult);
    await demo.locator('[data-live] a[href="/#quickstart"]').press("Enter");
    assert.equal(new URL(page.url()).hash, "#quickstart");
    assert.ok(await page.locator("#quickstart h2").first().evaluate(el =>
      el.getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom
    ));

    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async () => { throw Error("Blocked"); } },
      });
      document.execCommand = () => false;
    });
    const copy = page.locator("#add-to-project [data-copy-text]");
    await copy.press("Enter");
    assert.equal(await copy.innerText(), "Copy failed");
    assert.ok(await copy.evaluate(el => document.activeElement === el));
    const command = page.locator("#add-to-project pre");
    await command.selectText();
    assert.equal(await page.evaluate(() => getSelection().toString()), goAdd);
  } finally {
    await page.close();
  }

  const plain = await browser.newPage({ javaScriptEnabled: false });
  try {
    await plain.goto(origin + "/#browser-demo");
    assert.ok(await plain.locator("#browser-demo [data-live]").isHidden());
    assert.ok(await plain.locator('#browser-demo [data-static] a[href="/#quickstart"]').isVisible());
  } finally {
    await plain.close();
  }
}
