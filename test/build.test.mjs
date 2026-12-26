import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "@astrojs/compiler";
import { catalog } from "../src/design/catalog.ts";

test("the static 404 keeps the shared frame", () => {
  const page = readFileSync("dist/404.html", "utf8");
  assert.match(page, /<title>404 — TreeDB<\/title>/);
  assert.match(page, /<h1[^>]*>Page not found\.<\/h1>/);
  assert.doesNotMatch(page, /<astro-island|<main>[^]*?style=/);
});

const files = dir => readdirSync(dir).filter(f => f.endsWith(".astro"));
const views = new Map();
for (const dir of ["components", "patterns", "layouts"]) {
  for (const file of files("src/" + dir)) {
    views.set(file.slice(0, -6), "../" + dir + "/" + file);
  }
}

const prose = new Set(["a", "p", "strong", "em", "code", "h2", "h3", "h4", "ul", "ol", "li", "br", "wbr", "sub", "sup"]);
async function checkComposition(source, file) {
  const { ast, diagnostics } = await parse(source);
  assert.deepEqual(diagnostics.filter(d => d.severity === 1), [], file);
  const allowed = new Map();
  const depth = file.split("/").length - 1;
  const prefix = "../".repeat(depth + 1);
  for (const [name, rel] of views) {
    allowed.set(name, prefix + rel.slice(3));
  }
  allowed.set("GoDownload", `${prefix}content/GoDownload.astro`);
  allowed.set("GoFirstRun", `${prefix}content/GoFirstRun.astro`);
  for (const name of ["GoQuickstart", "GoReference"]) {
    allowed.set(name, file === "GoFirstRun.astro" ? `./${name}.astro` : `${prefix}content/${name}.astro`);
  }
  allowed.set("GoSetup", file === "GoQuickstart.astro" ? "./GoSetup.astro" : `${prefix}content/GoSetup.astro`);
  allowed.set("SearchBench", `${prefix}content/SearchBench.astro`);
  allowed.set("RLSBench", `${prefix}content/RLSBench.astro`);
  allowed.set("PythonEmbeddedBench", `${prefix}content/PythonEmbeddedBench.astro`);
  if (file === "palette.astro") allowed.set("PaletteEditor", "../studio/PaletteEditor.astro");
  if (file === "agent-palette.astro") allowed.set("AgentPalette", "../studio/agents/AgentPalette.astro");
  if (file === "agent-home.astro") allowed.set("AgentHome", "../agents/AgentHome.astro");
  if (file.startsWith("agent-")) allowed.set("AgentSite", "../agents/AgentSite.astro");
  if (file === "agent-home.astro") allowed.set("AgentSections", "../content/AgentSections.astro");
  const frontmatter = ast.children.find(node => node.type === "frontmatter")?.value ?? "";
  assert.doesNotMatch(frontmatter, /\.css\b|Astro\.glob|legacyPages|buildMarkdownPages/, file);
  function visit(node) {
    if (node.type === "component") {
      const path = allowed.get(node.name);
      const registered = path && new RegExp(`import\\s+${node.name}\\s+from\\s+["']${path.replaceAll(".", "\\.")}["']`);
      assert.ok(registered?.test(frontmatter), file + " unknown component " + node.name);
    } else if (node.type === "element" || node.type === "custom-element") {
      assert.ok(prose.has(node.name), file + " use a catalog component for " + node.name);
    }
    for (const attr of node.attributes ?? []) {
      assert.doesNotMatch(attr.name, /^(?:style|class|set:html|data-ui|on\w+|client:|is:)/i, file + " " + attr.name);
      if (attr.kind === "spread") assert.equal(node.name, "Site", file);
      if (node.type === "element") assert.ok(["id", "href", "target", "rel"].includes(attr.name), file + " " + attr.name);
    }
    node.children?.forEach(visit);
  }
  visit(ast);
}

test("production routes and shared content compose registered UI", async () => {
  assert.deepEqual(new Set(views.keys()), new Set([...Object.keys(catalog), "Site"]));
  const routes = readdirSync("src/pages", { recursive: true })
    .map(f => String(f).replaceAll("\\", "/"))
    .filter(f => f.endsWith(".astro"));
  for (const file of routes) {
    if (file.startsWith("blog/")) continue;
    if (!file.startsWith("docs/")) assert.doesNotMatch(file, /\[/);
    const source = readFileSync("src/pages/" + file, "utf8");
    await checkComposition(source, file);
    const agentEditor = file === "agent-palette.astro";
    const agentHome = file === "agent-home.astro";
    if (agentEditor) assert.match(source, /<AgentPalette\s*\/>/);
    else if (agentHome) assert.match(source, /<AgentHome>\s*<AgentSections\s*\/>\s*<\/AgentHome>/);
    else if (file.startsWith("agent-")) assert.match(source, /<AgentSite\s/);
    else assert.match(source, /<Site\s/);
    if (!agentEditor && !agentHome && file !== "palette.astro") assert.match(source, /<Page template=/);
    if (file.includes("[")) continue;
    const name = file.slice(0, -6);
    const path = ["index", "404"].includes(name) ? name + ".html" : name.endsWith("/index") ? name + ".html" : name + "/index.html";
    const html = readFileSync("dist/" + path, "utf8");
    if (agentEditor) {
      assert.match(html, /href="\/agent-palette\/studio\.css"/);
      assert.match(html, /src="\/agent-palette\/studio\.js"/);
      assert.doesNotMatch(html, /"(?:\/styles\.css|\/app\.js|\/palette\.js)"/);
    } else if (agentHome) {
      assert.match(html, /href="\/agent-home\/home\.css"/);
      assert.match(html, /href="\/agent-palette\/fonts\.css"/);
      assert.match(html, /id="how-it-works".*?id="setup".*?v0\.22\.0/s);
      assert.match(html, /src="\/app\.js"/);
      assert.doesNotMatch(html, /data-theme-toggle|\/styles\.css|studio\.js|treedb\.ai\.palette/);
    } else if (file.startsWith("agent-")) {
      assert.match(html, /href="\/agent-home\/reference\.css"/);
      assert.match(html, /href="\/agent-home\/site\.css"/);
      assert.match(html, /data-ui="Page\./);
      assert.doesNotMatch(html, /data-theme-toggle|studio\.js/);
    } else {
      assert.doesNotMatch(html, /\/agent-(?:palette|home)\//);
      if (name !== "palette") assert.match(html, /data-ui="Page\./);
    }
    assert.doesNotMatch(html, /<astro-island|&amp;amp;|\{agentResults\./);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, file);
    for (const [, value] of html.matchAll(/\saria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
      for (const id of value.split(/\s+/)) assert.ok(ids.includes(id), file + " missing #" + id);
    }
  }
  for (const file of files("src/content")) await checkComposition(readFileSync("src/content/" + file, "utf8"), file);
});

test("standalone controls, page styles and unregistered components fail the check", async () => {
  for (const invalid of ['<p style="color:red">x</p>', "<style>p{color:red}</style>", "<button>Go</button>", "<Bespoke />"]) {
    await assert.rejects(checkComposition(invalid, "fixture.astro"), /fixture\.astro/);
  }
});

test("only first-paint theme tokens may set literal colors", () => {
  const css = readFileSync("dist/styles.css", "utf8");
  const rules = css.replace(/\/\*[^]*?\*\//g, "").replace(/:root(?:\[data-theme="dark"\])?\s*\{[^{}]+\}/g, "");
  assert.doesNotMatch(rules, /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|hwb|lab|lch)\(/i);
});
