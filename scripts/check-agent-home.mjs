import { useWorker } from "./worker-preview.mjs";
import assert from "node:assert/strict";
import { clients, setupScope } from "../src/data/setup.ts";
import { example, reviewSpecimen } from "../src/data/agents.mjs";
import { prompts, servers } from "../src/content/agent-examples.ts";
import { presets, lightPresets } from "../public/agent-palette/theme.js";

async function checkLayout(page, theme) {
  const result = await page.evaluate(() => {
    const root = document.documentElement;
    const clipped = [];
    for (const node of document.querySelectorAll("button, .actions a, pre, .table-wrap, .workbench, .actions, .topbar")) {
      if (!node.offsetWidth) continue;
      const box = node.getBoundingClientRect();
      const name = node.id || node.className || node.nodeName;
      if (box.left < -1 || box.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 1) clipped.push(name);
      if (node.matches("button, .actions a") && Math.min(box.width, box.height) < 44) clipped.push("small target " + name);
    }
    if (Math.max(root.scrollWidth, document.body.scrollWidth) > innerWidth) clipped.push("page");
    return {
      theme: root.dataset.theme,
      canvas: getComputedStyle(root).getPropertyValue("--bg").trim(),
      meta: document.querySelector('meta[name="theme-color"]').content,
      icon: new URL(document.querySelector('link[rel="icon"]').href).pathname,
      clipped,
    };
  });
  const canvas = (theme === "light" ? lightPresets : presets).cyber.canvas;
  assert.deepEqual(result, { theme, canvas, meta: canvas, icon: "/favicon-" + theme + ".svg", clipped: [] },
    theme + " at " + page.viewportSize().width + "px");
}

export async function checkAgentTable(page) {
  const table = page.locator("#multi-agent-coordination table");
  const labels = await table.getByRole("columnheader").allTextContents();
  assert.equal(labels.length, 5);
  assert.equal(await table.getByRole("rowheader").count(), 3);
  assert.ok(await table.evaluate(el => el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1),
    "Dashboard rows should fit the disclosure without horizontal scrolling");
  const rows = await table.locator("tbody tr").evaluateAll(nodes => nodes.map(row =>
    [...row.cells].map(cell => {
      if (cell.scope === "row") return null;
      const label = getComputedStyle(cell, "::before").content;
      // Ignore the empty speech alternative on visual labels. The column header supplies it.
      return getComputedStyle(cell).display === "block" ? label.replace(/ \/ ""$/, "") : JSON.stringify(cell.dataset.heading);
    })
  ));
  for (const row of rows) assert.deepEqual(row, [null, ...labels.slice(1).map(label => JSON.stringify(label))]);
}

async function checkFocus(locator) {
  assert.ok(await locator.evaluate(node => {
    const style = getComputedStyle(node);
    return node.matches(":focus-visible") && style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
  }), "Missing keyboard focus on " + locator);
}

// Check what a visitor actually sees after using each hero link, before
// Playwright can scroll individual controls into view.
export async function checkFirstVisit(page, hero, trace) {
  const links = page.locator(hero + ' a:is([href="#setup"],[href="#trace-title"])');
  assert.equal(await links.count(), 2);
  const inView = (nodes) => nodes.evaluateAll(list => list.length > 0 && list.every(node => {
    const { top, bottom, height } = node.getBoundingClientRect();
    const header = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
    return top >= header - 1 && bottom <= innerHeight + 1 && height > 0;
  }));
  assert.ok(await inView(links), "Both entry points should be visible");
  await links.first().click();
  assert.equal(new URL(page.url()).hash, "#setup");
  const choices = page.locator('#setup [role="tab"], #setup [role="tabpanel"]:visible button');
  assert.equal(await choices.count(), clients.length + 2);
  assert.ok(await inView(choices), "All client tabs and both copy actions should be in view");
  await links.last().click();
  assert.equal(new URL(page.url()).hash, "#trace-title");
  assert.equal(await page.locator("#trace-title").innerText(), example.title);
  assert.ok((await page.locator(trace).innerText()).includes(example.answer));
  const sources = page.locator(trace + " li a");
  assert.ok(await inView(sources), "All three lines of evidence should be visible");
  assert.deepEqual(await sources.evaluateAll(nodes => nodes.map(n => n.href)), example.steps.map(s => s.href));
  await page.locator(trace + ' a[href="#how-it-works"]').click();
  assert.equal(new URL(page.url()).hash, "#how-it-works");
  assert.ok(await inView(page.locator("#how-it-works [data-copy-active]")), "The prompt should be ready to copy");
  await page.locator(trace + ' a[href="#agent-benchmarks"]').click();
  assert.equal(new URL(page.url()).hash, "#agent-benchmarks");
  const pilot = page.locator("#agent-benchmarks");
  assert.ok(await pilot.locator(`a[href="${reviewSpecimen.href}"]`).isVisible());
  assert.ok(await pilot.locator('a[href="/benchmarks#code-review-bench"]').count());
}

async function checkWorkbench(page, touch = false) {
  const el = selector => page.locator(selector);
  const copy = async (button, expected) => {
    await page.evaluate(() => { window.copied = null; });
    if (touch) await button.tap();
    else await button.click();
    assert.equal(await button.innerText(), "Copied");
    assert.equal(await page.evaluate(() => window.copied), expected);
  };
  assert.ok((await el("#setup").innerText()).includes(setupScope));
  await el("#agents-tab-claude").press("ArrowRight");
  await checkFocus(el("#agents-tab-codex"));
  assert.ok(page.url().endsWith("#agents-codex"));
  for (const client of clients) {
    const tab = el("#agents-tab-" + client.id);
    await tab.click();
    const panel = el("#agents-" + client.id);
    assert.equal(await tab.getAttribute("aria-selected"), "true");
    assert.ok(await panel.isVisible());
    assert.equal(await panel.locator("pre").textContent(), client.code);
    assert.equal(await el('#setup [role="tabpanel"]:visible').count(), 1);
    const commands = panel.locator("[data-copy-target]");
    const prompt = panel.locator("[data-copy-text]");
    assert.equal(await commands.getAttribute("aria-label"), "Copy commands for " + client.label);
    assert.equal(await prompt.getAttribute("aria-label"), "Copy install prompt for " + client.label);
    await copy(commands, client.code);
    await copy(prompt, client.prompt);
  }
  for (const prompt of prompts) {
    await el("#try-tab-" + prompt.id).click();
    assert.equal(await el("#how-it-works [role=tabpanel]:visible").getAttribute("id"), "try-" + prompt.id);
    assert.equal(await el("#try-" + prompt.id + " pre").textContent(), prompt.code);
    await copy(el("#how-it-works [data-copy-active]"), prompt.code);
  }
  await el("#search-skill details").nth(1).locator("summary").press("Enter");
  const before = page.url();
  await el("#qs-tab-memory").press("Enter");
  await copy(el("#search-skill [data-copy-active]"), servers.memory.code);
  assert.equal(before, page.url(), "Quickstart should leave the deep link intact");
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw Error("Blocked"); };
    document.execCommand = () => false;
  });
  const failed = el("#how-it-works [data-copy-active]");
  await failed.press("Enter");
  assert.equal(await failed.innerText(), "Copy failed");
  assert.ok(await failed.evaluate(node => node === document.activeElement));
}

export async function checkAgentHome(browser, url) {
  const errors = [];
  const open = async (options = {}) => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 }, colorScheme: "light", reducedMotion: "reduce", ...options,
    });
    page.setDefaultTimeout(6000);
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => { if (response.status() >= 400) errors.push(response.url()); });
    await useWorker(page);
    return page;
  };
  const mockClipboard = () => {
    Object.defineProperty(navigator, "clipboard", { value: { async writeText(text) { window.copied = text; } } });
  };
  const page = await open();
  const el = selector => page.locator(selector);
  const mode = el("[data-agent-mode]");
  try {
    await page.addInitScript(mockClipboard);
    await page.addInitScript(() => {
      localStorage.setItem("treedb.ai.palette.v1", JSON.stringify({ mode: "light", preset: "midnight" }));
    });
    assert.equal((await page.goto(url)).status(), 200);
    await page.evaluate(() => document.fonts.ready);
    await checkLayout(page, "dark");
    assert.equal(await page.getByRole("link", { name: "TreeDB.ai home", exact: true }).count(), 2);
    await page.keyboard.press("Tab");
    await checkFocus(el(".skip-link"));
    await page.keyboard.press("Enter");
    assert.ok(await el("main:focus").count());
    await mode.press("Enter");
    assert.equal(await mode.getAttribute("aria-label"), "Switch to dark mode");
    assert.equal(await page.evaluate(() => localStorage.getItem("treedb-theme")), "light");
    await page.reload();
    await checkLayout(page, "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await checkLayout(page, "light");
    await mode.click();
    await page.reload();
    assert.equal(await page.evaluate(() => localStorage.getItem("treedb-theme")), "dark");
    await checkLayout(page, "dark");
    await page.evaluate(() => localStorage.setItem("treedb-theme", "broken"));
    await page.goto(url + "#multi-agent-coordination");
    await el("#multi-agent-coordination[open] table").first().waitFor({ state: "visible" });
    await page.goto(url + "#agents-pi");
    await page.reload();
    await checkLayout(page, "dark");
    assert.ok(await el("#agents-pi").isVisible());
    await page.goto(url);
    for (const [width, height] of [[320, 740], [390, 844], [1280, 800]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      await checkFirstVisit(page, ".actions", ".trace");
    }
    await checkWorkbench(page);
    await el("#multi-agent-coordination summary").click();
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await mode.click();
      for (const width of [1440, 1280, 960, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 844 });
        await checkLayout(page, theme);
        await checkAgentTable(page);
      }
    }
    // The breakpoint change dismisses the menu. Finish rendering the new
    // viewport before sending keys to the mobile control.
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const menu = el("[data-nav-toggle]");
    await menu.press("Space");
    await page.keyboard.press("Tab");
    await checkFocus(el('#site-nav a[href="/code-review"]'));
    await page.keyboard.press("Escape");
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    await checkFocus(menu);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const beforeDismiss = page.url();
    const action = await el('.actions a[href="#setup"]').boundingBox();
    await menu.click();
    // Clicking the dimmed action behind the menu should only dismiss it.
    await page.mouse.click(action.x + action.width / 2, action.y + action.height / 2);
    assert.ok(await el("#site-nav").isHidden());
    assert.equal(page.url(), beforeDismiss);
    await menu.click();
    await el('#site-nav a[href="#setup"]').click();
    assert.ok(page.url().endsWith("#setup"));
    assert.ok(await el("#site-nav").isHidden());
  } finally {
    await page.close();
  }

  const blocked = await open({ viewport: { width: 320, height: 740 }, hasTouch: true });
  try {
    await blocked.route("**/*.woff2", route => route.abort());
    await blocked.addInitScript(mockClipboard);
    await blocked.addInitScript(() => Object.defineProperty(window, "localStorage", {
      get() { throw new Error("Storage unavailable"); },
    }));
    await blocked.goto(url);
    await checkLayout(blocked, "dark");
    await blocked.locator("[data-agent-mode]").click();
    await checkLayout(blocked, "light");
    await checkWorkbench(blocked, true);
    await checkLayout(blocked, "light");
  } finally {
    await blocked.close();
  }

  const plain = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    await plain.goto(url);
    await checkLayout(plain, "dark");
    await plain.locator('.actions a[href="#trace-title"]').click();
    assert.equal(await plain.locator(".trace li a:visible").count(), 3);
    assert.ok((await plain.locator(".trace").innerText()).includes(example.answer));
    for (const code of prompts.map(p => p.code)) {
      assert.ok((await plain.locator("#how-it-works").innerText()).includes(code), "Missing example without JS");
    }
    await plain.locator('.actions a[href="#setup"]').click();
    assert.equal(new URL(plain.url()).hash, "#setup");
    for (const { id, code } of clients) {
      const pre = plain.locator("#agents-" + id + " pre");
      assert.ok(await pre.isVisible(), "Missing setup without JS for " + id);
      assert.equal(await pre.textContent(), code);
    }
    assert.ok(await plain.locator('footer a[href="/agents.md"]').isVisible());
    assert.ok(await plain.locator('#setup a[href="/docs#install"]').isVisible());
    assert.equal(await plain.locator("button:visible").count(), 0);
  } finally {
    await plain.close();
  }
  assert.deepEqual(errors, [], "Unexpected agent page errors");
  console.log("Agent home checks passed for content, navigation, modes, setup, clipboard and script-free access");
}
