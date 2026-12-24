import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lightPresets, presets, variables } from "../public/agent-palette/theme.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UI_DIR = path.join(ROOT, "packages/ui");

const REQUIRED_MANIFEST_FILES = [
  "LICENSE",
  "packages/ui/brand.html",
  "packages/ui/brand.mjs",
  "packages/ui/icons.mjs",
  "packages/ui/package.json",
  "packages/ui/theme.css",
  "public/agent-home/site.css",
  "public/agent-palette/font-licenses.txt",
  "public/agent-palette/fonts.css",
  "public/agent-palette/ibm-plex-mono.woff2",
  "public/agent-palette/source-sans-400.woff2",
  "public/agent-palette/source-sans-600.woff2",
  "public/agent-palette/source-sans-700.woff2",
  "public/agent-palette/space-grotesk.woff2",
  "public/agent-palette/studio.css",
];

const EXPECTED_SITE_ASSETS = {
  "LICENSE.txt": "LICENSE",
  "brand.html": "packages/ui/brand.html",
  "font-licenses.txt": "public/agent-palette/font-licenses.txt",
  "fonts.css": "public/agent-palette/fonts.css",
  "ibm-plex-mono.woff2": "public/agent-palette/ibm-plex-mono.woff2",
  "icons.mjs": "packages/ui/icons.mjs",
  "site.css": "public/agent-home/site.css",
  "source-sans-400.woff2": "public/agent-palette/source-sans-400.woff2",
  "source-sans-600.woff2": "public/agent-palette/source-sans-600.woff2",
  "source-sans-700.woff2": "public/agent-palette/source-sans-700.woff2",
  "space-grotesk.woff2": "public/agent-palette/space-grotesk.woff2",
  "studio.css": "public/agent-palette/studio.css",
  "theme.css": "packages/ui/theme.css",
};

const EXPECTED_ICON_NAMES = [
  "sun", "moon", "bolt", "flame", "compare", "reset", "undo", "pipette",
  "check", "warning", "down", "close", "terminal", "search", "setup",
  "components", "type", "arrow", "external", "sliders",
];

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

test("packages/ui tracked files and package.json exports exist", () => {
  for (const name of ["package.json", "icons.mjs", "brand.mjs", "brand.html", "theme.css", "manifest.json"]) {
    assert.ok(existsSync(path.join(UI_DIR, name)), `missing packages/ui/${name}`);
  }
  const pkg = JSON.parse(readFileSync(path.join(UI_DIR, "package.json"), "utf8"));
  assert.equal(pkg.name, "@tree-db/ui");
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, "module");
  assert.equal(pkg.exports["./icons"], "./icons.mjs");
  assert.equal(pkg.exports["./icons.mjs"], "./icons.mjs");
  assert.equal(pkg.exports["./brand"], "./brand.mjs");
  assert.equal(pkg.exports["./brand.mjs"], "./brand.mjs");
  assert.equal(pkg.exports["./brand.html"], "./brand.html");
  assert.equal(pkg.exports["./theme.css"], "./theme.css");
  assert.equal(pkg.exports["./manifest.json"], "./manifest.json");
});

test("packages/ui/manifest.json pins SHA-256 and exact byte size of every exported asset", () => {
  const manifest = JSON.parse(readFileSync(path.join(UI_DIR, "manifest.json"), "utf8"));
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.package, "@tree-db/ui");
  assert.equal(manifest.preset, "cyber");
  assert.deepEqual(manifest.siteAssets, EXPECTED_SITE_ASSETS);
  assert.deepEqual(Object.keys(manifest.files), [...REQUIRED_MANIFEST_FILES].sort());
  for (const relPath of REQUIRED_MANIFEST_FILES) {
    const entry = manifest.files[relPath];
    assert.ok(entry, `missing manifest entry for ${relPath}`);
    const data = readFileSync(path.join(ROOT, relPath));
    assert.equal(entry.bytes, data.byteLength, `byte size mismatch for ${relPath}`);
    assert.equal(entry.sha256, sha256(data), `sha256 mismatch for ${relPath}`);
  }
  for (const [dest, src] of Object.entries(manifest.siteAssets)) {
    assert.ok(Object.hasOwn(manifest.files, src), `siteAsset ${dest} points to unindexed ${src}`);
  }
});

test("scripts/emit-ui-kit.mjs --check passes on clean tree and fails non-zero on drift", () => {
  const script = path.join(ROOT, "scripts/emit-ui-kit.mjs");
  assert.ok(existsSync(script), "missing scripts/emit-ui-kit.mjs");
  execFileSync(process.execPath, [script, "--check"], { cwd: ROOT, stdio: "pipe" });

  // Verify --check fails closed on generated-file drift and source-file hash drift.
  const scratch = mkdtempSync(path.join(tmpdir(), "treedb-ui-kit-check-"));
  try {
    cpSync(path.join(ROOT, "LICENSE"), path.join(scratch, "LICENSE"));
    cpSync(path.join(ROOT, "packages/ui"), path.join(scratch, "packages/ui"), { recursive: true });
    cpSync(path.join(ROOT, "public/agent-home"), path.join(scratch, "public/agent-home"), { recursive: true });
    cpSync(path.join(ROOT, "public/agent-palette"), path.join(scratch, "public/agent-palette"), { recursive: true });
    cpSync(path.join(ROOT, "public/palette-colors.js"), path.join(scratch, "public/palette-colors.js"));
    cpSync(path.join(ROOT, "public/treedb-logo-light.svg"), path.join(scratch, "public/treedb-logo-light.svg"));

    // Clean copy passes.
    execFileSync(process.execPath, [script, "--check", "--root", scratch], { cwd: ROOT, stdio: "pipe" });

    // Mutate generated theme.css -> must fail non-zero.
    const themePath = path.join(scratch, "packages/ui/theme.css");
    const origTheme = readFileSync(themePath, "utf8");
    writeFileSync(themePath, origTheme + "\n/* drifted */\n");
    assert.throws(
      () => execFileSync(process.execPath, [script, "--check", "--root", scratch], { cwd: ROOT, stdio: "pipe" }),
      err => err.status !== 0,
    );
    writeFileSync(themePath, origTheme);

    // Mutate static source asset -> manifest SHA-256 mismatch must fail non-zero.
    const cssPath = path.join(scratch, "public/agent-home/site.css");
    const origCss = readFileSync(cssPath, "utf8");
    writeFileSync(cssPath, origCss + "\n/* mutated */\n");
    assert.throws(
      () => execFileSync(process.execPath, [script, "--check", "--root", scratch], { cwd: ROOT, stdio: "pipe" }),
      err => err.status !== 0,
    );
    writeFileSync(cssPath, origCss);

    // Mutate public/treedb-logo-light.svg -> brand.mjs SVG parity guard must fail non-zero.
    const logoPath = path.join(scratch, "public/treedb-logo-light.svg");
    const origLogo = readFileSync(logoPath, "utf8");
    writeFileSync(logoPath, origLogo + "\n<!-- mutated -->");
    assert.throws(
      () => execFileSync(process.execPath, [script, "--check", "--root", scratch], { cwd: ROOT, stdio: "pipe" }),
      err => err.status !== 0,
    );
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test("Icon.astro and AgentSite.astro consume packages/ui without inline duplication", async () => {
  const { ICON_PATHS } = await import(pathToFileURL(path.join(UI_DIR, "icons.mjs")).href);
  assert.deepEqual(Object.keys(ICON_PATHS), EXPECTED_ICON_NAMES);
  for (const [name, d] of Object.entries(ICON_PATHS)) {
    assert.equal(typeof d, "string", name);
    assert.ok(d.length > 0, name);
  }

  const iconAstro = readFileSync(path.join(ROOT, "src/studio/agents/Icon.astro"), "utf8");
  assert.match(iconAstro, /from\s+["']\.\.\/\.\.\/\.\.\/packages\/ui\/icons\.mjs["']/);
  assert.doesNotMatch(iconAstro, /const\s+paths\s*=\s*\{/);

  const agentSite = readFileSync(path.join(ROOT, "src/agents/AgentSite.astro"), "utf8");
  assert.match(agentSite, /from\s+["']\.\.\/\.\.\/packages\/ui\/brand\.mjs["']/);
  assert.doesNotMatch(agentSite, /treedb-logo-light\.svg/);
  assert.doesNotMatch(agentSite, /<a\s+class="brand"/);

  const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.scripts["ui:emit"], "node scripts/emit-ui-kit.mjs");
  assert.equal(pkg.scripts["ui:check"], "node scripts/emit-ui-kit.mjs --check");
  assert.ok(pkg.scripts.test.includes("ui:check"), "npm test must run ui:check");
});

test("brand.mjs, brand.html, and theme.css match rendered Astro agent pages", async () => {
  const { BRAND_SVG_ID, DEFAULT_BRAND_HOME, renderBrandHtml } = await import(
    pathToFileURL(path.join(UI_DIR, "brand.mjs")).href
  );
  const { ICON_PATHS } = await import(pathToFileURL(path.join(UI_DIR, "icons.mjs")).href);

  const brandHtml = readFileSync(path.join(UI_DIR, "brand.html"), "utf8");
  assert.equal(brandHtml, renderBrandHtml(DEFAULT_BRAND_HOME) + "\n");
  assert.ok(brandHtml.includes('href="https://treedb.ai/"'));
  assert.ok(brandHtml.includes("var(--brand-green)"));
  assert.ok(brandHtml.includes("var(--text)"));
  assert.doesNotMatch(brandHtml, /#2d9e2c|#1d6b1c/i);
  assert.doesNotMatch(brandHtml, /[ \t]+$/m, "brand.html must not contain trailing whitespace");

  // Escaping guard on custom URLs.
  const escaped = renderBrandHtml('https://example.com/?a=1&b="2"');
  assert.ok(escaped.includes('href="https://example.com/?a=1&amp;b=&quot;2&quot;"'));

  // Theme tokens match public/agent-palette/theme.js and rendered Astro pages.
  const themeCss = readFileSync(path.join(UI_DIR, "theme.css"), "utf8");
  const darkBlock = themeCss.match(/:root\[data-theme=dark\]\s*\{([\s\S]*?)\}/)?.[1];
  const lightBlock = themeCss.match(/:root\[data-theme=light\]\s*\{([\s\S]*?)\}/)?.[1];
  assert.ok(darkBlock, "missing dark theme block in packages/ui/theme.css");
  assert.ok(lightBlock, "missing light theme block in packages/ui/theme.css");
  for (const [key, value] of Object.entries(variables(presets.cyber))) {
    assert.ok(darkBlock.includes(`${key}: ${value};`), `dark theme missing ${key}`);
  }
  for (const [key, value] of Object.entries(variables(lightPresets.cyber))) {
    assert.ok(lightBlock.includes(`${key}: ${value};`), `light theme missing ${key}`);
  }

  // Rendered Astro pages must contain the exact canonical brand, icons, and tokens.
  const expectedHeaderBrand = renderBrandHtml(DEFAULT_BRAND_HOME, { size: 35, svgId: BRAND_SVG_ID });
  const expectedFooterBrand = renderBrandHtml(DEFAULT_BRAND_HOME, { size: 28, useHref: `#${BRAND_SVG_ID}` });
  for (const pagePath of ["dist/agent-home/index.html", "dist/agent-docs/index.html"]) {
    const html = readFileSync(path.join(ROOT, pagePath), "utf8");
    assert.ok(html.includes(expectedHeaderBrand), `${pagePath} header brand differs from brand.mjs`);
    assert.ok(html.includes(expectedFooterBrand), `${pagePath} footer brand differs from brand.mjs`);
    for (const [key, value] of Object.entries(variables(presets.cyber))) {
      assert.ok(html.includes(`${key}:${value}`), `${pagePath} missing dark token ${key}`);
    }
    for (const [key, value] of Object.entries(variables(lightPresets.cyber))) {
      assert.ok(html.includes(`${key}:${value}`), `${pagePath} missing light token ${key}`);
    }
    for (const iconName of ["sun", "moon", "down", "external"]) {
      assert.ok(html.includes(`d="${ICON_PATHS[iconName]}"`), `${pagePath} missing icon ${iconName}`);
    }
  }

  const paletteHtml = readFileSync(path.join(ROOT, "dist/agent-palette/index.html"), "utf8");
  for (const iconName of ["sun", "moon", "bolt", "flame", "compare", "reset", "undo", "pipette", "check", "warning", "down", "close", "terminal", "search", "setup", "components", "type", "sliders"]) {
    assert.ok(paletteHtml.includes(`d="${ICON_PATHS[iconName]}"`), `agent-palette missing icon ${iconName}`);
  }
});
