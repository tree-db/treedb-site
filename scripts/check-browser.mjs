import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { loadRows, queryColumns, queryResults } from "../src/content/analytics-tables.ts";
import { eventsOutput, eventsSteps, eventsZip, indexOutput, indexSteps, indexZip } from "../src/data/collections.mjs";
import { goAdd, goQuickstart, keyZip, rangeZip, runKeyZip, scanSteps } from "../src/data/go.mjs";
import { goModule } from "../src/data/go-package.ts";
import { examples as parquetExamples } from "../src/content/docs-examples.ts";
import { mirrorExample, parquetExample } from "../src/content/object-storage-examples.ts";
import { parquetZip, snapshotSetup, snapshotZip } from "../src/data/snapshot.mjs";
import { useWorker } from "./worker-preview.mjs";
import { agents, database, engineOperations } from "../src/data/workloads.mjs";
import { databaseCases, agentCases, starters } from "../src/data/use-cases.mjs";
import { policies, count, operationMatrix } from "../src/data/engine.mjs";
import { reviewSpecimen } from "../src/data/agents.mjs";
import { prompts } from "../src/content/agent-examples.ts";
import { cliInstall, setupScope } from "../src/data/setup.ts";
import { previews as shareCards } from "../src/data/share.mjs";
import { dist, launchBrowser, server } from "./preview-server.mjs";
import { checkAgentHome, checkAgentTable, checkFirstVisit } from "./check-agent-home.mjs";
import { checkRangeExample } from "./check-range-example.mjs";
import { checkBrowserExample } from "./check-browser-example.mjs";
import { checkBrowserRuntime } from "./check-browser-runtime.mjs";
import { checkAgentPalette } from "./check-agent-palette.mjs";

const pages = [
  "/", "/use-cases/", "/engine/", "/object-storage/", "/distributed/", "/analytics/",
  "/benchmarks/", "/clickbench/", "/verification/", "/docs/", "/palette/", "/pallette/", "/404.html",
];
const origin = "https://treedb.dev";
const agent = "https://treedb.ai";
async function open(page, path) {
  const result = await page.goto(new URL(path, origin).href);
  assert.equal(result?.status(), 200, `Could not load ${path} from ${dist}`);
  await page.evaluate(() => document.fonts.ready);
}

async function assertLayout(page, theme) {
  const state = await page.evaluate(() => {
    const root = document.documentElement;
    return {
      theme: root.dataset.theme,
      canvas: getComputedStyle(root).getPropertyValue("--bg").trim(),
      meta: document.querySelector('meta[name="theme-color"]')?.content,
      width: root.clientWidth,
      scrollWidth: Math.max(root.scrollWidth, document.body.scrollWidth),
    };
  });
  const label = `${new URL(page.url()).pathname} ${state.width}px ${theme}`;
  assert.equal(state.theme, theme, label);
  assert.match(state.canvas, /^#[\da-f]{6}$/i, label);
  assert.equal(state.meta, state.canvas, label);
  assert.ok(state.scrollWidth <= state.width, `${label} overflows to ${state.scrollWidth}px`);
}

async function checkNavigation(page, mobile) {
  await open(page, "/");
  await page.keyboard.press("Tab");
  assert.ok(await page.locator(".skip-link:focus").count(), "Skip link must be the first tab stop");
  await page.keyboard.press("Enter");
  await page.waitForSelector("main:focus");
  const primary = page.getByRole("navigation", { name: "Primary" });
  if (mobile) {
    await open(page, "/");
    const menu = page.locator("[data-nav-toggle]");
    assert.ok(await primary.isHidden());
    await menu.press("Space");
    assert.equal(await menu.getAttribute("aria-expanded"), "true");
    assert.ok(await primary.isVisible());
    for (const link of await primary.getByRole("link").all()) {
      await page.keyboard.press("Tab");
      assert.ok(await link.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return document.activeElement === el && rect.top >= 0 && rect.bottom <= innerHeight;
      }), `Menu link out of reach: ${await link.textContent()}`);
    }
    await page.keyboard.press("Escape");
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    assert.equal(await menu.evaluate((element) => document.activeElement === element), true);
    await menu.press("Enter");
    await page.locator(".site-header .brand-mark").focus();
    assert.ok(await primary.isHidden(), "Moving out of the drawer should dismiss it");
    await menu.press("Enter");
  }
  await Promise.all([
    page.waitForURL(/\/benchmarks\/?$/),
    primary.getByRole("link", { name: "Benchmarks", exact: true }).press("Enter"),
  ]);
  if (mobile) await page.locator("[data-nav-toggle]").press("Enter");
  assert.equal(await primary.getByRole("link", { name: "Benchmarks", exact: true }).getAttribute("aria-current"), "page");
}

async function captureCopies(page) {
  // Exercise the real handler without replacing a local user's clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    configurable: true, // Several examples can share one page.
    value: { writeText: async text => { window.copiedCommand = text; } },
  }));
}

async function checkGoSteps(page, workbench, steps) {
  await captureCopies(page);
  const initialURL = page.url();
  const tabs = workbench.getByRole("tab");
  const copy = workbench.locator("[data-copy-active]");
  assert.equal(await tabs.count(), steps.length);
  for (const [index, { code, label, language }] of steps.entries()) {
    await tabs.nth(index).press("Enter");
    assert.equal(page.url(), initialURL);
    assert.equal(await copy.textContent(), "Copy");
    assert.ok((await copy.getAttribute("aria-label")).includes(label));
    const block = workbench.getByRole("tabpanel").locator("pre").first();
    assert.equal(await block.textContent(), code);
    assert.ok(await block.evaluate(el => el.scrollWidth <= el.clientWidth), "Clipped example");
    if (!language) {
      const lines = await block.evaluate(el => {
        const css = getComputedStyle(el);
        const height = el.scrollHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
        return Math.round(height / parseFloat(css.lineHeight));
      });
      assert.equal(lines, code.split("\n").length, "Unexpected line break in shell commands");
    }
    await copy.press("Enter");
    await copy.press("Enter");
    assert.equal(await copy.textContent(), "Copied");
    assert.equal(await page.evaluate(() => window.copiedCommand), code);
  }
}

async function checkProject(page, section, zip) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    section.locator(`a[href="${zip}"]`).press("Enter"),
  ]);
  assert.equal(download.suggestedFilename(), zip.split("/").at(-1));
  assert.equal(await download.failure(), null);
  assert.deepEqual(await readFile(await download.path()), await readFile(dist + zip));
  await download.delete();
}

async function checkJSON(page) {
  for (const [route, section] of [["/", "#query-example"], ["/docs/", ".reference nav"], ["/analytics/", ".intro"]]) {
    await open(page, route);
    const link = page.locator(`${section} a[href$="#json-example"]`);
    assert.ok(await link.isVisible(), route);
    if (route === "/analytics/") assert.ok(await link.evaluate(el => el.getBoundingClientRect().bottom < 500));
    await link.press("Enter");
    await page.waitForURL(/\/analytics\/?#json-example$/);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.locator("#json-example h2").evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.top >= document.querySelector(".site-header").getBoundingClientRect().bottom && box.bottom <= innerHeight;
    }), route);
  }
  const demo = page.locator("#json-example");
  assert.equal(await demo.locator(".code-sample pre").textContent(), eventsOutput);
  await checkProject(page, demo, eventsZip);
  await checkGoSteps(page, demo.locator("[data-workbench]"), eventsSteps);

  await page.locator('.intro a[href="#query-times"]').press("Enter");
  await page.locator("#query-times[open]").waitFor();
  await page.locator("#load-times summary").press("Enter");
  const rows = page.locator("#query-times tbody tr, #load-times tbody tr");
  assert.deepEqual(await rows.evaluateAll(rows => rows.map(row => Array.from(row.cells, cell => cell.textContent.trim()))), [
    ...queryResults.map(([name, ...values]) => [name, ...values.map(value => value + " ms")]),
    ...loadRows,
  ]);
  assert.deepEqual(await page.locator("#query-times td").evaluateAll(cells => cells.map(cell => cell.dataset.heading)),
    queryResults.flatMap(() => queryColumns.slice(1)));
  const viewport = page.viewportSize();
  for (const width of [viewport.width, 705, 785]) {
    await page.setViewportSize({ ...viewport, width });
    for (const id of ["layouts", "query-times", "load-times"]) {
      assert.ok(await page.locator(`#${id} .table-wrap`).evaluate(el =>
        el.clientWidth > 0 && el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight &&
        Array.from(el.querySelectorAll("tbody td")).every(td => td.scrollWidth <= td.clientWidth)
      ), `${id} should fit at ${width}px`);
    }
  }
  await page.setViewportSize(viewport);
}

// Test the inline download as a direct visit to the instructions without scripts.
// Each visit downloads the project once, just like the primary keyboard path.
async function checkStaticGo(browser) {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await useWorker(page);
  try {
    for (const [path, id] of [["/", "#quickstart"], ["/docs/", "#engine-quickstart"]]) {
      await open(page, path + id);
      assert.ok(await page.locator(`.intro a[href="${keyZip}"]`).isVisible());
      const section = page.locator(id);
      await checkProject(page, section, keyZip);
      assert.equal(await section.locator("pre").first().innerText(), runKeyZip);
      assert.equal(await page.locator("#add-to-project pre").innerText(), goAdd);
      await section.locator("details > summary").first().press("Enter");
      for (const step of goQuickstart) {
        const source = page.locator("#" + step.id + " pre");
        assert.ok(await source.isVisible());
        assert.equal(await source.textContent(), step.code);
      }
    }
  } finally {
    await page.close();
  }
}

async function checkGoEntry(page, route, guide) {
  const entryURL = new URL(route, origin);
  const guideURL = new URL(guide, entryURL).href;
  await open(page, route);
  await captureCopies(page);
  const intro = page.locator(".intro");
  const primary = intro.locator('[data-ui="Action.primary"]');
  const bounds = await primary.boundingBox();
  assert.ok(bounds.y >= 0 && bounds.height >= 40 && bounds.y + bounds.height <= page.viewportSize().height, route + " primary action");
  const tabTo = async selector => {
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(selector + ":focus").count(), 1, route + " focus " + selector);
  };
  await tabTo(".skip-link");
  await page.keyboard.press("Enter");
  if (route === "/") {
    await tabTo('.intro a[href="#browser-demo"]');
    await tabTo('.intro a[href="/engine#eng-native"]');
  } else {
    await tabTo('.intro a[href="/#browser-demo"]');
  }
  await tabTo(`.intro a[href="${keyZip}"]`);
  await checkProject(page, intro, keyZip);
  if (route === "/docs/") {
    await tabTo('#go-download a[href="#add-to-project"]');
    await page.keyboard.press("Enter");
    await page.waitForURL(new URL("#add-to-project", entryURL).href);
    await tabTo("#add-to-project [data-copy-text]");
  } else {
    await tabTo('.intro a[href="#quickstart"]');
    await page.keyboard.press("Enter");
    await page.waitForURL(guideURL);
    await page.locator("#add-to-project [data-copy-text]").focus();
  }
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => window.copiedCommand), goAdd);
  const command = page.locator("#add-to-project pre code");
  assert.equal(await command.textContent(), goAdd);
  assert.ok(await command.evaluate((el, mod) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    range.setStart(el.firstChild, el.textContent.indexOf(mod));
    return range.getClientRects().length === 1;
  }, goModule), "Keep the package and version together");

  await intro.locator(`a[href="${guide}"]`).press("Enter");
  await page.waitForURL(guideURL);
  const section = page.locator(guide);
  assert.ok(await section.locator(`a[href="${keyZip}"]`).isVisible());
  const commands = section.locator("[data-copy-text]").first();
  await commands.press("Enter");
  assert.equal(await page.evaluate(() => window.copiedCommand), runKeyZip);
  const workbench = section.locator('[data-ui="Workbench.quickstart"]');
  const tabs = workbench.getByRole("tab");
  await section.locator("details").filter({ has: page.locator("[data-workbench]") }).locator("summary").press("Enter");
  await tabs.first().press("ArrowRight");
  assert.equal(await tabs.nth(1).getAttribute("aria-selected"), "true");
  assert.equal(new URL(page.url()).hash, guide);
  await checkGoSteps(page, workbench, goQuickstart);
}

async function checkQuickstart(page) {
  await checkGoEntry(page, "/", "#quickstart");
  const demo = page.locator('#live-wasm-demos a[href="https://math.treedb.dev/?q=quantum+group"]');
  assert.ok(await demo.isVisible());
  assert.equal(await demo.getAttribute("target"), "_blank");

  await page.locator('.intro a[href="/engine#eng-native"]').press("Enter");
  await page.waitForURL(origin + "/engine#eng-native");
  assert.ok(await page.locator("#eng-native pre").isVisible());
  assert.match(await page.locator("#eng-native pre").textContent(), /treedb-native-server/);
  assert.equal(await page.locator("#eng-go pre").textContent(), goAdd);
  await page.locator('a[href="#range-scan"]').click();
  const scan = page.locator("#range-scan");
  await checkProject(page, scan, rangeZip);
  await checkGoSteps(page, scan.locator("[data-workbench]"), scanSteps);
  assert.equal(await scan.getByRole("tabpanel").locator(".code-sample pre").textContent(), "city:hnl Honolulu\ncity:lih Lihue");

  await page.locator('a[href="#index-example"]').click();
  const index = page.locator("#index-example");
  assert.equal(await index.locator(".code-sample pre").first().textContent(), indexOutput);
  await checkProject(page, index, indexZip);
  await checkGoSteps(page, index.locator("[data-workbench]"), indexSteps);

  await checkGoEntry(page, "/docs/", "#engine-quickstart");
  await open(page, "/docs/");
  const contents = page.getByRole("navigation", { name: "Documentation sections" });
  for (const href of [
    "#engine-quickstart", "/engine#range-scan", "/engine#index-example", "/analytics#json-example",
    "/#browser-demo", "/object-storage#browser-demo",
  ]) {
    const task = contents.locator(`a[href="${href}"]`);
    assert.ok(await task.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), href);
  }
  for (const zip of [rangeZip, indexZip, eventsZip]) await checkProject(page, page.locator("main"), zip);
  for (const href of ["#engine-quickstart"]) {
    const link = page.locator(`.intro a[href="${href}"]`);
    assert.ok(await link.evaluate(el => el.getBoundingClientRect().bottom < 500));
    await link.click();
    assert.ok(await page.locator(href).evaluate(el => {
      const top = el.getBoundingClientRect().top;
      return top >= document.querySelector(".site-header").getBoundingClientRect().bottom && top < innerHeight;
    }));
  }

  await checkJSON(page);

  for (const [path, id] of [["/", "go-example"], ["/docs/", "doc-go-cmd"]]) {
    await open(page, path + "#" + id);
    assert.ok(await page.locator("#" + id + " #go-install pre").isVisible(), "Open tutorial at #" + id);
  }

  for (const [id, pattern] of [
    ["dash-memory", /memory-serve --http 127\.0\.0\.1:7338/],
    ["doc-pq-columns", /COPY selected/],
  ]) {
    await open(page, (id === "dash-memory" ? agent : origin) + "/docs/?guide=" + id + "#" + id);
    const panel = page.locator("#" + id);
    await panel.waitFor({ state: "visible" });
    assert.equal(await panel.evaluate(el => el.closest("details").open), true);
    assert.match(await panel.locator("pre").textContent(), pattern);
  }

  await open(page, "/docs/#snapshot-example");
  const snapshot = page.locator("details#snapshot-example[open]");
  await checkProject(page, snapshot, snapshotZip);
  assert.equal(await snapshot.locator("pre").textContent(), snapshotSetup);

  await contents.locator('a[href="#parquet-ingest"]').press("Enter");
  await page.waitForURL(/#parquet-ingest$/);
  const parquet = page.locator("details#parquet-ingest[open]");
  await checkProject(page, parquet, parquetZip);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async text => { window.copiedCommand = text; } },
  }));
  await parquet.getByRole("button", { name: "Copy Run the example" }).press("Enter");
  assert.equal(await page.evaluate(() => window.copiedCommand), snapshotSetup);
  for (const { label, code } of parquetExamples) {
    await parquet.getByRole("tab", { name: label, exact: true }).press("Enter");
    await parquet.locator("[data-copy-active]").press("Enter");
    assert.equal(await page.evaluate(() => window.copiedCommand), code);
  }

  await open(page, agent + "/?from=trial");
  const original = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await checkFirstVisit(page, ".intro", ".trace");
  await page.setViewportSize(original);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async text => { window.copiedCommand = text; } },
  }));
  const review = page.locator("#how-it-works");
  await review.locator("[data-copy-active]").click();
  assert.equal(await page.evaluate(() => window.copiedCommand), prompts[0].code);
  assert.equal(await page.locator(`#agent-benchmarks a[href="${reviewSpecimen.href}"]`).count(), 1);

  // A new document exercises initial focus and scrolling on a deep link.
  await open(page, agent + "/#agents-pi");
  const setup = page.locator("#setup");
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://treedb.ai/");
  assert.equal(await setup.getByRole("tab", { name: "Pi", exact: true }).getAttribute("aria-selected"), "true");
  assert.ok(await setup.getByText(setupScope, { exact: true }).evaluate(el => {
    const rect = el.getBoundingClientRect();
    const copy = el.closest("[data-workbench]").querySelector(".tab-panel.is-active [data-copy-target]");
    return rect.top >= -1 &&
      rect.bottom <= copy.getBoundingClientRect().top;
  }), "Setup scope must be visible before copying from a deep link");
  assert.ok(await setup.getByRole("tabpanel").locator("[data-copy-target]").evaluate(button => {
    const rect = button.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight;
  }), "A direct setup link must keep the tab controls and Copy in view");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async text => { window.copiedCommand = text; } },
  }));
  for (const tab of await setup.getByRole("tab").all()) {
    await tab.press("Enter");
    const text = await setup.getByRole("tabpanel").locator("pre").textContent();
    await setup.getByRole("tabpanel").locator("[data-copy-target]").click();
    assert.equal(await page.evaluate(() => window.copiedCommand), text.trim());
    const label = (await tab.textContent()).trim();
    await setup.getByRole("button", { name: "Copy install prompt" }).click();
    const prompt = await page.evaluate(() => window.copiedCommand);
    assert.ok(prompt.includes(label) && prompt.includes(text.trim()));
    const command = text.replace(/\\\n\s*/g, "");
    assert.ok(command.includes("sync --config ~/.config/treedb-mcp/repos.toml\ntreedb-repo-mcp repos status"));
    assert.match(prompt, /treedb\.ai\/llms\.txt/);
    if (label === "Pi") {
      assert.ok(command.includes("setup --client pi"));
      assert.ok(text.includes("pi install npm:@snissn/pi-treedb"));
    } else {
      assert.ok(command.includes("setup --client " + label.split(" ")[0].toLowerCase()));
    }
  }
  for (const id of ["memory", "mem0", "es"]) {
    await page.goto(agent + "/#qs-" + id);
    const target = page.locator("#qs-" + id);
    await target.waitFor({ state: "visible" });
    assert.equal(await page.locator("#qs-tab-" + id).getAttribute("aria-selected"), "true");
    const command = await target.locator("pre").textContent();
    const button = target.locator("..").locator("[data-copy-active]");
    await button.click();
    assert.equal(await page.evaluate(() => window.copiedCommand), command.trim());
  }
  await page.goto(agent + "/#multi-agent-coordination");
  assert.ok(await page.locator("#multi-agent-coordination table").isVisible());
  await checkAgentTable(page);
}

async function checkProductRoutes(browser) {
  const viewport = { width: 320, height: 740 };
  const page = await browser.newPage({ viewport, colorScheme: "dark" });
  try {
    await useWorker(page);
    for (const [from, to, id, selector] of [
      ["/docs", "/docs", "install", "#install"],
      ["/docs", "/docs", "tab-dash-memory", "#dashboard[open] #dash-memory"],
      ["/object-storage", "/docs", "obj-bucket", "#obj-bucket"],
      ["/use-cases", "/use-cases", "agent-memory", "#agent-memory[open]"],
      ["/benchmarks", "/benchmarks", "token-diet", "#agent-results"],
      ["/benchmarks", "/benchmarks", "suite-codegraph", "#agent-suites"],
    ]) {
      await page.goto(origin + from + "#" + id, { waitUntil: "commit" });
      await page.waitForURL(agent + to + "?from-treedb-dev=1#" + id);
      await page.locator(selector).waitFor({ state: "visible" });
    }
    await page.goto(origin + "/docs?via=old&tag=a&tag=b#install", { waitUntil: "commit" });
    await page.waitForURL(agent + "/docs?via=old&tag=a&tag=b&from-treedb-dev=1#install");
    await page.locator("#install").waitFor({ state: "visible" });
    for (const path of ["/docs#engine-quickstart", "/benchmarks#core-engine", "/docs#unknown", "/docs?from-treedb-dev=1#install"]) {
      await open(page, path);
      assert.equal(page.url(), origin + path);
    }
    await open(page, agent + "/docs");
    await page.locator("[data-agent-mode]").click();
    await open(page, agent + "/benchmarks");
    await assertLayout(page, "light");
    await open(page, "/benchmarks");
    await assertLayout(page, "dark");
  } finally {
    await page.close();
  }

  const reader = await browser.newPage({ viewport, javaScriptEnabled: false });
  try {
    await useWorker(reader);
    for (const [path, selector] of [
      ["/docs", "#install"], ["/use-cases", "#agent-memory summary"], ["/benchmarks", "#agent-results"],
    ]) {
      await open(reader, path);
      const fallback = reader.locator("[data-mcp-bookmarks]");
      assert.equal(await fallback.getAttribute("href"), agent + path);
      await fallback.click();
      await reader.locator(selector).waitFor({ state: "visible" });
      assert.equal(reader.url(), agent + path);
    }
  } finally {
    await reader.close();
  }
}

async function checkColdLink(browser) {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  try {
    await useWorker(page);
    // Control the font swap independently of Chromium's cache and scroll anchoring.
    await page.addInitScript(() => {
      const ready = new Promise(resolve => { window.finishFonts = resolve; });
      Object.defineProperty(document.fonts, "ready", { value: ready });
    });
    for (const interacted of [false, true]) {
      await page.goto(origin + "/use-cases/?cold=" + Number(interacted) + "#embedded-kv");
      const gap = await page.evaluate(async (interacted) => {
        const target = document.querySelector("details:target");
        const header = document.querySelector(".site-header");
        const clearance = () => target.getBoundingClientRect().top - header.getBoundingClientRect().bottom;
        if (interacted) window.dispatchEvent(new Event("wheel"));
        target.style.transform = "translateY(-60px)";
        const before = clearance();
        window.finishFonts();
        await document.fonts.ready;
        return { before, after: clearance() };
      }, interacted);
      assert.ok(gap.before < 0, "The test must put the linked heading under the header");
      if (interacted) assert.equal(gap.after, gap.before, "Leave the reader in control");
      else assert.ok(gap.after >= 0, "Reveal the linked heading after the font swap");
    }
    // The palette editor loads separately and can push the example down.
    await page.route("**/palette.js", async route => {
      const body = await readFile(dist + "/palette.js", "utf8");
      await route.fulfill({ contentType: "application/javascript", body: "await window.editorReady;\n" + body });
    });
    await page.addInitScript(() => {
      window.editorReady = new Promise(resolve => { window.showEditor = resolve; });
    });
    await page.goto(origin + "/palette/#transfer-example");
    await page.evaluate(() => {
      const target = document.querySelector("details:target");
      target.style.marginTop = "400px";
      window.finishFonts();
      window.showEditor();
    });
    await page.waitForFunction(() => document.querySelector("[data-active]").textContent.trim() &&
      document.querySelector("details:target [role=status]").getBoundingClientRect().bottom <= innerHeight);
  } finally {
    await page.close();
  }
}

async function checkUseCases(page) {
  await open(page, "/use-cases/");
  for (const [href] of starters) {
    const link = page.locator(`.intro a[href="${href}"]`);
    assert.ok(await link.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), href);
  }
  await checkCaseLinks(page, origin, databaseCases, ["json-results"]);
  assert.ok(await page.locator("#json-results .benchmark-query-table").isVisible());
  await open(page, agent + "/use-cases/");
  await checkCaseLinks(page, agent, agentCases, ["runnable-kits", "footprint-tco"]);
}

async function checkCaseLinks(page, host, cases, extra) {
  const list = page.locator("#workloads details");
  assert.equal(await list.count(), cases.length);
  for (const { id, primary } of cases) {
    const panel = page.locator(`#workloads details#${id}`);
    const summary = panel.locator(":scope > summary");
    await summary.press("Enter");
    const action = panel.locator('[data-ui="Action.primary"]');
    assert.ok(await action.isVisible(), id);
    assert.equal(await action.getAttribute("href"), primary[0]);
    await summary.press("Space");
    assert.ok(!await action.isVisible(), id);
  }
  for (const id of [...cases.map(item => item.id), ...extra]) {
    await page.goto(host + "/use-cases/#" + id);
    const heading = page.locator(`details#${id}[open] > summary`);
    await heading.waitFor({ state: "visible" });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await heading.evaluate(el => el.getBoundingClientRect().top >=
      (document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0) &&
      el.getBoundingClientRect().bottom < innerHeight), id);
    if (id === "footprint-tco") {
      const table = page.locator('#footprint-tco [data-ui="DataTable.comparison"]');
      assert.equal(await table.locator("tbody tr a").count(), 4);
      assert.ok(await table.evaluate(el => el.scrollWidth <= el.clientWidth));
    }
  }
}

async function checkSnapshot(page) {
  const section = page.locator("#go-snapshot");
  for (const [path, label] of [["/docs/", "Documentation sections"], ["/object-storage/", "Object storage topics"]]) {
    await open(page, path);
    const nav = page.getByRole("navigation", { name: label });
    const link = nav.getByRole("link", { name: "Go snapshot" });
    await link.press("Enter");
    await page.waitForURL(/\/object-storage\/?#go-snapshot$/);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await section.locator("h2").evaluate(el =>
      el.getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom));
    assert.ok(await section.locator("[data-copy-active]").evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  }
  await checkProject(page, section, snapshotZip);
  await checkGoSteps(page, section.locator("[data-workbench]"), [
    { label: "Run", code: snapshotSetup },
    { label: "checkout.sh", language: "shell", code: (await readFile("examples/snapshot/checkout.sh", "utf8")).trimEnd() },
    { label: "main.go", language: "go", code: (await readFile("examples/snapshot/main.go", "utf8")).trimEnd() },
  ]);
  await page.getByRole("navigation", { name: "Object storage topics" })
    .getByRole("link", { name: "Mirror to S3" }).press("Enter");
  const mirror = page.locator("details#mirror[open]");
  await mirror.getByRole("button", { name: "Copy Go · Mirror a snapshot" }).press("Enter");
  assert.equal(await page.evaluate(() => window.copiedCommand), mirrorExample);
  await page.getByRole("navigation", { name: "Object storage topics" })
    .getByRole("link", { name: "Parquet", exact: true }).press("Enter");
  await page.getByRole("button", { name: "Copy Go · Index log files" }).press("Enter");
  assert.equal(await page.evaluate(() => window.copiedCommand), parquetExample);
}

async function checkStorageReports(page) {
  await open(page, "/object-storage/");
  const topics = page.getByRole("navigation", { name: "Object storage topics" });
  for (const [id, count] of [["landscape", 1], ["http-range", 1], ["live-aws-s3", 2], ["s3-h2h-benchmark", 4], ["s3-vector-scale", 2]]) {
    const report = page.locator("#" + id);
    if (id === "http-range") await report.locator("summary").press("Enter");
    else await topics.locator(`a[href="#${id}"]`).press("Enter");
    await report.locator("table").first().waitFor({ state: "visible" });
    assert.equal(await report.locator("table:visible").count(), count);
    assert.ok(await report.evaluate(el => el.open && el.getBoundingClientRect().top >= 0));
  }
  const estimate = page.locator("#landscape");
  const number = estimate.getByRole("spinbutton", { name: "Queries" });
  const slider = estimate.getByRole("slider", { name: "Fully cached" });
  const totals = estimate.locator("tbody tr").first().locator("td:nth-last-child(-n+2)");
  assert.deepEqual(await totals.allTextContents(), ["400", "46.19 MiB"]);
  await number.fill("0");
  assert.equal(await number.getAttribute("aria-invalid"), "true");
  assert.deepEqual(await totals.allTextContents(), ["—", "—"]);
  await number.fill("1000000");
  await slider.press("End");
  assert.equal(await slider.getAttribute("aria-valuetext"), "100%");
  assert.deepEqual(await totals.allTextContents(), ["0", "0 KiB"]);
  await slider.press("Home");
  assert.deepEqual(await totals.allTextContents(), ["4,000,000", "451.09 GiB"]);
  const frames = page.locator('[data-ui="DataTable.comparison"]');
  const viewport = page.viewportSize();
  for (const width of [viewport.width, 320, 640, 1024]) {
    await page.setViewportSize({ ...viewport, width });
    assert.ok(await frames.evaluateAll(els => els.length === 10 && els.every(el =>
      el.clientWidth > 0 && el.scrollWidth <= el.clientWidth &&
      Array.from(el.querySelectorAll("tbody td")).every(td =>
        td.scrollWidth <= td.clientWidth && td.dataset.heading &&
        (innerWidth > 640 || getComputedStyle(td, "::before").content !== "none"))
    )), `S3 results at ${width}px`);
  }
  await page.setViewportSize(viewport);
  await estimate.getByRole("button", { name: "Reset" }).press("Enter");
  assert.deepEqual(await totals.allTextContents(), ["400", "46.19 MiB"]);
  assert.equal(await estimate.getByRole("status").textContent(), "1,000 queries · 100 cold · 900 fully cached");
}

async function checkPublicPack(page) {
  await open(page, "/object-storage/");
  const atlas = page.locator('#browser-demo a[href="https://math.treedb.dev/?q=quantum+group"]');
  assert.ok(await atlas.isVisible());
  assert.equal(await atlas.getAttribute("target"), "_blank");
  assert.equal(await atlas.getAttribute("aria-description"), "Opens in a new tab");
  await page.getByRole("link", { name: "See the Wasm build" }).click();
  const build = page.locator("#wasm-build");
  assert.equal(new URL(page.url()).hash, "#wasm-build");
  assert.ok(await build.evaluate(el => el.getBoundingClientRect().top >= 0));
  assert.match(await build.locator("pre").textContent(), /GOOS=js GOARCH=wasm go build/);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async text => { window.copiedCommand = text; } },
  }));
  await build.locator("[data-copy-text]").press("Enter");
  assert.equal(await page.evaluate(() => window.copiedCommand), await build.locator("pre").textContent());
  await open(page, agent + "/docs/");
  await captureCopies(page);
  const demo = page.locator("#quickstart [data-workbench]").filter({ has: page.locator("#obj-gh-release") });
  await page.getByRole("link", { name: "Search a public index", exact: true }).click();
  const tabs = demo.getByRole("tab");
  assert.equal(await tabs.count(), 2);
  for (const [n, title] of ["RFC 9110", "Attention Is All You Need"].entries()) {
    await tabs.nth(n).press("Enter");
    const example = demo.getByRole("tabpanel");
    assert.ok((await example.textContent()).includes(title));
    const command = await example.locator("pre").textContent();
    assert.ok(command.startsWith("treedb-repo-mcp query") && command.includes("--remote-range"));
    assert.ok(command.includes("tree-db/treedb-repo-mcp@treedb-pack-"));
    await demo.locator("[data-copy-active]").press("Enter");
    assert.equal(await page.evaluate(() => window.copiedCommand), command.trim());
  }

  await page.goto(agent + "/docs/#obj-bucket");
  await page.locator("#obj-bucket").waitFor({ state: "visible" });
  assert.equal(await page.locator("#tab-obj-bucket").getAttribute("aria-selected"), "true");
  assert.ok(await page.locator("#obj-bucket").isVisible());
  await page.goto(origin + "/object-storage/#searchbench-1b-s3");
  await page.locator("#searchbench-1b-s3 table").first().waitFor({ state: "visible" });
  assert.equal(await page.locator("#searchbench-1b-s3 table:visible").count(), 2);
  for (const panel of await page.locator("main details").all()) {
    if (!await panel.evaluate(el => el.open)) await panel.locator(":scope > summary").press("Enter");
  }
  assert.equal(await page.locator("#landscape table:visible").count(), 1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function checkClickBench(page, theme) {
  await open(page, "/clickbench/#Q32");
  const rows = page.locator("#clickbench-all-43 details");
  assert.equal(await rows.count(), 43);
  assert.ok(await page.locator("#Q32[open]").isVisible());
  assert.ok(await page.locator("#Q32").evaluate(el => {
    const labels = document.querySelector("#clickbench-all-43 .query-labels");
    return el.getBoundingClientRect().top >= Math.max(
      document.querySelector(".site-header").getBoundingClientRect().bottom,
      labels.getBoundingClientRect().bottom
    );
  }));
  assert.equal(await rows.evaluateAll(nodes => nodes.every(node => {
    const summary = node.querySelector("summary");
    const id = summary.querySelector("strong");
    return summary.scrollWidth <= summary.clientWidth + 1 &&
      id.offsetHeight < 1.8 * parseFloat(getComputedStyle(id).fontSize);
  })), true);
  await page.locator("#Q32 > summary").press("Enter");
  await page.locator('#clickbench-all-43 > [data-ui="Group.row"] a[href="#Q32"]').click();
  assert.ok(await page.locator("#Q32[open]").isVisible());
  await page.locator('#clickbench-all-43 > [data-ui="Group.row"] a[href="#Q42"]').click();
  await page.locator("#Q42[open]").waitFor();
  assert.match(await page.locator("#Q42 a").first().getAttribute("href"), /queries\.go#L48$/);
  assert.equal(await page.locator("#clickbench-summary [data-wide]").count(), 0);
  await assertLayout(page, theme);
}

async function checkCopies(page) {
  for (const path of ["/docs/", "/object-storage/", "/distributed/", "/verification/", agent + "/code-review/", agent + "/docs/", agent + "/use-cases/"]) {
    await open(page, path);
    await page.evaluate(() => {
      document.querySelectorAll("details").forEach(panel => panel.open = true);
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async text => { window.copiedCommand = text; } },
      });
    });
    const names = new Set();
    for (const button of await page.locator("main [data-copy-text], main [data-copy-active]").all()) {
      const name = await button.getAttribute("aria-label");
      assert.ok(name?.startsWith("Copy ") && !names.has(name), name + " on " + path);
      names.add(name);
      const expected = await button.evaluate(el => el.closest(".workbench,.code-sample")
        .querySelector(".tab-panel.is-active pre, :scope > pre").textContent);
      await button.press("Enter");
      assert.equal(await button.textContent(), "Copied");
      assert.equal(await button.getAttribute("aria-label"), null);
      assert.equal(await page.evaluate(() => window.copiedCommand), expected.trim());
    }
    assert.ok(names.size, path);
  }
}

async function checkBenchmarkIndex(page, host, theme, workloads) {
  await open(page, host + "/benchmarks/");
  const tabs = page.getByRole("tablist", { name: /benchmark/i }).getByRole("tab");
  const all = page.locator('[data-suite-filter="all"]');
  const panel = page.locator(`[data-suite="${workloads[0].key}"]`);
  const first = tabs.first();
  assert.equal(await first.getAttribute("aria-selected"), "true");
  const index = page.locator("#benchmark-index");
  const reportLinks = index.locator('a[href^="#"]');
  const reports = host === origin ? [...workloads, ...engineOperations] : workloads;
  assert.deepEqual(await reportLinks.evaluateAll(links => links.map(link => link.hash)), reports.map(item => item.href));
  for (const link of await reportLinks.all()) {
    const href = await link.getAttribute("href");
    await link.click();
    const chapter = page.locator(href);
    await chapter.waitFor({ state: "visible" });
    const finding = await chapter.evaluate(el => el.matches("details,h3")) ? chapter : chapter.locator("h2 + p").first();
    assert.ok(await finding.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const bottom = el.matches("details") ? el.querySelector("summary").getBoundingClientRect().bottom : rect.bottom;
      return rect.top >= 0 && bottom <= innerHeight && rect.right <= innerWidth;
    }), href + " must show a finding on arrival");
    await page.goBack();
    await index.waitFor({ state: "visible" });
  }
  await page.evaluate(() => scrollTo(0, 0));
  await first.press("ArrowRight");
  const next = tabs.nth(1);
  assert.equal(await next.getAttribute("aria-selected"), "true");
  assert.equal(await next.evaluate((element) => document.activeElement === element), true);
  if (theme === "dark") {
    assert.ok(await next.evaluate(element => {
      const style = getComputedStyle(element);
      return element.matches(":focus-visible") && style.outlineStyle !== "none" && style.outlineColor === style.color;
    }), "Inset focus ring should use the selected tab's contrasting label color");
  }
  assert.equal(await first.getAttribute("tabindex"), "-1");
  await next.press("Home");
  assert.equal(await first.getAttribute("tabindex"), "0");
  await first.press("End");
  assert.equal(await all.getAttribute("aria-selected"), "true");
  assert.ok(await panel.isVisible());
  await assertLayout(page, theme);
  const narrowHeaders = await page.locator(".catalog-table thead th").evaluateAll(headers =>
    headers.filter(th => th.offsetWidth > 0 && th.offsetWidth < 80).map(th => th.innerText));
  assert.deepEqual(narrowHeaders, [], "Long results must not squeeze adjacent columns into vertical text");

  for (const tab of await tabs.all()) {
    const key = await tab.getAttribute("data-suite-filter");
    if (key === "all") continue;
    await tab.press("Enter");
    const visible = await page.locator("[data-suite]:visible").evaluateAll(
      panels => panels.map(panel => panel.dataset.suite));
    assert.deepEqual([...new Set(visible)], [key]);
    await assertLayout(page, theme);
  }

}

async function checkBenchmarkTabs(page, theme) {
  await checkBenchmarkIndex(page, agent, theme, agents);
  await checkBenchmarkIndex(page, origin, theme, database);
  const clickHouse = page.locator('[data-suite-filter="clickhouse"]');
  const panel = page.locator('[data-suite="clickhouse"]');
  const first = page.locator('[data-suite-filter="overview"]');
  await page.locator('[data-suite-filter="engine"]').click();
  const chart = page.locator('[data-ui="RateComparison.tiered"]');
  const rates = chart.locator("table:visible");
  for (const { label: policy, inserts, nativeInserts } of policies) {
    await chart.getByLabel("Write policy").selectOption({ label: policy });
    await chart.getByLabel("Native format").selectOption({ label: "BSON (same format)" });
    for (const timing of ["Final flush", "Client reply"]) {
      await chart.getByLabel("Timing").selectOption({ label: timing });
      assert.equal(await rates.count(), 1);
      assert.ok((await rates.getAttribute("aria-label")).includes(`${policy} · ${timing}`));
      assert.equal(await rates.locator("tbody tr").count(), 7);
      assert.ok(await rates.evaluate(table => [...table.querySelectorAll("tbody td, tbody th, thead th")].every(cell => {
        if (cell.closest("thead")?.clientWidth <= 2) return true;
        return cell.scrollWidth <= cell.clientWidth + 1 && cell.getBoundingClientRect().right <= innerWidth + 1;
      })));
      const rendered = await rates.locator("tbody tr").evaluateAll(rows =>
        rows.map(row => [
          row.querySelector("th").textContent.trim(),
          ...[...row.querySelectorAll("td .rate-num")].map(el => el.textContent.trim()),
        ]));
      const offset = timing === "Final flush" ? 3 : 1;
      const natOffset = timing === "Final flush" ? 2 : 1;
      assert.deepEqual(rendered, inserts.map((row, idx) => {
        const tree = row[offset], mongo = row[offset + 1], nat = nativeInserts[idx][natOffset];
        return [String(row[0]), count(mongo), count(tree), count(nat)];
      }), `${policy} · ${timing}`);
    }
  }

  // Document operations, embedded collections and raw KV are first-class visible sections (not collapsed disclosures).
  const opsSection = page.locator("#document-operations");
  assert.ok(await opsSection.isVisible(), "#document-operations heading must be visible without expanding a disclosure");
  const opsMatrix = page.locator('[data-ui="OperationsComparison.matrix"]');
  await opsMatrix.locator("table:visible").waitFor({ state: "visible" });
  // Uppercasing the micro sign makes it look like the abbreviation for milliseconds.
  assert.ok(await opsMatrix.locator("table:visible thead th").evaluateAll(ths =>
    ths.every(th => getComputedStyle(th).textTransform === "none")), "OperationsComparison headers must not uppercase µs");
  await opsMatrix.getByLabel("Metric").selectOption({ label: "p95 latency (µs)" });
  const opsTable = opsMatrix.locator("table:visible");
  assert.equal(await opsTable.locator("tbody tr:not(.ops-group-row)").count(),
    operationMatrix.panels[0].groups.reduce((n, g) => n + g.rows.length, 0));
  assert.ok(await opsTable.evaluate(table => [...table.querySelectorAll("tbody td, tbody th, thead th")].every(cell => {
    if (cell.closest("thead")?.clientWidth <= 2) return true;
    return cell.scrollWidth <= cell.clientWidth + 1 && cell.getBoundingClientRect().right <= innerWidth + 1;
  })),
    "OperationsComparison must fit without horizontal overflow");
  await opsMatrix.getByLabel("Metric").selectOption({ label: "Throughput (ops/s)" });
  assert.ok(await page.locator("#collection-inserts").isVisible(), "#collection-inserts must be visible");
  assert.ok(await page.locator("#raw-engine").isVisible(), "#raw-engine must be visible");
  await assertLayout(page, theme);

  for (const id of ["clickhouse", "json-analytics-1000m"]) {
    await open(page, "/");
    await open(page, `/benchmarks/#${id}`);
    assert.equal(new URL(page.url()).hash, "#" + id);
    assert.equal(await clickHouse.getAttribute("aria-selected"), "true");
    assert.ok(await panel.isVisible());
    assert.equal(await page.locator('[data-suite="token-diet"]').count(), 0);
    await assertLayout(page, theme);
    assert.ok(await panel.locator("h2").first().evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight;
    }), `Deep link #${id} should reveal the comparison`);
    if (id === "clickhouse") {
      await first.click();
      assert.ok(await panel.isHidden());
      await page.goBack();
      await panel.waitFor({ state: "visible" });
      assert.equal(new URL(page.url()).hash, "#clickhouse");
    }
  }
  assert.ok(await page.locator("#json-analytics-1000m").isVisible());
  const load = panel.locator(".catalog-table-wrap:has(.ch-ingest-table)");
  await page.waitForFunction(() => !document.querySelector(".ch-ingest-table").closest(".table-wrap").hasAttribute("tabindex"));
  assert.ok(await load.evaluate(frame => frame.scrollWidth <= frame.clientWidth),
    "Load time and storage should keep both systems visible together");
  assert.ok(await load.evaluate(frame => Array.from(frame.querySelectorAll("tbody tr")).every(row => {
    const last = row.lastElementChild.getBoundingClientRect();
    return Math.abs(last.right - frame.getBoundingClientRect().right) < 5;
  })), "The final load ratio must use the last visible column, including grouped headers");
  const query = panel.locator("[data-sql-expandable]").first();
  const full = query.locator(".ch-sql--full");
  const expand = query.locator(".ch-sql-ellipsis").first();
  await expand.press("Enter");
  assert.ok(await full.isVisible());
  await query.locator(".ch-sql-collapse").press("Space");
  assert.ok(await full.isHidden());
  assert.ok(await expand.evaluate(button => document.activeElement === button));
  const toggle = panel.locator("[data-sql-toggle-all]:visible");
  await toggle.press("Enter");
  assert.equal(await panel.locator(".ch-sql--full:visible").count(), await panel.locator("[data-sql-expandable]").count());
  await toggle.press("Enter");
  assert.equal(await panel.locator(".ch-sql--full:visible").count(), 0);
  const compact = panel.locator("#json-compaction");
  await compact.locator("summary").press("Enter");
  assert.equal(await compact.locator(".bench-time:visible").count(), 30);
  await compact.locator("summary").press("Space");
  assert.equal(await compact.locator(".bench-time:visible").count(), 0);

  for (const id of ["json-test-conditions", "json-compaction"]) {
    await open(page, "/docs/");
    await open(page, `/benchmarks/#${id}`);
    assert.equal(await clickHouse.getAttribute("aria-selected"), "true");
    assert.ok(await panel.locator(`#${id}[open] > p`).first().isVisible());
  }

  await open(page, "/");
  await open(page, "/benchmarks/#postgres-phase-history");
  assert.ok(await page.locator("#postgres-phase-history").isVisible());
  const history = page.locator(".table-wrap:has(.phase-history-table)");
  assert.equal(await history.getAttribute("tabindex"), "0");
  assert.ok(await history.evaluate(frame => {
    frame.scrollTop = frame.scrollHeight;
    const top = frame.querySelector("thead").getBoundingClientRect().top;
    return frame.scrollTop > 0 && Math.abs(top - frame.getBoundingClientRect().top) <= 3;
  }), "The phase history must keep its headers visible");
  if (page.viewportSize().width < 500) {
    assert.ok(await history.evaluate(el => el.scrollWidth > el.clientWidth && el.hasAttribute("data-wide")));
    await history.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector(".phase-history-table").closest(".table-wrap").scrollLeft > 0);
    assert.ok(await history.evaluate(frame => {
      frame.scrollLeft = frame.scrollWidth;
      const left = frame.querySelector('th[scope="row"]').getBoundingClientRect().left;
      return Math.abs(left - frame.getBoundingClientRect().left) <= 3;
    }), "A phone user should still see the phase after scrolling to the source");
  }
}

async function checkStudio(page, theme) {
  await open(page, "/palette/");
  await page.waitForFunction(() => document.querySelector("[data-active]")?.textContent);
  await page.locator('a[href="#share-previews"]').click();
  const cards = page.locator("#share-previews .share-preview");
  await cards.first().waitFor({ state: "visible" });
  assert.equal(await cards.count(), shareCards.length);
  const overlaps = await cards.evaluateAll(elements => elements.filter(card => {
    const rect = element => element.getBoundingClientRect();
    const icon = rect(card.querySelector("svg"));
    const title = rect(card.querySelector("strong"));
    return title.right >= icon.left || icon.right > rect(card).right ||
      title.bottom > rect(card.querySelector(":scope > div > span:last-of-type")).top;
  }).map(card => card.dataset.image));
  assert.deepEqual(overlaps, [], "Link preview text must fit at thumbnail size");

  const editor = page.locator("#tokens");
  const field = editor.getByRole("textbox", { name: "Edit --accent hex" });
  const undo = editor.locator("[data-undo]");
  const initial = await field.inputValue();
  const swatch = (locator) => locator.evaluate((element) => getComputedStyle(element).getPropertyValue("--accent").trim());
  const previews = page.locator("#compare .palette-mini");
  assert.equal(await previews.count(), 2);
  assert.ok(await undo.isDisabled());
  await page.locator("[data-pin]").click();
  assert.equal(await page.locator("#reference").inputValue(), "pinned");
  assert.equal(await swatch(previews.nth(1)), initial);
  await field.fill("#123456");
  await field.press("Enter");
  assert.equal(await field.inputValue(), "#123456");
  assert.equal(await swatch(previews.first()), "#123456");
  assert.equal(await swatch(previews.nth(1)), initial);

  await undo.click();
  assert.equal(await field.inputValue(), initial);
  assert.ok(await undo.isDisabled());
  const leaf = editor.locator('[data-green-preset="lime-leaf"]');
  assert.equal(await leaf.getAttribute("aria-pressed"), "true");
  await editor.locator('[data-collection="Sunrise"]').click();
  assert.equal(await leaf.getAttribute("aria-pressed"), String(theme === "light"));
  await editor.locator('[data-collection="Pacific"]').click();
  assert.notEqual(await field.inputValue(), initial);
  const lock = editor.locator('[data-lock="green"]');
  await lock.click();
  assert.ok(await field.isDisabled());
  await editor.locator("[data-reset]").click();
  assert.equal(await field.inputValue(), initial);
  assert.ok(await field.isEnabled());
  assert.equal(await lock.getAttribute("aria-pressed"), "false");
  await assertLayout(page, theme);

  const nextTheme = theme === "light" ? "dark" : "light";
  await page.locator("[data-theme-toggle]").press("Enter");
  await assertLayout(page, nextTheme);
  await open(page, "/docs/");
  await assertLayout(page, nextTheme);
}

server.listen(0, "127.0.0.1");
let browser;
try {
  await once(server, "listening");
  const preview = `http://127.0.0.1:${server.address().port}`;
  browser = await launchBrowser();
  await checkProductRoutes(browser);
  await checkColdLink(browser);
  await checkBrowserRuntime(browser, preview);
  await checkBrowserExample(browser, preview);
  await checkStaticGo(browser);
  await checkRangeExample(browser, preview);
  await checkAgentPalette(browser, agent + "/palette/");
  await checkAgentHome(browser, agent + "/");
  for (const width of [390, 1440]) {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ viewport: { width, height: 930 }, colorScheme: theme });
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("response", (response) => {
          if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
        });
        await useWorker(page);
        await page.addInitScript(mode => {
          if (location.hostname === "treedb.ai") localStorage.setItem("treedb-theme", mode);
        }, theme);
        for (const path of [...pages, ...["/code-review/", "/docs/", "/use-cases/", "/benchmarks/"].map(path => agent + path)]) {
          await open(page, path);
          assert.equal(await page.locator("main h1").count(), 1, path);
          await assertLayout(page, theme);
        }
        if (width === 1440) {
          for (const [label, target] of [
            ["/code-review/", agent + "/code-review/"],
            ["/distributed/", "/distributed/"],
            ["/benchmarks/#python-embedded", "/benchmarks/#python-embedded"],
          ]) {
            await open(page, target);
            for (const desktopWidth of [1024, 1280, 1440]) {
              await page.setViewportSize({ width: desktopWidth, height: 930 });
              await assertLayout(page, theme);
              const tableOverflow = await page.locator("main .table-wrap").evaluateAll(els =>
                els
                  .filter(el => el.clientWidth > 0 && el.scrollWidth > el.clientWidth)
                  .map(el => ({
                    caption: el.querySelector("caption")?.innerText?.trim() || "untitled",
                    clientWidth: el.clientWidth,
                    scrollWidth: el.scrollWidth,
                  }))
              );
              assert.deepEqual(tableOverflow, [], `${label} tables overflow at ${desktopWidth}px (${theme}): ${JSON.stringify(tableOverflow)}`);
              const narrowHeaders = await page.locator("main thead th").evaluateAll(headers =>
                headers.filter(th => th.offsetWidth > 0 && th.offsetWidth < 80).map(th => th.innerText.trim())
              );
              assert.deepEqual(narrowHeaders, [], `${label} headers <80px at ${desktopWidth}px (${theme})`);
            }
          }
          await page.setViewportSize({ width, height: 930 });
        }
        await checkNavigation(page, width === 390);
        await checkQuickstart(page);
        await checkSnapshot(page);
        await checkStorageReports(page);
        await checkUseCases(page);
        await checkClickBench(page, theme);
        await checkBenchmarkTabs(page, theme);
        if (width === 390 && theme === "light") {
          await checkCopies(page);
          await checkPublicPack(page);
          await page.setViewportSize({ width: 844, height: 390 });
          await checkNavigation(page, true);
          await page.setViewportSize({ width: 320, height: 640 });
          await checkQuickstart(page);
          await checkUseCases(page);
          await checkClickBench(page, theme);
          await checkBenchmarkTabs(page, theme);
          await page.setViewportSize({ width, height: 930 });
        }
        await checkStudio(page, theme);
        assert.deepEqual(errors, [], `Browser errors at ${width}px in ${theme} mode`);
        console.log(`Browser checks passed at ${width}px in ${theme} mode`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  try {
    await browser?.close();
  } finally {
    await new Promise((done) => server.close(done));
  }
}
