// Deterministically generates and verifies the tracked packages/ui design kit.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const SITE_ASSETS = {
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

export const EXPORTED_FILES = [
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
].sort();

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function renderThemeBlock(mode, preset, variables) {
  const lines = Object.entries(variables(preset)).map(([key, value]) => `  ${key}: ${value};`);
  return `:root[data-theme=${mode}] {\n  color-scheme: ${mode};\n${lines.join("\n")}\n}\n`;
}

export async function buildUiKit(rootDir = DEFAULT_ROOT) {
  const themeMod = await import(pathToFileURL(path.join(rootDir, "public/agent-palette/theme.js")).href);
  const brandMod = await import(pathToFileURL(path.join(rootDir, "packages/ui/brand.mjs")).href);

  const expectedTreeSvg = readFileSync(path.join(rootDir, "public/treedb-logo-light.svg"), "utf8")
    .replace(/[ \t]+$/gm, "")
    .replaceAll("#2d9e2c", "var(--brand-green)")
    .replaceAll("#1d6b1c", "var(--text)");
  if (brandMod.BRAND_TREE_SVG !== expectedTreeSvg) {
    throw new Error("packages/ui/brand.mjs BRAND_TREE_SVG differs from public/treedb-logo-light.svg");
  }

  const themeCss =
    renderThemeBlock("dark", themeMod.presets.cyber, themeMod.variables) +
    renderThemeBlock("light", themeMod.lightPresets.cyber, themeMod.variables);
  const brandHtml = brandMod.renderBrandHtml(brandMod.DEFAULT_BRAND_HOME) + "\n";

  const generated = new Map([
    ["packages/ui/theme.css", Buffer.from(themeCss, "utf8")],
    ["packages/ui/brand.html", Buffer.from(brandHtml, "utf8")],
  ]);

  const files = {};
  for (const relPath of EXPORTED_FILES) {
    const data = generated.get(relPath) ?? readFileSync(path.join(rootDir, relPath));
    files[relPath] = {
      sha256: sha256(data),
      bytes: data.byteLength,
    };
  }

  const manifest = {
    schemaVersion: 1,
    package: "@tree-db/ui",
    preset: "cyber",
    siteAssets: Object.fromEntries(Object.entries(SITE_ASSETS).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
    files,
  };
  generated.set("packages/ui/manifest.json", Buffer.from(JSON.stringify(manifest, null, 2) + "\n", "utf8"));

  return { generated, manifest };
}

function parseArgs(argv) {
  let check = false;
  let rootDir = DEFAULT_ROOT;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check") {
      check = true;
    } else if (arg === "--root") {
      const next = argv[++i];
      if (!next) throw new Error("--root requires a directory argument");
      rootDir = path.resolve(next);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return { check, rootDir };
}

async function main() {
  const { check, rootDir } = parseArgs(process.argv.slice(2));
  const { generated } = await buildUiKit(rootDir);

  if (check) {
    const diffs = [];
    for (const [relPath, expected] of generated.entries()) {
      const fullPath = path.join(rootDir, relPath);
      if (!existsSync(fullPath)) {
        diffs.push(`${relPath}: missing`);
        continue;
      }
      const actual = readFileSync(fullPath);
      if (!actual.equals(expected)) {
        diffs.push(`${relPath}: out of date (expected sha256=${sha256(expected)}, got ${sha256(actual)})`);
      }
    }
    if (diffs.length > 0) {
      console.error("UI kit drift detected. Run `npm run ui:emit` to regenerate:\n" + diffs.map(d => `  - ${d}`).join("\n"));
      process.exit(1);
    }
    return;
  }

  for (const [relPath, bytes] of generated.entries()) {
    const fullPath = path.join(rootDir, relPath);
    mkdirSync(path.dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, bytes);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
