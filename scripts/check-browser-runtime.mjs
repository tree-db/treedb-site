import assert from "node:assert/strict";

export async function checkBrowserRuntime(browser, origin) {
  const page = await browser.newPage();
  const base = origin + "/demo/fc572a5-br/";
  const assets = new Set(["worker.js", "opfs.js", "wasm_exec.js", "treedb.wasm.br"].map(name => base + name));
  const input = { worker: base + "worker.js", store: "site-check", value: "Honolulu 🌴" };
  const urls = [];
  page.on("request", request => urls.push(request.method() + " " + request.url()));
  try {
    // A minimal document isolates the Worker from page navigation and analytics.
    await page.route(origin + "/probe", route => route.fulfill({ contentType: "text/html", body: "<title>Test</title>" }));
    for (const write of [true, false]) {
      await page.goto(origin + "/probe");
      const result = await page.evaluate(async ({ worker, store, value, write }) => {
        const db = new Worker(worker);
        const other = new Worker(worker);
        const key = new TextEncoder().encode("city:hnl");
        const call = (client, op, data = {}) => new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("Timed out on " + op)), 20000);
          client.onerror = event => reject(new Error(event.message));
          client.onmessage = ({ data }) => {
            clearTimeout(timeout);
            if (data.error) reject(new Error(data.error));
            else resolve(data.value);
          };
          client.postMessage({ id: op, store, op, ...data });
        });
        try {
          await call(db, "open");
          const conflict = await call(other, "open").then(() => "", error => error.message);
          if (write) {
            await call(db, "set", { key, value: new TextEncoder().encode(value) });
            await call(db, "close");
            await call(db, "open");
          }
          const saved = await call(db, "get", { key });
          await call(db, "close");
          return { conflict, value: new TextDecoder().decode(saved) };
        } finally {
          db.terminate();
          other.terminate();
        }
      }, { ...input, write });
      assert.equal(result.value, input.value);
      assert.match(result.conflict, /already has an owner/);
    }
    const expected = new Set([origin + "/probe", ...assets].map(url => "GET " + url));
    assert.deepEqual(new Set(urls), expected);
  } finally {
    await page.close();
  }
}
